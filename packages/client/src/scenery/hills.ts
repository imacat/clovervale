// The Clovervale project.
// Copyright 2026 imacat.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// Authors:
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/25
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/hills Raising the low ridges that flank the valley
 *   of the village and run on past its mouth into the mountain lake, and
 *   the main ridge that climbs on from the head of the valley to the
 *   mountains, with pine trees on their slopes.
 */

import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import {
  MOUNTAIN_LAKE_NEAR_SHORE,
  PALISADE_GATE_POSE,
  PLAZA_CENTER,
  VALLEY_MOUTH_WEST_REACH,
  VILLAGE_TERRAIN,
  measureBoundaryReach,
} from '@clovervale/shared';
import type {
  Boundary,
  BoundaryCorridor,
  GroundVector,
} from '@clovervale/shared';

import { traceCurve } from './curves.ts';
import type { CurvePoint } from './curves.ts';
import { measureWavyLength } from './ground-waves.ts';
import type { GroundWave } from './ground-waves.ts';
import { MOUNTAIN_LAKE } from './mountain-lake.ts';
import { pickInRange } from './ranges.ts';
import type { Range } from './ranges.ts';
import { createRandom } from './seeded-random.ts';
import { tintTowardSky } from './sky-tint.ts';
import type { SkyTinted } from './sky-tint.ts';

/**
 * A row of points of the hills: how far out it lies, as a share of the way
 * from their inner foot out to their crest, past 1 for their back slope,
 * and how high, as a share of the height of their crest, or `null` for
 * their outer foot, sunk into the ground.
 */
type HillRow = readonly [out: number, rise: number | null];

/**
 * A point of the hills: how far across and along the ground it is from the
 * middle of the boundary, along X and Z, and how high it is, in meters.
 */
type HillPoint = readonly [x: number, z: number, height: number];

/**
 * A tier of the branches of a pine tree: its radius at the bottom and at
 * the top, and the height of its bottom and of its top, each as a share
 * of the height of the tree.
 */
type Tier = readonly [bottom: number, top: number, low: number, high: number];

/**
 * A point a crest runs through: where it is in the world, along X and Z,
 * and how high it is, in meters.
 */
type CrestPoint = readonly [x: number, z: number, height: number];

/** A point of a crest, as the ridges are raised from it. */
interface CrestSample {
  /** Where it is, from the middle of the boundary. */
  readonly point: GroundVector;
  /** How high it is, in meters. */
  readonly height: number;
  /**
   * The way its back slope falls away, of unit length: square to the
   * crest, turned from the way the crest runs as -X is from +Z, away from
   * the floor of the valley along it.
   */
  readonly back: GroundVector;
}

/**
 * A column of the ridges along the valley, which rises from a point of the
 * edge of the floor of the valley to a point of their crest.
 */
interface RidgeColumn {
  /** Where it rises from, from the middle of the boundary. */
  readonly foot: GroundVector;
  /**
   * How far along the edge of its stretch it rises from, as a share of the
   * length of the edge.
   */
  readonly along: number;
  /** The point of the crest it rises to. */
  readonly crest: CrestSample;
}

/**
 * A stretch of the ridges along the valley, from the lake round to the
 * head of the valley on one side.
 */
interface RidgeStretch {
  /**
   * The points of the edge it rises from, from the middle of the boundary:
   * the side of the mountain road beyond the palisade gate and the edge of
   * the floor of the valley.
   */
  readonly feet: readonly GroundVector[];
  /** The points of its crest, in the order its edge runs. */
  readonly crest: readonly CrestSample[];
}

/** How a part of the hills looks, and how it melts into the sky. */
interface HillLook {
  /** Its color. */
  readonly color: string;
  /**
   * How bright it is when it takes on the color of the sky, as a share of
   * the brightness of the sky.
   */
  readonly skyShade: number;
}

/**
 * The boundary the players cannot leave, which the ridges flank, rising
 * from the ground right where the players stop.
 */
const BOUNDARY: Boundary = VILLAGE_TERRAIN.boundary;

/** The mountain road out of the valley, which the ridges line. */
const ROAD: BoundaryCorridor = findRoad(BOUNDARY);

/**
 * The edge of the floor of the valley, from the east end of the palisade
 * gate round the head of the valley to its west end, from the middle of
 * the boundary.
 */
const FLOOR_EDGE: readonly GroundVector[] = findFloorEdge(BOUNDARY);

/**
 * How far out along the mountain road from the middle of the boundary the
 * palisade gate stands, across the mouth of the valley, in meters.
 */
const GATE_ALONG: number = PALISADE_GATE_POSE.z - BOUNDARY.z;

/**
 * The points the crest of the main ridge runs through along the valley,
 * on its east side, from out in the mountain lake, where it falls into the
 * water, past the palisade gate, down to its lowest a little way up the
 * valley, then rising round behind the village, and straight on behind
 * the head of the valley to the junction where the spur on the west side
 * joins it.
 */
const MAIN_RIDGE: readonly CrestPoint[] = [
  [23, 100, 7],
  [24, 88, 9],
  [25, 76, 11],
  [26, 66, 10.2],
  [27, 59, 8.3],
  [29, 50, 7],
  [35, 36, 7.3],
  [43, 20, 7.6],
  [49, 3, 8],
  [50, -14, 8.3],
  [47, -30, 8.6],
  [40, -44, 8.9],
  [28, -57, 9.2],
  [14.5, -73, 9.85],
  [1, -89, 10.5],
];

/**
 * The points the crest of the main ridge runs through on from the junction
 * where the spur joins it to the nearest ridge of mountains: straight on
 * from the junction, then up the lower slope of the mountains into their
 * crest, climbing steadily.
 */
const MAIN_RIDGE_ON: readonly CrestPoint[] = [
  [1, -89, 10.5],
  [-7.5, -127.5, 15.75],
  [-16, -166, 21],
  [-13, -190, 24.5],
  [-5, -212, 28],
  [0, -232, 31],
];

/**
 * The points the crest of the spur on the west side of the valley runs
 * through, from the junction with the main ridge behind the head of the
 * valley, where the two meet in a Y, straight down to the side of the
 * valley, along it, standing back from the stream down the valley from the
 * village as far as the floor widens there, past the palisade gate, and
 * out into the mountain lake, where it falls into the water.
 */
const WEST_SPUR: readonly CrestPoint[] = [
  [1, -89, 10.5],
  [-15.3, -75, 9.35],
  [-31.7, -61, 8.2],
  [-48, -47, 7.05],
  [-60, -30, 6.9],
  [-66, -10, 6.75],
  [-64, 10, 6.6],
  [-61, 28, 6.4],
  [-51.2, 43, 6.2],
  [-44.1, 53, 6],
  [-38.6, 60, 8],
  [-33, 66, 10.5],
  [-29.5, 77, 11.5],
  [-26, 89, 9],
  [-23, 100, 7],
];

/**
 * The number of points each crest has from each point it runs through to
 * the next: few, so that the slopes have few, large facets.
 */
const CREST_SAMPLES = 2;

/**
 * How far apart the points of the foot of the ridges along the side of the
 * mountain road beyond the palisade gate lie, in meters.
 */
const ROAD_FOOT_STEP = 6;

/**
 * How far out from the west side of the mountain road beyond the palisade
 * gate the foot of the spur lies, in meters: as far as the floor of the
 * valley reaches west at its mouth, so that the spur runs on out to the
 * lake with no step at the gate, and stands well back from the stream,
 * which runs out through the gorge there, with flat ground between.  On
 * the east side, the main ridge rises right from the side of the road.
 */
const WEST_ROAD_FOOT_SETBACK: number =
  VALLEY_MOUTH_WEST_REACH - ROAD.halfWidth;

/**
 * How far out along the mountain road from the middle of the boundary the
 * foot of the ridges along its sides runs, in meters: on past the near
 * shore of the mountain lake, short of which it ends, where the ridges
 * fall into the water.
 */
const ROAD_FOOT_END: number = MOUNTAIN_LAKE_NEAR_SHORE - BOUNDARY.z + 10;

/**
 * How far the points of the slopes between the foot and the crest of the
 * ridges, and on their back slope, wander, at most, in meters: enough to
 * leave their facets irregular.
 */
const FACET_WANDER = 1.5;

/**
 * How much higher or lower the points of the slopes between the foot and
 * the crest of the ridges, and on their back slope, stand, at most, as a
 * share of their height.
 */
const FACET_ROUGHNESS = 0.15;

/**
 * How far the back slope of the ridges along the valley runs out beyond
 * their crest, in meters.
 */
const BACK_RUN = 30;

/**
 * The rows of the back slope of the ridges along the valley, beyond their
 * crest: how far out each lies, as a share of {@link BACK_RUN}, and how
 * high, as a share of the height of their crest, or `null` for their outer
 * foot, sunk into the ground.
 */
const BACK_ROWS: readonly HillRow[] = [
  [0.44, 0.6],
  [1, null],
];

/**
 * The rows of either side of the main ridge on from where the spur joins
 * it, from its crest down to its foot: how far out each lies, as a share
 * of the half-width of the ridge, and how high, as a share of the height of
 * its crest, or `null` for its foot, sunk into the ground.
 */
const SPINE_ROWS: readonly HillRow[] = [
  [0, 1],
  [0.4, 0.75],
  [0.75, 0.3],
  [1, null],
];

/**
 * How wide the main ridge on from where the spur joins it spreads to
 * either side at its foot, before it widens with its height, in meters.
 */
const SPINE_BASE_HALF_WIDTH = 20;

/**
 * How much wider the main ridge on from where the spur joins it spreads to
 * either side at its foot for each meter of the height of its crest.
 */
const SPINE_WIDENING = 0.5;

/**
 * How the slopes look: darker than the nearest ridge of mountains when
 * they take on the color of the sky, being nearer.
 */
const SLOPE_LOOK: HillLook = { color: '#7ba65e', skyShade: 0.5 };
/** How the pine trees look: darker still than the slopes. */
const TREE_LOOK: HillLook = { color: '#3f7d4f', skyShade: 0.42 };
/** How the slopes and then the trees look, as the hills have them. */
const LOOKS: readonly HillLook[] = [SLOPE_LOOK, TREE_LOOK];

/**
 * How deep the hills sink into the ground at their outer foot, and at the
 * shore of the mountain lake, in meters.
 */
const FOOT_DEPTH = 1.5;

/**
 * The rows of the inner slope of the ridges along the valley, from their
 * inner foot on the ground up to their crest: how far out each lies, as a
 * share of the way from the foot to the crest, and how high, as a share of
 * the height of the crest.
 */
const INNER_ROWS: readonly HillRow[] = [
  [0.38, 0.32],
  [0.72, 0.78],
];

/**
 * How high above the ground the slopes are looked down on from, for where
 * the pine trees stand on them, in meters: above them all.
 */
const LOOK_DOWN_HEIGHT = 100;
/**
 * How far back from the shore of the mountain lake the hills start falling
 * into it, about, in meters.
 */
const SHORE_FALL = 13;
/** How that distance wanders along the shore. */
const SHORE_FALL_WAVES: readonly GroundWave[] = [
  [4, 0.13, 0, 1],
  [2.5, 0.31, 0.05, 0],
];
/**
 * How far short of the shore of the mountain lake, back along the mountain
 * road, the points of the hills that would lie in the lake, or beyond it as
 * seen from the middle of the valley, or nearer the shore than that, are
 * moved, in meters: the width of the bank, so that the hills end on the
 * land, falling into the ground along the shore.
 */
const SHORE_MARGIN = 1.2;
/**
 * From how far east along the X axis the main ridge runs down to the bank
 * of the mountain lake, in meters: past the flat ground the players walk
 * on beside the end of the mountain road, so that farther east the ridge
 * meets the bank with no grass between.
 */
const EAST_BANK_FROM = 11;
/**
 * How far short of the shore of the mountain lake, back along the mountain
 * road, the points of the main ridge from {@link EAST_BANK_FROM} on are
 * moved, as {@link SHORE_MARGIN} tells for the rest, in meters: within the
 * bank, so that the ridge rises from under it.
 */
const BANKED_SHORE_MARGIN = 0.3;
/**
 * How deep under the ground the points of the main ridge from
 * {@link EAST_BANK_FROM} on sink, at most, by the mountain lake, in meters:
 * a hair, so that the ridge rises right from the bank, and lies clear of
 * the ground where it is flat.
 */
const BANKED_SINK = 0.02;
/**
 * How far apart the shore of the mountain lake is looked for back along the
 * mountain road, in meters.
 */
const SHORE_SEARCH_STEP = 0.1;

/**
 * The number of pine trees tried on the inner slopes of the ridges along
 * the valley and the mountain road.
 */
const RIDGE_TREE_TRIES = 8000;
/**
 * How far apart the pine trees on the ridges along the valley stand, at
 * least, in meters: close enough to stand as a forest, and evenly.
 */
const TREE_SPACING = 2.6;
/**
 * How far apart the pine trees on the ridges past the palisade gate stand,
 * at least, in meters: few, so that they leave the headlands where the
 * ridges reach into the mountain lake bare.
 */
const HEADLAND_TREE_SPACING = 12;
/**
 * The number of pine trees tried on the flanks of the main ridge on from
 * where the spur joins it.
 */
const FLANK_TREE_TRIES = 24;
/** How tall a pine tree is, in meters. */
export const TREE_HEIGHT: Range = [4, 7];
/** How much wider or narrower a pine tree is, as a share of its width. */
export const TREE_GIRTH: Range = [0.85, 1.15];
/** How bright a pine tree is, as a share of the color of the trees. */
const TREE_SHADE: Range = [0.8, 1.1];
/**
 * How far up the inner slope of the ridges along the valley the pine trees
 * stand, as a share of the way from the inner foot to the crest.
 */
const RIDGE_TREE_REACH: Range = [0.05, 0.7];
/**
 * How far out on either flank of the main ridge on from where the spur
 * joins it the pine trees stand, as a share of the way from its crest to
 * its foot.
 */
const FLANK_TREE_REACH: Range = [0.4, 0.75];
/**
 * How high on the flanks of the main ridge on from where the spur joins it
 * a pine tree may stand, at most, in meters.
 */
const FLANK_TREE_HIGHEST_FOOTING = 20;
/**
 * How far from the side of the mountain road a pine tree stands, at least,
 * in meters, so that its branches keep off the road.
 */
const TREE_ROAD_CLEARANCE = 4;
/**
 * How far out beyond the edge of the floor of the valley a pine tree
 * stands, at least, along the way out from the middle of the boundary, in
 * meters, so that it stands on the slopes.
 */
const TREE_FLOOR_CLEARANCE = 1;
/** How low on the hills a pine tree may stand, at least, in meters. */
const TREE_LEAST_FOOTING = 0.6;
/** How deep a pine tree sinks into the slope, in meters. */
const TREE_SINK = 0.4;
/** How high above the ground the eye looks out from the floor, in meters. */
const EYE_HEIGHT = 1.7;
/**
 * Where the eye looks out from at the far mountains over the ridges, from
 * the middle of the boundary: that middle, the plaza, and the way down the
 * middle of the valley, near its head and on either side of the village.
 * No pine tree rises as high on the sky from any of them as the far
 * mountains behind it, so that the far mountains still show above the
 * trees.
 */
const SKY_EYES: readonly GroundVector[] = [
  BOUNDARY,
  PLAZA_CENTER,
  { x: 0, z: -28 },
  { x: 0, z: 10 },
  { x: 0, z: 25 },
].map(({ x, z }: GroundVector) => ({ x: x - BOUNDARY.x, z: z - BOUNDARY.z }));
/**
 * How far below the skyline of the far mountains behind it the top of a
 * pine tree stays, at least, seen from where the eye looks out from, in
 * radians.
 */
const TREE_SKY_CLEARANCE: number = MathUtils.degToRad(0.5);
/** The number of directions the skyline of the mountains is measured in. */
const SKYLINE_DIRECTIONS = 360;
/**
 * The number of points the skyline of the mountains is measured at along
 * each side of each of their triangles.
 */
const SKYLINE_EDGE_SAMPLES = 8;
/** The number of sides of a tier of a pine tree. */
const TREE_SIDES = 6;
/** The tiers of a pine tree, as a share of its height, bottom first. */
const TIERS: readonly Tier[] = [
  [0.3, 0.085, 0, 0.5],
  [0.23, 0.056, 0.42, 0.75],
  [0.16, 0, 0.66, 1],
];

/**
 * Finds the mountain road out of a boundary.
 *
 * @param {Boundary} boundary - The boundary.
 * @returns {BoundaryCorridor} The road.
 * @throws {Error} If the boundary has no road.
 */
function findRoad(boundary: Boundary): BoundaryCorridor {
  if (boundary.corridor === undefined) {
    throw new Error('The village has no mountain road.');
  }
  return boundary.corridor;
}

/**
 * Finds the edge of the floor of a valley that a boundary closes in.
 *
 * @param {Boundary} boundary - The boundary, along the outline of the
 *   floor, from one end of its mouth round its head to the other end.
 * @returns {GroundVector[]} The corners of the outline, from the middle of
 *   the boundary, in order.
 * @throws {Error} If the boundary has no outline.
 */
function findFloorEdge(boundary: Boundary): GroundVector[] {
  if (boundary.outline === undefined) {
    throw new Error('The village has no floor of the valley.');
  }
  return boundary.outline.map(({ x, z }: GroundVector) => ({
    x: x - boundary.x,
    z: z - boundary.z,
  }));
}

/**
 * Traces a crest: a smooth Catmull-Rom curve through its points, its
 * height rising or falling steadily from each point to the next.
 *
 * @param {readonly CrestPoint[]} crest - The points it runs through.
 * @returns {CrestSample[]} The points of the curve, from the first point
 *   it runs through on to the last, each with the way its back slope falls
 *   away.
 */
function traceCrest(crest: readonly CrestPoint[]): CrestSample[] {
  const curve: CurvePoint[] = traceCurve(
    crest.map(
      ([x, z]: CrestPoint): CurvePoint => [x - BOUNDARY.x, z - BOUNDARY.z],
    ),
    false,
    CREST_SAMPLES,
  );
  return curve.map(([x, z]: CurvePoint, index: number): CrestSample => {
    const span: number = Math.min(
      Math.floor(index / CREST_SAMPLES),
      crest.length - 2,
    );
    const [, , from = 0] = crest[span] ?? [];
    const [, , to = from] = crest[span + 1] ?? [];
    const [beforeX = x, beforeZ = z] = curve[index - 1] ?? [];
    const [afterX = x, afterZ = z] = curve[index + 1] ?? [];
    const along: number = Math.hypot(afterX - beforeX, afterZ - beforeZ);
    return {
      point: { x, z },
      height: MathUtils.lerp(from, to, index / CREST_SAMPLES - span),
      back: {
        x: -(afterZ - beforeZ) / along,
        z: (afterX - beforeX) / along,
      },
    };
  });
}

/**
 * Measures how far along a line each of its points lies, as a share of its
 * length.
 *
 * @param {readonly GroundVector[]} line - The points of the line.
 * @returns {number[]} The shares, from 0 at the first point to 1 at the
 *   last.
 */
function measureShares(line: readonly GroundVector[]): number[] {
  const lengths: number[] = [0];
  line.forEach((point: GroundVector, index: number) => {
    const before: GroundVector = line[index - 1] ?? point;
    const length: number = lengths.at(-1) ?? 0;
    if (index > 0) {
      lengths.push(length + Math.hypot(point.x - before.x, point.z - before.z));
    }
  });
  const total: number = lengths.at(-1) ?? 0;
  return lengths.map((length: number) => (total > 0 ? length / total : 0));
}

/**
 * Finds the point some share of the way along a line.
 *
 * @param {readonly GroundVector[]} line - The points of the line.
 * @param {readonly number[]} shares - How far along the line each of its
 *   points lies, as {@link measureShares} measures it.
 * @param {number} share - How far along the line, from 0 to 1.
 * @returns {GroundVector} The point.
 */
function findAlong(
  line: readonly GroundVector[],
  shares: readonly number[],
  share: number,
): GroundVector {
  const after: number = shares.findIndex((at: number) => at >= share);
  const end: GroundVector = line[after === -1 ? line.length - 1 : after] ?? {
    x: 0,
    z: 0,
  };
  const start: GroundVector = line[after - 1] ?? end;
  const from: number = shares[after - 1] ?? 0;
  const to: number = shares[after] ?? from;
  const part: number = to > from ? (share - from) / (to - from) : 0;
  return {
    x: MathUtils.lerp(start.x, end.x, part),
    z: MathUtils.lerp(start.z, end.z, part),
  };
}

/**
 * Lists the points of the foot of the ridges along a side of the mountain
 * road, from a step past the palisade gate out past the near shore of
 * the mountain lake: the foot runs on from the end of the floor of the
 * valley at the gate, on that side, to there.
 *
 * @param {number} side - The side of the road: 1 toward +X, or -1 toward
 *   -X.
 * @param {number} setback - How far out from the side of the road the
 *   foot lies, in meters.
 * @returns {GroundVector[]} The points, from the middle of the boundary,
 *   from the gate out.
 */
function listRoadFeet(side: number, setback: number): GroundVector[] {
  const feet: GroundVector[] = [];
  for (
    let along: number = GATE_ALONG + ROAD_FOOT_STEP;
    along <= ROAD_FOOT_END;
    along += ROAD_FOOT_STEP
  ) {
    feet.push({ x: side * (ROAD.halfWidth + setback), z: along });
  }
  return feet;
}

/**
 * Finds the two stretches of the ridges along the valley: the main ridge,
 * rising from the east side of the mountain road, from the lake in to the
 * palisade gate, and from the east side of the floor of the valley round
 * to the point of its head; and the spur, rising from the west side of the
 * floor, from the point of the head round to the gate, and from beyond the
 * stream on the west side of the road out to the lake.
 *
 * @returns {RidgeStretch[]} The stretches, the main ridge first.
 */
function findRidgeStretches(): RidgeStretch[] {
  const head: number = FLOOR_EDGE.reduce(
    (found: number, point: GroundVector, index: number) =>
      point.z < (FLOOR_EDGE[found]?.z ?? Infinity) ? index : found,
    0,
  );
  return [
    {
      feet: [
        ...listRoadFeet(1, 0).toReversed(),
        ...FLOOR_EDGE.slice(0, head + 1),
      ],
      crest: traceCrest(MAIN_RIDGE),
    },
    {
      feet: [
        ...FLOOR_EDGE.slice(head),
        ...listRoadFeet(-1, WEST_ROAD_FOOT_SETBACK),
      ],
      crest: traceCrest(WEST_SPUR),
    },
  ];
}

/**
 * Finds how far along a line the point of it nearest a point lies.
 *
 * @param {readonly GroundVector[]} line - The points of the line.
 * @param {readonly number[]} shares - How far along the line each of its
 *   points lies, as {@link measureShares} measures it.
 * @param {GroundVector} point - The point.
 * @returns {number} How far along the line the nearest point lies, as a
 *   share of its length.
 */
function findNearestShare(
  line: readonly GroundVector[],
  shares: readonly number[],
  point: GroundVector,
): number {
  let nearest = Infinity;
  let found = 0;
  line.forEach((end: GroundVector, index: number) => {
    const start: GroundVector | undefined = line[index - 1];
    if (start === undefined) {
      return;
    }
    const dx: number = end.x - start.x;
    const dz: number = end.z - start.z;
    const length: number = dx * dx + dz * dz;
    const part: number =
      length === 0
        ? 0
        : MathUtils.clamp(
            ((point.x - start.x) * dx + (point.z - start.z) * dz) / length,
            0,
            1,
          );
    const distance: number = Math.hypot(
      point.x - start.x - part * dx,
      point.z - start.z - part * dz,
    );
    if (distance < nearest) {
      nearest = distance;
      found = MathUtils.lerp(
        shares[index - 1] ?? 0,
        shares[index] ?? 0,
        part,
      );
    }
  });
  return found;
}

/**
 * Finds the columns of a stretch of the ridges along the valley, one a
 * point of its crest, each rising from the point of its edge nearest the
 * point of the crest, or from where the column before it rises, if that
 * is farther along the edge.
 *
 * @param {RidgeStretch} stretch - The stretch.
 * @returns {RidgeColumn[]} The columns, in the order its edge runs.
 */
function findColumns({ feet, crest }: RidgeStretch): RidgeColumn[] {
  const shares: number[] = measureShares(feet);
  let along = 0;
  return crest.map((sample: CrestSample, index: number): RidgeColumn => {
    if (index === 0 || index === crest.length - 1) {
      along = index === 0 ? 0 : 1;
    } else {
      along = Math.max(along, findNearestShare(feet, shares, sample.point));
    }
    return { foot: findAlong(feet, shares, along), along, crest: sample };
  });
}

/**
 * Moves a point of the slopes a little at random, and raises or lowers it
 * a little, so that the facets around it are irregular.
 *
 * @param {HillPoint} point - The point.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {HillPoint} The point, moved.
 */
function roughen([x, z, height]: HillPoint, random: () => number): HillPoint {
  return [
    x + (random() * 2 - 1) * FACET_WANDER,
    z + (random() * 2 - 1) * FACET_WANDER,
    height * (1 + (random() * 2 - 1) * FACET_ROUGHNESS),
  ];
}

/**
 * Shapes a point of the ridges beyond the palisade gate to the mountain
 * lake, as {@link shapeToLake} does, and leaves one short of the gate as it
 * is.
 *
 * @param {HillPoint} point - The point, from the middle of the boundary.
 * @returns {HillPoint} The point, where and as high as it stands.
 */
function shapeBeyondGate(point: HillPoint): HillPoint {
  return point[1] > GATE_ALONG ? shapeToLake(point) : point;
}

/**
 * Finds the points of every row of the ridges along the valley above their
 * foot, a point a column: up their inner slope to their crest, and down
 * their back slope, those between a little out of line, and those beyond
 * the palisade gate falling into the mountain lake.
 *
 * @param {readonly RidgeColumn[]} columns - The columns of the ridges.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {HillPoint[][]} The rows, the lowest on the inner slope first,
 *   around the middle of the boundary.
 */
function findRidgeRows(
  columns: readonly RidgeColumn[],
  random: () => number,
): HillPoint[][] {
  return [
    ...INNER_ROWS.map(([out, rise]: HillRow) =>
      columns.map(
        ({ foot, crest }: RidgeColumn): HillPoint =>
          roughen(
            [
              MathUtils.lerp(foot.x, crest.point.x, out),
              MathUtils.lerp(foot.z, crest.point.z, out),
              crest.height * (rise ?? 0),
            ],
            random,
          ),
      ),
    ),
    columns.map(({ crest }: RidgeColumn): HillPoint => [
      crest.point.x,
      crest.point.z,
      crest.height,
    ]),
    ...BACK_ROWS.map(([out, rise]: HillRow) =>
      columns.map(({ crest }: RidgeColumn): HillPoint => {
        const point: HillPoint = [
          crest.point.x + crest.back.x * BACK_RUN * out,
          crest.point.z + crest.back.z * BACK_RUN * out,
          crest.height * (rise ?? 0),
        ];
        return rise === null
          ? [point[0], point[1], -FOOT_DEPTH]
          : roughen(point, random);
      }),
    ),
  ].map((row: HillPoint[]) => row.map(shapeBeyondGate));
}

/**
 * Puts a triangle of the slopes into a list of positions, its top side
 * facing up.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {readonly (HillPoint | undefined)[]} corners - The corners, from
 *   the middle of the boundary; none is put in if any is missing, or if
 *   the triangle has no area seen from above.
 */
function addFacet(
  positions: number[],
  corners: readonly (HillPoint | undefined)[],
): void {
  const [a, b, c] = corners;
  if (a === undefined || b === undefined || c === undefined) {
    return;
  }
  const up: number =
    (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
  if (up === 0) {
    return;
  }
  for (const [x, z, height] of up > 0 ? [a, b, c] : [a, c, b]) {
    positions.push(x, height, z);
  }
}

/**
 * Puts the triangles between rows of points of the slopes, each with a
 * point a column, into a list of positions.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {readonly (readonly HillPoint[])[]} rows - The rows.
 */
function addGrid(
  positions: number[],
  rows: readonly (readonly HillPoint[])[],
): void {
  rows.slice(1).forEach((upper: readonly HillPoint[], index: number) => {
    const lower: readonly HillPoint[] = rows[index] ?? [];
    for (let column = 0; column + 1 < lower.length; column++) {
      const a: HillPoint | undefined = lower[column];
      const b: HillPoint | undefined = lower[column + 1];
      const c: HillPoint | undefined = upper[column];
      const d: HillPoint | undefined = upper[column + 1];
      // The facets lean one way and the other in turn.
      if ((column + index) % 2 === 0) {
        addFacet(positions, [a, c, b]);
        addFacet(positions, [b, c, d]);
      } else {
        addFacet(positions, [a, d, b]);
        addFacet(positions, [a, c, d]);
      }
    }
  });
}

/**
 * Puts the triangles between the foot of a stretch of the ridges along the
 * valley and the lowest row of its inner slope into a list of positions,
 * each next triangle moving on by one point along either, whichever is
 * nearer the start of the edge, as a share of its length: for a point of
 * the row, where its column rises from.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {RidgeStretch} stretch - The stretch.
 * @param {readonly RidgeColumn[]} columns - The columns of the stretch.
 * @param {readonly HillPoint[]} row - The points of the lowest row of its
 *   inner slope, one a column.
 */
function addFootBand(
  positions: number[],
  { feet }: RidgeStretch,
  columns: readonly RidgeColumn[],
  row: readonly HillPoint[],
): void {
  const footShares: number[] = measureShares(feet);
  const topShares: number[] = columns.map(
    ({ along }: RidgeColumn) => along,
  );
  const ground: HillPoint[] = feet.map(
    ({ x, z }: GroundVector): HillPoint => shapeBeyondGate([x, z, 0]),
  );
  let foot = 0;
  let top = 0;
  while (foot + 1 < ground.length || top + 1 < row.length) {
    const nextFoot: number = footShares[foot + 1] ?? Infinity;
    const nextTop: number = topShares[top + 1] ?? Infinity;
    if (nextFoot <= nextTop) {
      addFacet(positions, [ground[foot], ground[foot + 1], row[top]]);
      foot++;
    } else {
      addFacet(positions, [ground[foot], row[top + 1], row[top]]);
      top++;
    }
  }
}

/**
 * Finds the points of every row of the main ridge on from where the spur
 * joins it to the mountains, a point a column along its crest: from its
 * foot on its west side over its crest to its foot on its east side.
 *
 * @param {readonly CrestSample[]} crest - The points of its crest.
 * @param {() => number} random - The source of numbers that seem random,
 *   for the points of its flanks a little out of line.
 * @returns {HillPoint[][]} The rows, around the middle of the boundary.
 */
function findSpinePoints(
  crest: readonly CrestSample[],
  random: () => number,
): HillPoint[][] {
  const across: HillRow[] = [
    ...SPINE_ROWS.toReversed().map(
      ([out, rise]: HillRow): HillRow => [-out, rise],
    ),
    ...SPINE_ROWS.slice(1),
  ];
  return across.map(([out, rise]: HillRow) =>
    crest.map(({ point, height, back }: CrestSample): HillPoint => {
      const reach: number =
        (SPINE_BASE_HALF_WIDTH + SPINE_WIDENING * height) * out;
      const at: HillPoint = [
        point.x + back.x * reach,
        point.z + back.z * reach,
        rise === null ? -FOOT_DEPTH : height * rise,
      ];
      return rise === null || out === 0 ? at : roughen(at, random);
    }),
  );
}

/**
 * Tells whether a point on the ground lies in the mountain lake, or beyond
 * it as seen from the middle of the valley.
 *
 * @param {GroundVector} point - The point, in the world.
 * @returns {boolean} Whether it lies in or beyond the lake.
 */
function isDrowned(point: GroundVector): boolean {
  const [near = Infinity] =
    MOUNTAIN_LAKE.measureReach(Math.atan2(point.x, point.z)) ?? [];
  return MOUNTAIN_LAKE.isInside(point) || Math.hypot(point.x, point.z) > near;
}

/**
 * Shapes a point of the hills to the mountain lake: moved back along the
 * mountain road to a little short of the shore where it would lie in the
 * lake, beyond it, or nearer the shore than that, and falling smoothly into
 * the ground toward the shore, from a distance that wanders along it; or,
 * from {@link EAST_BANK_FROM} on, moved back to within the bank, and
 * falling no deeper than a hair under the ground, so that the main ridge
 * rises right from the bank there.
 *
 * @param {HillPoint} point - The point, from the middle of the boundary.
 * @returns {HillPoint} The point, where and as high as it stands with the
 *   lake.
 */
function shapeToLake([x, z, height]: HillPoint): HillPoint {
  const across: number = BOUNDARY.x + x;
  let along: number = BOUNDARY.z + z;
  const isBanked: boolean = across >= EAST_BANK_FROM;
  const margin: number = isBanked ? BANKED_SHORE_MARGIN : SHORE_MARGIN;
  if (isDrowned({ x: across, z: along + margin })) {
    let shore: number = along + margin;
    while (shore > BOUNDARY.z && isDrowned({ x: across, z: shore })) {
      shore -= SHORE_SEARCH_STEP;
    }
    along = Math.min(along, shore - margin);
  }
  const ground: GroundVector = { x: across, z: along };
  const fall: number = measureWavyLength(SHORE_FALL, SHORE_FALL_WAVES, ground);
  const distance: number = MOUNTAIN_LAKE.measureShoreDistance(ground);
  const shaped: number = MathUtils.lerp(
    -FOOT_DEPTH,
    height,
    MathUtils.smoothstep(distance, 0, fall),
  );
  return [
    x,
    ground.z - BOUNDARY.z,
    isBanked ? Math.max(shaped, -BANKED_SINK) : shaped,
  ];
}

/**
 * Creates the slopes of the hills: the ridges along the valley, from the
 * mountain lake in along the east side of the mountain road, round the
 * head of the valley and out along the west side of the road into the lake
 * again, and the main ridge on from the head of the valley to the
 * mountains, in low-poly facets with their tops facing up.
 *
 * @param {readonly RidgeStretch[]} stretches - The stretches of the ridges
 *   along the valley, the main ridge first.
 * @param {readonly RidgeColumn[][]} columns - The columns of each stretch.
 * @param {readonly CrestSample[]} spine - The points of the crest of the
 *   main ridge on from the head of the valley.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {Mesh} The slopes, around the middle of the boundary.
 */
function createSlopes(
  stretches: readonly RidgeStretch[],
  columns: readonly RidgeColumn[][],
  spine: readonly CrestSample[],
  random: () => number,
): Mesh {
  const positions: number[] = [];
  const rows: HillPoint[][] = findRidgeRows(columns.flat(), random);
  const [lowest = []] = rows;
  addGrid(positions, rows);
  let start = 0;
  stretches.forEach((stretch: RidgeStretch, index: number) => {
    const own: readonly RidgeColumn[] = columns[index] ?? [];
    const count: number = own.length;
    addFootBand(positions, stretch, own, lowest.slice(start, start + count));
    // Where one stretch meets the next, at the point of the head of the
    // valley, the foot of both.
    const [head] = stretch.feet.slice(-1);
    if (head !== undefined && index + 1 < stretches.length) {
      addFacet(positions, [
        [head.x, head.z, 0],
        lowest[start + count - 1],
        lowest[start + count],
      ]);
    }
    start += count;
  });
  addGrid(positions, findSpinePoints(spine, random));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new Mesh(
    geometry,
    new MeshStandardMaterial({
      color: SLOPE_LOOK.color,
      roughness: 1,
      flatShading: true,
    }),
  );
}

/**
 * Creates the shape of a pine tree.
 *
 * @returns {BufferGeometry} The tree, one meter tall, standing on the
 *   origin.
 */
function createTreeShape(): BufferGeometry {
  const tiers: BufferGeometry[] = TIERS.map(
    ([bottom, top, low, high]: Tier) => {
      const tier = new CylinderGeometry(top, bottom, high - low, TREE_SIDES);
      tier.translate(0, (low + high) / 2, 0);
      return tier;
    },
  );
  return mergeGeometries(tiers);
}

/**
 * Finds the direction of a point from where the eye looks out from, as a
 * whole number of the directions the skyline is measured in.
 *
 * @param {GroundVector} eye - Where the eye looks out from.
 * @param {number} x - The point along the X axis.
 * @param {number} z - The point along the Z axis.
 * @returns {number} The direction, from 0 up to
 *   {@link SKYLINE_DIRECTIONS}, around the Y axis from +Z toward +X.
 */
function findSkyDirection(eye: GroundVector, x: number, z: number): number {
  const turn: number = Math.atan2(x - eye.x, z - eye.z) / (2 * Math.PI);
  return (
    (Math.floor(turn * SKYLINE_DIRECTIONS) + SKYLINE_DIRECTIONS) %
    SKYLINE_DIRECTIONS
  );
}

/**
 * Measures the skyline of the mountains seen from each place the eye looks
 * out from: how high their corners rise on the sky in each direction, at
 * their highest.
 *
 * @param {Object3D} mountains - The mountains, as created, standing around
 *   the origin of the world.
 * @returns {number[][]} For each place, as {@link SKY_EYES} lists them,
 *   and each direction, the angle of the skyline above the horizon, in
 *   radians.
 */
function measureSkylines(mountains: Object3D): number[][] {
  const skylines: number[][] = SKY_EYES.map(() =>
    new Array<number>(SKYLINE_DIRECTIONS).fill(-Math.PI / 2),
  );
  const mark = (point: Vector3): void => {
    const x: number = point.x - BOUNDARY.x;
    const z: number = point.z - BOUNDARY.z;
    SKY_EYES.forEach((eye: GroundVector, place: number) => {
      const skyline: number[] | undefined = skylines[place];
      const distance: number = Math.hypot(x - eye.x, z - eye.z);
      if (skyline === undefined || distance === 0) {
        return;
      }
      const direction: number = findSkyDirection(eye, x, z);
      skyline[direction] = Math.max(
        skyline[direction] ?? -Math.PI / 2,
        Math.atan2(point.y - EYE_HEIGHT, distance),
      );
    });
  };
  const start = new Vector3();
  const end = new Vector3();
  const along = new Vector3();
  mountains.updateMatrixWorld(true);
  mountains.traverse((part: Object3D) => {
    if (!(part instanceof Mesh)) {
      return;
    }
    const geometry = part.geometry as BufferGeometry;
    const matrix: Matrix4 = part.matrixWorld;
    const position = geometry.getAttribute('position');
    // Along every side of every triangle, so that the skyline between its
    // corners is not missed.
    for (let index = 0; index < position.count; index++) {
      const next: number = index % 3 === 2 ? index - 2 : index + 1;
      start.fromBufferAttribute(position, index).applyMatrix4(matrix);
      end.fromBufferAttribute(position, next).applyMatrix4(matrix);
      for (let sample = 0; sample < SKYLINE_EDGE_SAMPLES; sample++) {
        mark(along.lerpVectors(start, end, sample / SKYLINE_EDGE_SAMPLES));
      }
    }
  });
  return skylines;
}

/**
 * Tells whether the top of a pine tree stays below the skyline of the far
 * mountains, seen from every place the eye looks out from, in its
 * direction and the directions on either side.
 *
 * @param {readonly (readonly number[])[]} skylines - The skylines of the
 *   mountains, as {@link measureSkylines} measures them.
 * @param {GroundVector} foot - Where the tree stands, from the middle of
 *   the boundary.
 * @param {number} top - How high its top is, in meters.
 * @returns {boolean} Whether it does.
 */
function isUnderSkyline(
  skylines: readonly (readonly number[])[],
  foot: GroundVector,
  top: number,
): boolean {
  return SKY_EYES.every((eye: GroundVector, index: number) => {
    const skyline: readonly number[] = skylines[index] ?? [];
    const direction: number = findSkyDirection(eye, foot.x, foot.z);
    const far: number = Math.min(
      ...[-1, 0, 1].map(
        (offset: number) =>
          skyline[
            (direction + offset + SKYLINE_DIRECTIONS) % SKYLINE_DIRECTIONS
          ] ?? -Math.PI / 2,
      ),
    );
    const rise: number = Math.atan2(
      top - EYE_HEIGHT,
      Math.hypot(foot.x - eye.x, foot.z - eye.z),
    );
    return rise <= far - TREE_SKY_CLEARANCE;
  });
}

/**
 * Finds where the pine trees stand on the slopes: as a forest, evenly,
 * from the foot of the ridges along the valley up their inner slopes, short
 * of their crest; few on the headlands where they reach into the mountain
 * lake; a few on the lower flanks of the main ridge on from the head of
 * the valley; each below the far mountains on the sky, seen from the floor
 * of the valley, and all off the road.
 *
 * @param {Mesh} slopes - The slopes of the hills, around the origin.
 * @param {Object3D} mountains - The mountains behind the hills, standing
 *   around the origin of the world.
 * @param {readonly RidgeColumn[]} columns - The columns of the ridges along
 *   the valley.
 * @param {readonly CrestSample[]} spine - The points of the crest of the
 *   main ridge on from the head of the valley.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {Matrix4[]} How each tree stands, from one meter tall on the
 *   origin.
 */
function placeTrees(
  slopes: Mesh,
  mountains: Object3D,
  columns: readonly RidgeColumn[],
  spine: readonly CrestSample[],
  random: () => number,
): Matrix4[] {
  const raycaster = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const skylines: number[][] = measureSkylines(mountains);
  const trees: Matrix4[] = [];
  const feet: GroundVector[] = [];
  const tryTree = (
    foot: GroundVector,
    isFit: (top: number, footing: number) => boolean,
  ): void => {
    const height: number = pickInRange(TREE_HEIGHT, random());
    const girth: number = pickInRange(TREE_GIRTH, random());
    const yaw: number = random() * 2 * Math.PI;
    const spacing: number =
      foot.z > GATE_ALONG ? HEADLAND_TREE_SPACING : TREE_SPACING;
    if (
      (Math.abs(foot.x) < ROAD.halfWidth + TREE_ROAD_CLEARANCE &&
        foot.z > 0) ||
      Math.hypot(foot.x, foot.z) <
        measureBoundaryReach(BOUNDARY, foot) + TREE_FLOOR_CLEARANCE ||
      feet.some(
        (other: GroundVector) =>
          Math.hypot(other.x - foot.x, other.z - foot.z) < spacing,
      )
    ) {
      return;
    }
    raycaster.set(new Vector3(foot.x, LOOK_DOWN_HEIGHT, foot.z), down);
    const [ground] = raycaster.intersectObject(slopes);
    if (ground === undefined || ground.point.y < TREE_LEAST_FOOTING) {
      return;
    }
    const top: number = ground.point.y - TREE_SINK + height;
    if (!isFit(top, ground.point.y)) {
      return;
    }
    feet.push(foot);
    trees.push(
      new Matrix4().compose(
        new Vector3(foot.x, ground.point.y - TREE_SINK, foot.z),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
        new Vector3(height * girth, height, height * girth),
      ),
    );
  };
  for (let index = 0; index < RIDGE_TREE_TRIES; index++) {
    // Anywhere between two columns, so that the trees spread evenly.
    const between: number = random() * (columns.length - 1);
    const share: number = pickInRange(RIDGE_TREE_REACH, random());
    const near: RidgeColumn | undefined = columns[Math.floor(between)];
    const far: RidgeColumn | undefined = columns[Math.floor(between) + 1];
    if (near === undefined || far === undefined) {
      continue;
    }
    const part: number = between - Math.floor(between);
    const foot: GroundVector = {
      x: MathUtils.lerp(near.foot.x, far.foot.x, part),
      z: MathUtils.lerp(near.foot.z, far.foot.z, part),
    };
    const crest: GroundVector = {
      x: MathUtils.lerp(near.crest.point.x, far.crest.point.x, part),
      z: MathUtils.lerp(near.crest.point.z, far.crest.point.z, part),
    };
    const at: GroundVector = {
      x: MathUtils.lerp(foot.x, crest.x, share),
      z: MathUtils.lerp(foot.z, crest.z, share),
    };
    tryTree(at, (top: number) => isUnderSkyline(skylines, at, top));
  }
  for (let index = 0; index < FLANK_TREE_TRIES; index++) {
    const crest: CrestSample | undefined =
      spine[Math.floor(random() * spine.length)];
    const side: number = random() < 0.5 ? -1 : 1;
    const share: number = pickInRange(FLANK_TREE_REACH, random());
    if (crest === undefined) {
      continue;
    }
    const reach: number =
      side *
      share *
      (SPINE_BASE_HALF_WIDTH + SPINE_WIDENING * crest.height);
    const at: GroundVector = {
      x: crest.point.x + crest.back.x * reach,
      z: crest.point.z + crest.back.z * reach,
    };
    tryTree(
      at,
      (top: number, footing: number) =>
        footing <= FLANK_TREE_HIGHEST_FOOTING &&
        isUnderSkyline(skylines, at, top),
    );
  }
  return trees;
}

/**
 * Creates pine trees as the hills have them, drawn all at once, each a
 * little brighter or darker than the next.
 *
 * @param {readonly Matrix4[]} places - How each tree stands, from one
 *   meter tall on the origin.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {InstancedMesh} The trees.
 */
export function createPineTrees(
  places: readonly Matrix4[],
  random: () => number,
): InstancedMesh {
  const material = new MeshStandardMaterial({
    color: TREE_LOOK.color,
    roughness: 1,
    flatShading: true,
  });
  const trees = new InstancedMesh(createTreeShape(), material, places.length);
  places.forEach((place: Matrix4, index: number) => {
    trees.setMatrixAt(index, place);
    trees.setColorAt(
      index,
      new Color().setScalar(pickInRange(TREE_SHADE, random())),
    );
  });
  trees.computeBoundingSphere();
  return trees;
}

/**
 * Creates the ridges that flank the valley, rising from the ground right at
 * the boundary that the players cannot leave, so that the players stop at
 * their foot, but for the gorge west of the road beyond the palisade gate,
 * where the spur stands back past the stream, in few, large, irregular
 * facets.  The main ridge on the east side climbs on from behind the head
 * of the valley to the mountains, into the crest of the nearest ridge; the
 * spur on the west side joins it in a Y behind the head of the valley.
 * Both run on past the palisade gate on either side of the mountain road,
 * fall smoothly into the mountain lake that ends the road, and end under
 * its water.  A forest of pine trees covers the slopes that face the
 * village and the road, up to short of the crests, every tree below the far
 * mountains on the sky seen from the floor of the valley.  They are the
 * same every time.
 *
 * @param {Object3D} mountains - The mountains behind the hills, standing
 *   around the origin of the world.
 * @returns {Group} The hills, named `hills`, standing around the middle of
 *   the boundary, with their slopes as the first child and their trees as
 *   the second.
 */
export function createHills(mountains: Object3D): Group {
  const random: () => number = createRandom(0x4111);
  const stretches: RidgeStretch[] = findRidgeStretches();
  const columns: RidgeColumn[][] = stretches.map(findColumns);
  const spine: CrestSample[] = traceCrest(MAIN_RIDGE_ON);
  const slopes: Mesh = createSlopes(stretches, columns, spine, random);
  const hills = new Group();
  hills.name = 'hills';
  hills.add(
    slopes,
    createPineTrees(
      placeTrees(slopes, mountains, columns.flat(), spine, random),
      random,
    ),
  );
  hills.position.set(BOUNDARY.x, 0, BOUNDARY.z);
  return hills;
}

/**
 * The hills, which take on the color of the sky instead of their own, as
 * far as told, as the mountains do, each part glowing in the color of the
 * sky a little darker than the mountains as its own color fades, the trees
 * darker than the slopes.
 */
export class TintedHills implements SkyTinted {
  /** The hills. */
  readonly object: Object3D;

  /**
   * Has the hills take on the color of the sky when told.
   *
   * @param {Object3D} hills - The hills, as {@link createHills} creates
   *   them.
   */
  constructor(hills: Object3D) {
    this.object = hills;
  }

  /**
   * Has the hills take on the color of the sky instead of their own, as
   * far as told.
   *
   * @param {Color} sky - The color of the sky.
   * @param {number} share - How far they take on the color of the sky,
   *   from 0 for their own colors to 1 for the color of the sky alone.
   */
  tint(sky: Color, share: number): void {
    this.object.children.forEach((child: Object3D, index: number) => {
      const look: HillLook | undefined = LOOKS[index];
      if (look === undefined || !(child instanceof Mesh)) {
        return;
      }
      tintPart(child.material as MeshStandardMaterial, look, sky, share);
    });
  }
}

/**
 * Pine trees, as {@link createPineTrees} creates them, which take on the
 * color of the sky instead of their own, as far as told, as the trees on
 * the hills do.
 */
export class TintedPineTrees implements SkyTinted {
  /** The trees. */
  readonly object: Mesh;

  /**
   * Has pine trees take on the color of the sky when told.
   *
   * @param {Mesh} trees - The trees.
   */
  constructor(trees: Mesh) {
    this.object = trees;
  }

  /**
   * Has the trees take on the color of the sky instead of their own, as
   * far as told.
   *
   * @param {Color} sky - The color of the sky.
   * @param {number} share - How far they take on the color of the sky,
   *   from 0 for their own color to 1 for the color of the sky alone.
   */
  tint(sky: Color, share: number): void {
    const material = this.object.material as MeshStandardMaterial;
    tintPart(material, TREE_LOOK, sky, share);
  }
}

/**
 * Has a part of the hills take on the color of the sky instead of its own,
 * as far as told.
 *
 * @param {MeshStandardMaterial} material - The material of the part.
 * @param {HillLook} look - How the part looks.
 * @param {Color} sky - The color of the sky.
 * @param {number} share - How far it takes on the color of the sky, from 0
 *   for its own color to 1 for the color of the sky alone.
 */
function tintPart(
  material: MeshStandardMaterial,
  look: HillLook,
  sky: Color,
  share: number,
): void {
  tintTowardSky(material, look.color, sky, share, look.skyShade * share);
}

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
 * @module client/tests/scenery/hills Tests for the low ridges that flank the
 *   valley of the village and the hills that line the mountain road out of
 *   it.
 */

import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from 'three';
import type { Object3D, Scene } from 'three';
import { describe, expect, it } from 'vitest';

import {
  BROOK,
  MAIN_STREAM,
  MOUNTAIN_LAKE_NEAR_SHORE,
  MOUNTAIN_ROAD_HALF_WIDTH,
  NOON,
  PALISADE_GATE_POSE,
  PLAYER_RADIUS,
  PLAZA_CENTER,
  STREAM_FOOTPRINTS,
  Terrain,
  VALLEY_MOUTH_EAST_REACH,
  VALLEY_MOUTH_WEST_REACH,
  VILLAGE_TERRAIN,
  createShapeGeometry,
  findCorridorMouth,
  findFootprints,
  findPlacement,
  measureBoundaryReach,
} from '@clovervale/shared';
import type {
  BandPoint,
  Boundary,
  GroundVector,
  Shape,
} from '@clovervale/shared';

import { EARTH_PATHS } from '../../src/scenery/bare-earth.ts';
import { TintedHills, createHills } from '../../src/scenery/hills.ts';
import type { Hills } from '../../src/scenery/hills.ts';
import { MOUNTAIN_LAKE } from '../../src/scenery/mountain-lake.ts';
import {
  TintedMountains,
  createMountains,
} from '../../src/scenery/mountains.ts';
import type { Mountains } from '../../src/scenery/mountains.ts';
import type { Range } from '../../src/scenery/ranges.ts';
import {
  BANK_WIDTH as STREAM_BANK_WIDTH,
  MOUTH_FAN,
} from '../../src/scenery/stream.ts';
import { createVillageScene } from '../../src/scenery/village-scene.ts';
import { listCorners, measureReach } from '../helpers/scenery.ts';

/** The boundary the players cannot leave. */
const BOUNDARY: Boundary = VILLAGE_TERRAIN.boundary;
/**
 * The way out of the village through its gate, from the middle of the
 * boundary, as the turn around the Y axis from +Z toward +X, in degrees.
 */
const GATE_HEADING = 0;
/**
 * How far inside the boundary the hills may reach, at most, to allow for
 * rounding, in meters.
 */
const TOLERANCE = 1e-3;
/**
 * How far beyond the boundary the hills are looked for, to see them rising
 * right from it, in meters.
 */
const FOOT_STEP = 1;
/**
 * How far from the way out through the gate the hills close in the
 * valley, at least, in degrees.
 */
const CLOSED_BEYOND = 40;
/**
 * How far to either side of the way out through the gate the skyline is
 * lowest, at most, in degrees.
 */
const OPEN_WITHIN = 10;
/** The number of directions the hills are measured in. */
const DIRECTIONS = 180;
/** How high above the ground the eye looks from, in meters. */
const EYE_HEIGHT = 1.7;
/**
 * The highest the hills and the pine trees on them rise above the horizon
 * from the middle of the valley, in degrees: below the far mountains.
 */
const HIGHEST_SKYLINE = 12;
/**
 * How long the stretches of the valley are, along Z, that the crests are
 * measured over, in meters.
 */
const STRETCH = 10;
/**
 * How high the ridges rise along the valley, from the lowest to the
 * highest of their stretches, in meters.
 */
const RIDGE_HEIGHTS: Range = [6, 10];
/**
 * How far along the valley, along Z, the main ridge is measured, from
 * behind the head of the valley to near the palisade gate, in meters.
 */
const MAIN_RIDGE_SPAN: Range = [-80, 50];
/**
 * How far along the valley, along Z, the spur is measured, from behind the
 * head of the valley to near the palisade gate, in meters.
 */
const SPUR_SPAN: Range = [-76, 54];
/**
 * How far along the valley, along Z, the main ridge is followed on to the
 * mountains, in meters.
 */
const CLIMB_SPAN: Range = [-240, 40];
/**
 * How long the stretches are, along Z, that the main ridge is followed
 * over on to the mountains, in meters.
 */
const CLIMB_STRETCH = 20;
/**
 * How high the main ridge rises at its far end, at least, in meters: into
 * the crest of the nearest ridge of mountains.
 */
const CLIMB_END = 30;
/**
 * How much higher the main ridge rises over a stretch than over the one
 * before it, at most, in meters: no wall.
 */
const STEEPEST_CLIMB = 5;
/**
 * How far past the palisade gate, along Z, the ridges are looked for
 * running on beside the mountain road, in meters.
 */
const PAST_GATE_REACH = 15;
/**
 * How high the ridges rise beside the mountain road just past the palisade
 * gate, at least, in meters.
 */
const LEAST_PAST_GATE = 6;
/** How much the heights may be off, in meters, to allow for rounding. */
const HEIGHT_TOLERANCE = 0.05;
/**
 * Where the eye looks out from at the far mountains over the ridges: the
 * plaza, and the way down the middle of the valley, near its head and on
 * either side of the village.
 */
const MOUNTAIN_EYES: readonly GroundVector[] = [
  PLAZA_CENTER,
  { x: 0, z: -28 },
  { x: 0, z: 10 },
  { x: 0, z: 25 },
];
/**
 * How far around from the way out through the gate the far mountains are
 * looked for over the ridges, at most, in degrees: short of the main ridge
 * behind the head of the valley, which climbs on to them.
 */
const MOUNTAINS_WITHIN = 165;
/** How far apart the far mountains are looked for, in degrees. */
const MOUNTAIN_STEP = 3;
/**
 * How far above the ridges the far mountains show, at least, in degrees.
 */
const LEAST_MOUNTAIN_SHOW = 0.5;
/**
 * How far above the ridges and the pine trees on them the far mountains
 * show, at least, in degrees.
 */
const LEAST_MOUNTAIN_SHOW_OVER_TREES = 0.25;
/**
 * How far apart the hills are looked for along and across the mountain
 * road, in meters.
 */
const ROAD_STEP = 1;
/**
 * How far beyond the palisade gate the slopes are looked for on either
 * side of the mountain road, in meters: short of where they fall toward
 * the mountain lake.
 */
const PAST_GATE = 4;
/**
 * How far out to either side of the mountain road the hills are looked for
 * over the mountain lake, in meters: past their back slope.
 */
const LAKE_REACH = 45;
/**
 * How far before and beyond the near shore of the mountain lake at the
 * mountain road the hills are looked for over the lake, in meters.
 */
const SHORE_SPAN: Range = [-10, 10];
/**
 * How far out to either side of the mountain road the ground beyond the
 * palisade gate is looked at for where the players walk, in meters.
 */
const BEYOND_GATE_REACH = 15;
/**
 * How far apart the ground beyond the palisade gate is looked at, in
 * meters.
 */
const BEYOND_GATE_STEP = 0.5;
/**
 * How high the slopes may stand under a player beyond the palisade gate,
 * at most, in meters: no more than a hair above the flat ground.
 */
const FLAT_GROUND = 0.05;
/**
 * How wide the bare bank along the shore of the mountain lake is, in
 * meters.
 */
const BANK_WIDTH = 1.2;
/**
 * Where along the X axis the main ridge is looked at for rising right from
 * the bank of the mountain lake, east of the flat ground the players walk
 * on beside the end of the mountain road, in meters.
 */
const EAST_BANK_SPAN: Range = [15, 28];
/** How far apart along the shore the bank is looked at, in meters. */
const BANK_STEP = 1;
/**
 * How far out from the edge of the ground walked on beyond the palisade
 * gate the ground is looked at, in meters: just past it.
 */
const PAST_EDGE = 0.1;
/**
 * How near the water of the mountain lake the ground walked on beyond the
 * palisade gate may stop, at most, in meters: a little way back from it.
 */
const WATER_SETBACK = 1.5;
/**
 * How far apart along the edge of the ground walked on beyond the palisade
 * gate the ground just past it is looked at, in meters.
 */
const EDGE_STEP = 0.25;
/**
 * How far from the water of the stream the ground walked on beyond the
 * palisade gate may stop on its west side, at most, in meters: the stream
 * lies between it and the hills there.
 */
const STREAM_SETBACK = 2.5;
/**
 * How far along the valley, along Z, the stream is looked at beside a
 * point, in meters.
 */
const STREAM_SPAN = 1;
/** The least number of pine trees on the hills. */
const LEAST_TREES = 100;
/** How far a pine tree may sink into the slope, at most, in meters. */
const DEEPEST_TREE = 1;

/**
 * Finds the hills of a scene: the group named `hills`.
 *
 * @param {Scene} scene - The scene.
 * @returns {Object3D} The hills.
 * @throws {Error} If the scene has no group for its hills.
 */
function findHills(scene: Scene): Object3D {
  const hills: Object3D | undefined = scene.getObjectByName('hills');
  if (!(hills instanceof Group)) {
    throw new Error('The scene has no group for its hills.');
  }
  return hills;
}

/**
 * Finds the slopes and the pine trees of the hills.
 *
 * @param {Object3D} hills - The hills, their world matrices up to date.
 * @returns {[Mesh, InstancedMesh]} The slopes, and the trees, drawn all at
 *   once.
 */
function splitHills(hills: Object3D): [Mesh, InstancedMesh] {
  const slopes: Mesh[] = hills.children.filter(
    (child: Object3D): child is Mesh =>
      child instanceof Mesh && !(child instanceof InstancedMesh),
  );
  const trees: InstancedMesh[] = hills.children.filter(
    (child: Object3D): child is InstancedMesh =>
      child instanceof InstancedMesh,
  );
  const [slope] = slopes;
  const [tree] = trees;
  if (slope === undefined || tree === undefined) {
    throw new Error('The hills have no slopes or no trees.');
  }
  expect(slopes).toHaveLength(1);
  expect(trees).toHaveLength(1);
  return [slope, tree];
}

/**
 * Lists where the pine trees stand, in world space.
 *
 * @param {InstancedMesh} trees - The trees.
 * @returns {Vector3[]} The foot of each tree.
 */
function listTreeFeet(trees: InstancedMesh): Vector3[] {
  return Array.from({ length: trees.count }, (_, index: number) => {
    const place = new Matrix4();
    trees.getMatrixAt(index, place);
    return new Vector3()
      .setFromMatrixPosition(place)
      .applyMatrix4(trees.matrixWorld);
  });
}

/**
 * Finds how far the mountain road reaches, from where it leaves the
 * valley, at the palisade gate across its mouth, out to the end of the
 * bare earth along it, at the near shore of the mountain lake beyond.
 *
 * @returns {[number, number]} Where the road leaves the valley, the nearer
 *   of its corners there, and where its bare earth ends, along Z, in
 *   meters.
 */
function findRoadSpan(): [number, number] {
  const mouth: number = Math.min(
    findCorridorMouth(BOUNDARY, 1).z,
    findCorridorMouth(BOUNDARY, -1).z,
  );
  const [path] = EARTH_PATHS;
  const end: GroundVector | undefined = path?.points.at(-1);
  if (end === undefined) {
    throw new Error('The village has no path of bare earth.');
  }
  return [BOUNDARY.z + mouth, end.z];
}

/**
 * Finds where the west edge of the main course of the stream lies beside a
 * point along the valley: the farthest west of its water near there.
 *
 * @param {number} z - Where the point lies along Z, in meters.
 * @returns {number} Where the edge lies along X, in meters.
 */
function findStreamWest(z: number): number {
  return Math.min(
    ...MAIN_STREAM.filter(
      (point: BandPoint) => Math.abs(point.z - z) <= STREAM_SPAN,
    ).map((point: BandPoint) => point.x - point.halfWidth),
  );
}

/**
 * Measures how far a point lies from the water of the stream.
 *
 * @param {GroundVector} point - The point.
 * @returns {number} The distance, in meters, negative in the water.
 */
function measureFromStream(point: GroundVector): number {
  return Math.min(
    ...STREAM_FOOTPRINTS.map((shape: Shape) =>
      createShapeGeometry(shape).measureFromPoint(point),
    ),
  );
}

/**
 * Tells whether a point lies under the palisade, its gate or the low fence
 * across the stream, which stand in the way there in plain sight.
 *
 * @param {GroundVector} point - The point.
 * @returns {boolean} True if the point lies under the palisade, or false
 *   otherwise.
 */
function isUnderPalisade(point: GroundVector): boolean {
  return findFootprints(findPlacement('palisade-gate')).some(
    (shape: Shape) => createShapeGeometry(shape).measureFromPoint(point) <= 0,
  );
}

/**
 * Measures how far out from the middle of the boundary its edge lies, in
 * the direction of a point.
 *
 * @param {Vector3} point - The point.
 * @returns {number} The distance from the middle to the edge, in meters.
 */
function measureEdge(point: Vector3): number {
  return measureBoundaryReach(BOUNDARY, {
    x: point.x - BOUNDARY.x,
    z: point.z - BOUNDARY.z,
  });
}

/**
 * Measures how far a direction along the ground is from the way out
 * through the gate.
 *
 * @param {number} degrees - The direction, as the turn around the Y axis
 *   from +Z toward +X, in degrees.
 * @returns {number} The smaller angle between them, in degrees.
 */
function measureFromGate(degrees: number): number {
  const difference: number = Math.abs(degrees - GATE_HEADING) % 360;
  return Math.min(difference, 360 - difference);
}

/**
 * Finds the direction along the ground of a turn.
 *
 * @param {number} degrees - The turn around the Y axis from +Z toward +X,
 *   in degrees.
 * @param {number} rise - The angle above the horizon, in degrees.
 * @returns {Vector3} The direction, of unit length.
 */
function findDirection(degrees: number, rise: number): Vector3 {
  const turn: number = (degrees * Math.PI) / 180;
  const up: number = (rise * Math.PI) / 180;
  return new Vector3(
    Math.sin(turn) * Math.cos(up),
    Math.sin(up),
    Math.cos(turn) * Math.cos(up),
  );
}

/**
 * Lists the directions the hills are measured in.
 *
 * @returns {number[]} The directions, in degrees.
 */
function listDirections(): number[] {
  return Array.from(
    { length: DIRECTIONS },
    (_, index: number) => (index * 360) / DIRECTIONS,
  );
}

/**
 * Measures how high what stands around the valley rises in a direction,
 * seen from a point on the ground, by default the middle of the boundary.
 *
 * @param {readonly Object3D[]} objects - What stands around the valley.
 * @param {number} degrees - The direction along the ground, in degrees.
 * @param {GroundVector} [from] - Where the eye looks out from, on the
 *   ground.
 * @returns {number} The angle of its top above the horizon, in degrees.
 */
function measureSkyline(
  objects: readonly Object3D[],
  degrees: number,
  from: GroundVector = BOUNDARY,
): number {
  const eye = new Vector3(from.x, EYE_HEIGHT, from.z);
  let low = -5;
  let high = 40;
  for (let step = 0; step < 14; step++) {
    const middle: number = (low + high) / 2;
    const raycaster = new Raycaster(eye, findDirection(degrees, middle));
    if (raycaster.intersectObjects([...objects], true).length > 0) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

/**
 * Measures how high the crest of the slopes rises over each stretch of the
 * valley along a span of it: the highest of their corners there.
 *
 * @param {readonly Vector3[]} corners - The corners of the slopes.
 * @param {Range} span - Where the span starts and ends along Z, in meters.
 * @param {(corner: Vector3) => boolean} isMeasured - Whether a corner is
 *   one of those measured.
 * @param {number} [stretch] - How long each stretch is, along Z, by
 *   default {@link STRETCH}, in meters.
 * @returns {number[]} The heights of the crest over each stretch, from the
 *   start of the span, in meters.
 */
function measureCrest(
  corners: readonly Vector3[],
  [start, end]: Range,
  isMeasured: (corner: Vector3) => boolean,
  stretch: number = STRETCH,
): number[] {
  const count: number = Math.round((end - start) / stretch);
  return Array.from({ length: count }, (_, index: number) => {
    const from: number = start + index * stretch;
    return Math.max(
      ...corners
        .filter(
          (corner: Vector3) =>
            corner.z >= from && corner.z < from + stretch && isMeasured(corner),
        )
        .map((corner: Vector3) => corner.y),
    );
  });
}

/**
 * Tells whether a corner lies on the east side of the valley, toward +X.
 *
 * @param {Vector3} corner - The corner.
 * @returns {boolean} Whether it does, clear of the middle of the valley.
 */
function isEast(corner: Vector3): boolean {
  return corner.x > BOUNDARY.x + 0.5;
}

/**
 * Tells whether a corner lies on the west side of the valley, toward -X.
 *
 * @param {Vector3} corner - The corner.
 * @returns {boolean} Whether it does, or in the middle of the valley.
 */
function isWest(corner: Vector3): boolean {
  return corner.x < BOUNDARY.x + 0.5;
}

describe('the hills around the valley', () => {
  const scene: Scene = createVillageScene().scene;
  const hills: Object3D = findHills(scene);
  scene.updateMatrixWorld(true);
  const [slopes, trees] = splitHills(hills);

  it('stand beyond where the players can walk', () => {
    for (const point of listCorners(slopes)) {
      expect(measureReach(point)).toBeGreaterThan(
        measureEdge(point) - TOLERANCE,
      );
    }
    for (const point of listTreeFeet(trees)) {
      expect(measureReach(point)).toBeGreaterThan(measureEdge(point));
    }
  });

  it('rise from the edge of the floor of the valley all along it', () => {
    const corners: Vector3[] = listCorners(slopes);
    for (const point of BOUNDARY.outline ?? []) {
      expect(
        corners.some(
          (corner: Vector3) =>
            Math.hypot(corner.x - point.x, corner.z - point.z) < TOLERANCE &&
            Math.abs(corner.y) < TOLERANCE,
        ),
        JSON.stringify(point),
      ).toBe(true);
    }
  });

  it('rise right where the players stop, but toward the gate', () => {
    const down = new Vector3(0, -1, 0);
    for (const degrees of listDirections()) {
      if (measureFromGate(degrees) < CLOSED_BEYOND) {
        continue;
      }
      const along: Vector3 = findDirection(degrees, 0);
      const edge: number = measureBoundaryReach(BOUNDARY, along);
      const above = new Vector3(BOUNDARY.x, 100, BOUNDARY.z).addScaledVector(
        along,
        edge + FOOT_STEP,
      );
      const [hit] = new Raycaster(above, down).intersectObject(slopes);
      expect(hit?.point.y, String(degrees)).toBeGreaterThan(0);
    }
  });

  it('rise 6 to 10 meters along the valley on either side', () => {
    const corners: Vector3[] = listCorners(slopes);
    const [least, most] = RIDGE_HEIGHTS;
    for (const [span, isSide] of [
      [MAIN_RIDGE_SPAN, isEast],
      [SPUR_SPAN, isWest],
    ] as const) {
      for (const height of measureCrest(corners, span, isSide)) {
        expect(height).toBeGreaterThanOrEqual(least - HEIGHT_TOLERANCE);
        expect(height).toBeLessThanOrEqual(most + HEIGHT_TOLERANCE);
      }
    }
  });

  it('run on unbroken past the palisade gate on either side', () => {
    const corners: Vector3[] = listCorners(slopes);
    const gate: number = PALISADE_GATE_POSE.z;
    for (const isSide of [isEast, isWest]) {
      for (const span of [
        [gate - PAST_GATE_REACH, gate],
        [gate, gate + PAST_GATE_REACH],
      ] as const) {
        const [top = -Infinity] = measureCrest(
          corners,
          span,
          isSide,
          PAST_GATE_REACH,
        );
        expect(top).toBeGreaterThanOrEqual(LEAST_PAST_GATE);
      }
    }
  });

  it('have the main ridge climb on to the mountains, with no wall', () => {
    const crest: number[] = measureCrest(
      listCorners(slopes),
      CLIMB_SPAN,
      () => true,
      CLIMB_STRETCH,
    ).toReversed();
    crest.slice(1).forEach((height: number, index: number) => {
      expect(height - (crest[index] ?? height), String(index))
        .toBeLessThanOrEqual(STEEPEST_CLIMB);
    });
    expect(crest.at(-1)).toBeGreaterThanOrEqual(CLIMB_END);
  });

  it('close in the valley, but for the mouth of the mountain road', () => {
    const middle = new Vector3(BOUNDARY.x, 2, BOUNDARY.z);
    for (const degrees of listDirections()) {
      if (measureFromGate(degrees) >= CLOSED_BEYOND) {
        const toward = new Raycaster(middle, findDirection(degrees, 0));
        expect(toward.intersectObject(slopes), String(degrees)).not.toEqual(
          [],
        );
      }
    }
    const out = new Raycaster(middle, findDirection(GATE_HEADING, 0));
    expect(out.intersectObject(hills, true)).toEqual([]);
  });

  it('leave the mountain road open, out to the end of its bare earth', () => {
    const down = new Vector3(0, -1, 0);
    const [, end] = findRoadSpan();
    for (let z: number = BOUNDARY.z; z <= end; z += ROAD_STEP) {
      for (
        let x: number = -MOUNTAIN_ROAD_HALF_WIDTH;
        x <= MOUNTAIN_ROAD_HALF_WIDTH;
        x += ROAD_STEP
      ) {
        const above = new Vector3(BOUNDARY.x + x, 100, z);
        const [hit] = new Raycaster(above, down).intersectObject(hills, true);
        expect(hit?.point.y ?? -Infinity, `${String(x)}, ${String(z)}`)
          .toBeLessThanOrEqual(0);
      }
    }
  });

  it('rise from the road, or well back from the stream, past the gate', () => {
    const down = new Vector3(0, -1, 0);
    const [mouth] = findRoadSpan();
    expect(mouth).toBeCloseTo(PALISADE_GATE_POSE.z, 9);
    const beyond: number = PALISADE_GATE_POSE.z + PAST_GATE;
    const spurFoot: number = BOUNDARY.x - VALLEY_MOUTH_WEST_REACH;
    for (let z: number = mouth + 2 * FOOT_STEP; z <= beyond; z += ROAD_STEP) {
      // East of the road, the main ridge rises from beside it, no farther
      // out than the floor of the valley reaches at its mouth; west of it,
      // the spur rises as far out as that, with flat ground between it
      // and the stream.
      const feet: [number, number][] = [
        [1, BOUNDARY.x + VALLEY_MOUTH_EAST_REACH + FOOT_STEP],
        [-1, spurFoot - FOOT_STEP],
      ];
      for (const [side, x] of feet) {
        const [foot] = new Raycaster(
          new Vector3(x, 100, z),
          down,
        ).intersectObject(slopes);
        expect(foot?.point.y, `${String(side)}, ${String(z)}`)
          .toBeGreaterThan(0);
      }
      for (
        let x: number = findStreamWest(z) - STREAM_BANK_WIDTH;
        x >= spurFoot;
        x -= FOOT_STEP
      ) {
        const [flat] = new Raycaster(
          new Vector3(x, 100, z),
          down,
        ).intersectObject(slopes);
        expect(flat?.point.y ?? -Infinity, `${String(x)}, ${String(z)}`)
          .toBeLessThanOrEqual(0);
      }
    }
  });

  it('stay under the water of the lake beside the road', () => {
    const down = new Vector3(0, -1, 0);
    const [before, beyond] = SHORE_SPAN;
    let looked = 0;
    for (let x: number = -LAKE_REACH; x <= LAKE_REACH; x += ROAD_STEP) {
      for (
        let z: number = MOUNTAIN_LAKE_NEAR_SHORE + before;
        z <= MOUNTAIN_LAKE_NEAR_SHORE + beyond;
        z += ROAD_STEP
      ) {
        const ground: GroundVector = { x: BOUNDARY.x + x, z };
        if (!MOUNTAIN_LAKE.isInside(ground)) {
          continue;
        }
        looked++;
        const above = new Vector3(ground.x, 100, ground.z);
        const [hit] = new Raycaster(above, down).intersectObject(slopes);
        expect(hit?.point.y ?? -Infinity, `${String(x)}, ${String(z)}`)
          .toBeLessThanOrEqual(0);
      }
    }
    expect(looked).toBeGreaterThan(0);
  });

  it('leave flat the ground walked on beyond the gate', () => {
    const down = new Vector3(0, -1, 0);
    let looked = 0;
    for (
      let x: number = -BEYOND_GATE_REACH;
      x <= BEYOND_GATE_REACH;
      x += BEYOND_GATE_STEP
    ) {
      for (
        let z: number = PALISADE_GATE_POSE.z + BEYOND_GATE_STEP;
        z <= MOUNTAIN_LAKE_NEAR_SHORE;
        z += BEYOND_GATE_STEP
      ) {
        const ground: GroundVector = { x: BOUNDARY.x + x, z };
        if (!VILLAGE_TERRAIN.isClear(ground)) {
          continue;
        }
        looked++;
        const above = new Vector3(ground.x, 100, ground.z);
        const [hit] = new Raycaster(above, down).intersectObject(slopes);
        expect(hit?.point.y ?? -Infinity, `${String(x)}, ${String(z)}`)
          .toBeLessThanOrEqual(FLAT_GROUND);
      }
    }
    expect(looked).toBeGreaterThan(0);
  });

  it('rise just past the walkable ground beyond the gate, or the lake', () => {
    const down = new Vector3(0, -1, 0);
    const annex: readonly GroundVector[] = BOUNDARY.annex ?? [];
    expect(annex.length).toBeGreaterThan(2);
    const bare = new Terrain([], BOUNDARY);
    let area = 0;
    annex.forEach((start: GroundVector, index: number) => {
      const end: GroundVector = annex[(index + 1) % annex.length] ?? start;
      area += start.x * end.z - end.x * start.z;
    });
    const turn: number = area > 0 ? 1 : -1;
    annex.forEach((start: GroundVector, index: number) => {
      const end: GroundVector = annex[(index + 1) % annex.length] ?? start;
      const length: number = Math.hypot(end.x - start.x, end.z - start.z);
      const out: GroundVector = {
        x: ((end.z - start.z) / length) * turn,
        z: (-(end.x - start.x) / length) * turn,
      };
      for (let along = EDGE_STEP; along < length; along += EDGE_STEP) {
        const share: number = along / length;
        const past: GroundVector = {
          x: start.x + (end.x - start.x) * share + out.x * PAST_EDGE,
          z: start.z + (end.z - start.z) * share + out.z * PAST_EDGE,
        };
        // Still on the ground walked on, by the road or the gate, or,
        // west of the road, by the stream, which lies between it and the
        // hills.
        if (
          bare.isClear(past, -PLAYER_RADIUS) ||
          measureFromStream(past) < STREAM_SETBACK
        ) {
          continue;
        }
        const above = new Vector3(past.x, 100, past.z);
        const [hit] = new Raycaster(above, down).intersectObject(slopes);
        expect(
          (hit?.point.y ?? -Infinity) > 0 ||
            isUnderPalisade(past) ||
            MOUNTAIN_LAKE.isInside(past) ||
            MOUNTAIN_LAKE.measureShoreDistance(past) < WATER_SETBACK,
          `${String(past.x)}, ${String(past.z)}`,
        ).toBe(true);
      }
    });
  });

  it('rise right from the bank of the lake east of the road', () => {
    const down = new Vector3(0, -1, 0);
    const [from, to] = EAST_BANK_SPAN;
    for (let x: number = from; x <= to; x += BANK_STEP) {
      let z: number = PALISADE_GATE_POSE.z;
      while (!MOUNTAIN_LAKE.isInside({ x, z })) {
        z += 0.05;
      }
      while (MOUNTAIN_LAKE.measureShoreDistance({ x, z }) < BANK_WIDTH) {
        z -= 0.05;
      }
      const above = new Vector3(x, 100, z);
      const [hit] = new Raycaster(above, down).intersectObject(slopes);
      expect(hit?.point.y ?? -Infinity, `${String(x)}, ${String(z)}`)
        .toBeGreaterThan(0);
    }
  });

  it('leave the stream open, from its springs to its fan at the lake', () => {
    const down = new Vector3(0, -1, 0);
    for (const point of [...MAIN_STREAM, ...BROOK, ...MOUTH_FAN]) {
      const above = new Vector3(point.x, 100, point.z);
      const [hit] = new Raycaster(above, down).intersectObject(slopes);
      expect(
        hit?.point.y ?? -Infinity,
        `${String(point.x)}, ${String(point.z)}`,
      ).toBeLessThanOrEqual(0);
    }
  });

  it('keep low on the sky seen from the middle of the valley', () => {
    for (const degrees of listDirections()) {
      expect(measureSkyline([hills], degrees)).toBeLessThan(HIGHEST_SKYLINE);
    }
  });

  it('leave the skyline lowest toward the gate, with the mountains', () => {
    const mountains: Object3D | undefined = scene.getObjectByName('mountains');
    if (mountains === undefined) {
      throw new Error('The scene has no mountains.');
    }
    const skyline: number[] = listDirections().map((degrees: number) =>
      measureSkyline([hills, mountains], degrees),
    );
    const lowest: number = skyline.indexOf(Math.min(...skyline));
    expect(measureFromGate((lowest * 360) / DIRECTIONS)).toBeLessThan(
      OPEN_WITHIN,
    );
  });

  it('show the far mountains above them from the plaza and the floor', () => {
    const mountains: Object3D | undefined = scene.getObjectByName('mountains');
    if (mountains === undefined) {
      throw new Error('The scene has no mountains.');
    }
    for (const eye of MOUNTAIN_EYES) {
      for (
        let degrees: number = -MOUNTAINS_WITHIN;
        degrees <= MOUNTAINS_WITHIN;
        degrees += MOUNTAIN_STEP
      ) {
        const far: number = measureSkyline([mountains], degrees, eye);
        const where = `${JSON.stringify(eye)}, ${String(degrees)}`;
        expect(far - measureSkyline([slopes], degrees, eye), where)
          .toBeGreaterThan(LEAST_MOUNTAIN_SHOW);
        expect(far - measureSkyline([hills], degrees, eye), where)
          .toBeGreaterThan(LEAST_MOUNTAIN_SHOW_OVER_TREES);
      }
    }
  });

  it('have pine trees standing on their slopes', () => {
    const feet: Vector3[] = listTreeFeet(trees);
    expect(feet.length).toBeGreaterThanOrEqual(LEAST_TREES);
    const down = new Vector3(0, -1, 0);
    for (const foot of feet) {
      const above = new Vector3(foot.x, 100, foot.z);
      const [ground] = new Raycaster(above, down).intersectObject(slopes);
      expect(ground).toBeDefined();
      const sink: number = (ground?.point.y ?? 0) - foot.y;
      expect(sink).toBeGreaterThanOrEqual(0);
      expect(sink).toBeLessThan(DEEPEST_TREE);
      expect(ground?.point.y).toBeGreaterThan(0);
    }
  });
});

describe('TintedHills', () => {
  /**
   * Lists the colors of the slopes and the trees of fresh hills, and their
   * glow.
   *
   * @param {Color} sky - The color of the sky to tint them with.
   * @param {number} share - How far to tint them.
   * @returns {[Color[], Color[], Color[]]} The colors of the slopes and the
   *   trees as created and as tinted, and the light they give off by
   *   themselves.
   */
  function tint(sky: Color, share: number): [Color[], Color[], Color[]] {
    const hills: Hills = createHills(createMountains(MOUNTAIN_LAKE).group);
    hills.group.updateMatrixWorld(true);
    const materials: MeshStandardMaterial[] = splitHills(hills.group).map(
      (part: Mesh) => part.material as MeshStandardMaterial,
    );
    const own: Color[] = materials.map((material) => material.color.clone());
    new TintedHills(hills).tint(sky, share);
    return [
      own,
      materials.map((material) => material.color.clone()),
      materials.map((material) =>
        material.emissive.clone().multiplyScalar(material.emissiveIntensity),
      ),
    ];
  }

  it('leaves the hills in their own colors when untinted', () => {
    const [own, tinted, glow] = tint(new Color('#e2643c'), 0);
    expect(tinted).toEqual(own);
    for (const color of glow) {
      expect(color.equals(new Color(0, 0, 0))).toBe(true);
    }
  });

  it('gives them the color of the sky, darker than the mountains', () => {
    const sky = new Color('#0e1a3c');
    const [, tinted, glow] = tint(sky, 1);
    const mountains: Mountains = createMountains();
    new TintedMountains(mountains).tint(sky, 1);
    const [nearest] = mountains.group.children;
    expect(nearest).toBeInstanceOf(Mesh);
    const ridge = (nearest as Mesh).material as MeshStandardMaterial;
    for (const color of tinted) {
      expect(color.equals(new Color(0, 0, 0))).toBe(true);
    }
    for (const color of glow) {
      const shade: number = color.b / sky.b;
      expect(color.r).toBeCloseTo(sky.r * shade, 9);
      expect(color.g).toBeCloseTo(sky.g * shade, 9);
      expect(shade).toBeGreaterThan(0.2);
      expect(shade).toBeLessThan(ridge.emissive.b / sky.b);
    }
  });
});

describe('the hills of the village', () => {
  it('melt into the sky at night as the mountains do', () => {
    const village = createVillageScene();
    const [slopes, trees] = splitHills(findHills(village.scene));
    const glow = (part: Mesh): Color =>
      (part.material as MeshStandardMaterial).emissive.clone();
    village.showTimeOfDay(NOON);
    expect(glow(slopes).equals(new Color(0, 0, 0))).toBe(true);
    village.showTimeOfDay(0);
    for (const part of [slopes, trees]) {
      expect(glow(part).getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(0);
    }
  });
});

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/30
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/mountain-lake Laying the still mountain lake across
 *   the mountain road beyond the palisade gate, with a landing of the ferry
 *   crossing on either shore and a rowing boat tied up at the far one.
 */

import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Color, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { MOUNTAIN_LAKE_NEAR_SHORE } from '@clovervale/shared';
import type { GroundVector } from '@clovervale/shared';

import { traceCurve } from './curves.ts';
import type { CurvePoint } from './curves.ts';
import type { RidgeLake } from './mountains.ts';
import type { Range } from './ranges.ts';

/** A corner of a shape, across, up and along, in meters. */
type Corner = readonly [x: number, y: number, z: number];

/**
 * A cross section of the hull of a boat: where its rim is along the boat,
 * half its width there and how high it is, then the same for the edges of
 * its bottom, all from the middle of its bottom, in meters.
 */
type HullSection = readonly [
  rimAlong: number,
  rimHalf: number,
  rimHeight: number,
  bottomAlong: number,
  bottomHalf: number,
  bottomHeight: number,
];

/**
 * The near shore of the lake, the side of the village, from its round west
 * basin east to the tip of its long east arm: where across and along the
 * ground, in meters.  It bends in to a headland at the end of the hills on
 * either side of the road, the west one nearer, with a bay between each
 * and the road, and runs square across the end of the road, where the
 * players stop, and the near landing.
 */
const NEAR_SHORE: readonly CurvePoint[] = [
  [-60, 80],
  [-49, 77],
  [-40, 80],
  [-33, 86],
  [-28, 91],
  [-23, 90],
  [-17, 85.5],
  [-11, 86],
  [-6, 88.4],
  [-3.4, MOUNTAIN_LAKE_NEAR_SHORE],
  [-2, MOUNTAIN_LAKE_NEAR_SHORE + 0.15],
  [0, MOUNTAIN_LAKE_NEAR_SHORE + 0.2],
  [3.4, MOUNTAIN_LAKE_NEAR_SHORE],
  [6, 88],
  [8.5, 85.6],
  [11, 83.5],
  [17, 83],
  [23, 85],
  [29, 88],
  [35, 92],
  [41, 89],
  [47, 83],
  [56, 78],
  [66, 74],
  [78, 70],
  [90, 68],
  [102, 69],
  [112, 73],
];
/**
 * The far shore of the lake, the side of the pass, from the tip of its east
 * arm back west round its west basin: where across and along the ground,
 * in meters.  It runs out to a spur of the mountains on either side, the
 * east one far out along the arm, past a deep bay, the west one close to
 * the far landing, past a small bay.
 */
const FAR_SHORE: readonly CurvePoint[] = [
  [118, 81],
  [116, 92],
  [108, 100],
  [96, 104],
  [84, 107],
  [74, 110],
  [68, 113],
  [62, 119],
  [54, 126],
  [44, 132],
  [34, 131],
  [26, 127],
  [19, 122.5],
  [14, 120.4],
  [10, 119.5],
  [6, 121.4],
  [1, 123.2],
  [-5, 123.5],
  [-11, 126],
  [-17, 126],
  [-23, 123],
  [-29, 122],
  [-37, 125],
  [-47, 130],
  [-58, 129],
  [-67, 123],
  [-73, 113],
  [-74, 100],
  [-69, 88],
];
/**
 * The number of points the shore of the lake has from each point it runs
 * through to the next.
 */
const SHORE_SAMPLES = 8;

/**
 * Where the near landing of the ferry meets the shore: a little to one
 * side of the middle of the mountain road where it runs into the lake,
 * just beyond where the players stop.
 */
export const NEAR_LANDING: GroundVector = {
  x: -2,
  z: MOUNTAIN_LAKE_NEAR_SHORE,
};
/**
 * Where the far landing of the ferry meets the shore, where the mountain
 * road leaves the lake on toward the pass.
 */
export const FAR_LANDING: GroundVector = { x: 10, z: 119.5 };

/** How high the still water lies above the ground, in meters. */
const WATER_HEIGHT = 0.06;
/** The color of the water. */
const WATER_COLOR = '#4f93b0';
/** How rough the water is. */
const WATER_ROUGHNESS = 0.35;
/**
 * How bright the water is when it takes on the color of the sky, as a share
 * of the brightness of the sky: as dark as the slopes of the hills around
 * it, so that it darkens at night with them.
 */
const WATER_SKY_SHADE = 0.5;
/** How wide the bare bank along the shore is, in meters. */
const BANK_WIDTH = 1.2;
/**
 * How high the bank lies above the ground, in meters: above the bare earth
 * of the road, and below the water.
 */
const BANK_HEIGHT = 0.03;
/** The color of the bank. */
const BANK_COLOR = '#b5a582';
/**
 * How bright the bank is when it takes on the color of the sky, as a share
 * of the brightness of the sky: as dark as the water, so that it darkens at
 * night with it instead of glowing round it.
 */
const BANK_SKY_SHADE = 0.5;

/** The color of the wood of the landings and of the boat. */
const WOOD_COLOR = '#8a6644';
/** Half the width of a landing, in meters. */
const LANDING_HALF_WIDTH = 1.6;
/**
 * How far a landing reaches back onto the land from the shore, in meters:
 * at the near landing, past where the players stop at the end of the road,
 * a little short of the water, so that they can step onto it.
 */
const LANDING_BACK = 2.5;
/** How far a landing reaches out over the water from the shore, in meters. */
const LANDING_OUT = 4;
/** How high the top of the deck of a landing is, in meters. */
const DECK_HEIGHT = 0.2;
/** How thick the deck of a landing is, in meters. */
const DECK_THICKNESS = 0.12;
/** How wide and deep a post of a landing is, in meters. */
const POST_SIZE = 0.18;
/** How far below the ground a post of a landing reaches, in meters. */
const POST_DEPTH = 0.3;
/**
 * How far above the deck of a landing the posts at its end rise, for a
 * boat to be tied to, in meters.
 */
const POST_RISE = 0.45;

/**
 * The cross sections of the hull of the boat, six meters long and 2.2
 * meters wide, from its square stern to its bow, the bow last, where both
 * sides meet in its stem.
 */
const HULL: readonly HullSection[] = [
  [-3, 0.75, 0.62, -2.75, 0.45, 0.1],
  [-1.4, 1.1, 0.55, -1.4, 0.55, 0],
  [0.9, 1.08, 0.57, 0.9, 0.5, 0],
  [3, 0, 0.78, 2.3, 0, 0.18],
];
/** How deep the boat sits in the water, in meters. */
const BOAT_DRAFT = 0.2;
/**
 * How high the floor of the boat is above its bottom, in meters: above the
 * water around it, so that no water shows inside it.
 */
const BOAT_FLOOR = 0.28;
/** How high the benches across the boat are above its bottom, in meters. */
const BENCH_HEIGHT = 0.42;
/** The cross sections of the hull where the benches stand across it. */
const BENCH_SECTIONS: readonly number[] = [1, 2];
/** Half the width of a bench across the boat, along it, in meters. */
const BENCH_HALF_WIDTH = 0.15;
/** How long an oar is, in meters. */
const OAR_LENGTH = 3;
/** How thick the shaft of an oar is, in meters. */
const OAR_THICKNESS = 0.06;
/** How long the blade of an oar is, in meters. */
const BLADE_LENGTH = 0.7;
/** How wide the blade of an oar is, in meters. */
const BLADE_WIDTH = 0.2;
/** How thick the blade of an oar is, in meters. */
const BLADE_THICKNESS = 0.03;
/**
 * How far above the benches the oars lie, in meters: a hair, so that they
 * do not flicker into them.
 */
const OAR_LIFT = 0.01;
/**
 * Where the handles of the oars lie in the boat, from the middle of its
 * bottom, in meters: to either side of its middle, toward its bow, the
 * oars lying along it on its benches toward its stern.
 */
const OAR_HANDLES: readonly Corner[] = [
  [-0.35, BENCH_HEIGHT + OAR_LIFT + OAR_THICKNESS / 2, 1.4],
  [0.35, BENCH_HEIGHT + OAR_LIFT + OAR_THICKNESS / 2, 1.4],
];
/**
 * How far each oar is turned from lying straight along the boat, in
 * radians, so that the two splay a little toward the stern.
 */
const OAR_SPLAY = 0.05;
/**
 * How far out from the shore at the far landing the middle of the boat
 * lies, along the crossing, in meters.
 */
const BOAT_OFFSHORE = 2.5;
/**
 * How far the middle of the boat lies from the middle of the far landing,
 * toward +X, in meters: alongside it.
 */
const BOAT_ASIDE = 3.2;

/**
 * Lists the points of the shore of the lake, once round it.
 *
 * @returns {GroundVector[]} The points, in the world.
 */
function traceShore(): GroundVector[] {
  return traceCurve([...NEAR_SHORE, ...FAR_SHORE], true, SHORE_SAMPLES).map(
    ([x, z]: CurvePoint): GroundVector => ({ x, z }),
  );
}

/**
 * The shore of the lake, a smooth curve once round it through the points
 * of its near and far shores, in the world.
 */
const MOUNTAIN_LAKE_SHORE: readonly GroundVector[] = traceShore();

/**
 * The direction of the ferry crossing, from the near landing to the far
 * one, one meter long.
 */
const CROSSING: GroundVector = findHeading(NEAR_LANDING, FAR_LANDING);

/**
 * The turn around the Y axis from +Z toward +X of the ferry crossing, from
 * the near landing to the far one, in radians.
 */
const CROSSING_TURN: number = Math.atan2(CROSSING.x, CROSSING.z);

/**
 * Finds the direction from one point to another.
 *
 * @param {GroundVector} from - The first point.
 * @param {GroundVector} to - The second point.
 * @returns {GroundVector} The direction, one meter long.
 */
function findHeading(from: GroundVector, to: GroundVector): GroundVector {
  const length: number = Math.hypot(to.x - from.x, to.z - from.z);
  return { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
}

/**
 * Lists the edges of the shore of the lake, once round it.
 *
 * @returns {[GroundVector, GroundVector][]} The edges, each from one point
 *   of the shore to the next.
 */
function listShoreEdges(): [GroundVector, GroundVector][] {
  return MOUNTAIN_LAKE_SHORE.map(
    (from: GroundVector, index: number): [GroundVector, GroundVector] => [
      from,
      MOUNTAIN_LAKE_SHORE[(index + 1) % MOUNTAIN_LAKE_SHORE.length] ?? from,
    ],
  );
}

/** The edges of the shore of the lake, once round it. */
const SHORE_EDGES: readonly (readonly [GroundVector, GroundVector])[] =
  listShoreEdges();

/**
 * Tells whether a point on the ground lies in the lake.
 *
 * @param {GroundVector} point - The point.
 * @returns {boolean} Whether it lies in the lake.
 */
function isInLake(point: GroundVector): boolean {
  let isInside = false;
  for (const [from, to] of SHORE_EDGES) {
    if (
      from.z > point.z !== to.z > point.z &&
      point.x <
        from.x + ((to.x - from.x) * (point.z - from.z)) / (to.z - from.z)
    ) {
      isInside = !isInside;
    }
  }
  return isInside;
}

/**
 * Measures how far a point on the ground is from the shore of the lake.
 *
 * @param {GroundVector} point - The point.
 * @returns {number} The distance to the nearest point of the shore, in
 *   meters.
 */
function measureShoreDistance(point: GroundVector): number {
  let nearest = Infinity;
  for (const [from, to] of SHORE_EDGES) {
    const edge: GroundVector = { x: to.x - from.x, z: to.z - from.z };
    const length: number = edge.x ** 2 + edge.z ** 2;
    const share: number =
      length > 0
        ? Math.min(
            Math.max(
              ((point.x - from.x) * edge.x + (point.z - from.z) * edge.z) /
                length,
              0,
            ),
            1,
          )
        : 0;
    nearest = Math.min(
      nearest,
      Math.hypot(
        point.x - from.x - edge.x * share,
        point.z - from.z - edge.z * share,
      ),
    );
  }
  return nearest;
}

/**
 * Measures how far out from the middle of the valley the lake lies in a
 * direction.
 *
 * @param {number} turn - The direction, around the Y axis from +Z toward
 *   +X, in radians.
 * @returns {Range | null} The distances to its nearest and its farthest
 *   shore in that direction, in meters, or `null` where it lies nowhere in
 *   that direction.
 */
function measureLakeReach(turn: number): Range | null {
  const way: GroundVector = { x: Math.sin(turn), z: Math.cos(turn) };
  const reaches: number[] = [];
  for (const [from, to] of SHORE_EDGES) {
    const edge: GroundVector = { x: to.x - from.x, z: to.z - from.z };
    const cross: number = way.x * edge.z - way.z * edge.x;
    if (Math.abs(cross) < 1e-12) {
      continue;
    }
    const along: number = (from.x * edge.z - from.z * edge.x) / cross;
    const share: number = (from.x * way.z - from.z * way.x) / cross;
    if (along > 0 && share >= 0 && share <= 1) {
      reaches.push(along);
    }
  }
  return reaches.length > 0
    ? [Math.min(...reaches), Math.max(...reaches)]
    : null;
}

/**
 * The mountain lake beyond the palisade gate, as the hills and the nearest
 * ridge of mountains around it are shaped to it.
 */
export const MOUNTAIN_LAKE: RidgeLake = {
  isInside: isInLake,
  measureShoreDistance,
  measureReach: measureLakeReach,
};

/**
 * Widens an outline once round an area by a margin all the way round.
 *
 * @param {readonly GroundVector[]} outline - The outline.
 * @param {number} margin - How far out to widen it, in meters.
 * @returns {GroundVector[]} The widened outline.
 */
function widenOutline(
  outline: readonly GroundVector[],
  margin: number,
): GroundVector[] {
  const count: number = outline.length;
  let area = 0;
  outline.forEach((point: GroundVector, index: number) => {
    const next: GroundVector = outline[(index + 1) % count] ?? point;
    area += point.x * next.z - next.x * point.z;
  });
  const outward: number = area > 0 ? 1 : -1;
  return outline.map((point: GroundVector, index: number): GroundVector => {
    const before: GroundVector = outline[(index + count - 1) % count] ?? point;
    const after: GroundVector = outline[(index + 1) % count] ?? point;
    const [x, z] = [after.x - before.x, after.z - before.z];
    const length: number = Math.hypot(x, z);
    return {
      x: point.x + (outward * margin * z) / length,
      z: point.z - (outward * margin * x) / length,
    };
  });
}

/**
 * Creates a flat, level sheet in a shape.
 *
 * @param {readonly GroundVector[]} outline - The edge of the sheet, once
 *   round it, in the world.
 * @param {number} height - How high the sheet lies, in meters.
 * @param {string} color - The color of the sheet.
 * @returns {Mesh} The sheet, facing up.
 */
function createSheet(
  outline: readonly GroundVector[],
  height: number,
  color: string,
): Mesh {
  // The shape lies in the plane of X and Y, which turns onto the ground
  // with Y along -Z.
  const shape = new Shape(
    outline.map(({ x, z }: GroundVector) => new Vector2(x, -z)),
  );
  const geometry = new ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, height, 0);
  const sheet = new Mesh(
    geometry,
    new MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
  );
  sheet.receiveShadow = true;
  return sheet;
}

/**
 * Creates the still water of the lake.
 *
 * @returns {Mesh} The water.
 */
function createWater(): Mesh {
  const water: Mesh = createSheet(
    MOUNTAIN_LAKE_SHORE,
    WATER_HEIGHT,
    WATER_COLOR,
  );
  (water.material as MeshStandardMaterial).roughness = WATER_ROUGHNESS;
  return water;
}

/**
 * Creates the bare bank along the shore of the lake, all the way round it,
 * which reaches in under its water.
 *
 * @returns {Mesh} The bank.
 */
function createBank(): Mesh {
  return createSheet(
    widenOutline(MOUNTAIN_LAKE_SHORE, BANK_WIDTH),
    BANK_HEIGHT,
    BANK_COLOR,
  );
}

/**
 * Creates the material of the wood of the landings and of the boat.
 *
 * @returns {MeshStandardMaterial} The material, seen from either side.
 */
function createWood(): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: WOOD_COLOR,
    roughness: 1,
    flatShading: true,
    side: DoubleSide,
  });
}

/**
 * Creates a box standing between two heights.
 *
 * @param {number} width - Its width, across, in meters.
 * @param {Range} heights - The heights of its bottom and of its top, in
 *   meters.
 * @param {number} depth - Its depth, along, in meters.
 * @param {number} x - Where its middle is across, in meters.
 * @param {number} z - Where its middle is along, in meters.
 * @returns {BufferGeometry} The box.
 */
function createBox(
  width: number,
  [bottom, top]: Range,
  depth: number,
  x: number,
  z: number,
): BufferGeometry {
  const box = new BoxGeometry(width, top - bottom, depth);
  box.translate(x, (bottom + top) / 2, z);
  return box;
}

/**
 * Creates a landing of the ferry: a plank deck reaching from a little way
 * back on the land out over the water, with a post at either corner of its
 * end.
 *
 * @param {MeshStandardMaterial} wood - The material of its wood.
 * @returns {Mesh} The landing, where it meets the shore on the origin,
 *   reaching out along +Z.
 */
function createLanding(wood: MeshStandardMaterial): Mesh {
  const deck: BufferGeometry = createBox(
    2 * LANDING_HALF_WIDTH,
    [DECK_HEIGHT - DECK_THICKNESS, DECK_HEIGHT],
    LANDING_BACK + LANDING_OUT,
    0,
    (LANDING_OUT - LANDING_BACK) / 2,
  );
  const posts: BufferGeometry[] = [-1, 1].map((side: number) =>
    createBox(
      POST_SIZE,
      [-POST_DEPTH, DECK_HEIGHT + POST_RISE],
      POST_SIZE,
      side * (LANDING_HALF_WIDTH - POST_SIZE / 2),
      LANDING_OUT - POST_SIZE / 2,
    ),
  );
  const landing = new Mesh(mergeGeometries([deck, ...posts]), wood);
  landing.castShadow = true;
  landing.receiveShadow = true;
  return landing;
}

/**
 * Puts the two triangles of a quad into a list of positions.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {readonly [Corner, Corner, Corner, Corner]} corners - The four
 *   corners of the quad, in order around it.
 */
function addQuad(
  positions: number[],
  [a, b, c, d]: readonly [Corner, Corner, Corner, Corner],
): void {
  positions.push(...a, ...b, ...c, ...a, ...c, ...d);
}

/**
 * Finds where a cross section of the hull of the boat reaches at a height
 * above its bottom, between the edge of its bottom and its rim.
 *
 * @param {HullSection} section - The cross section.
 * @param {number} height - The height above the bottom, in meters.
 * @returns {[number, number]} Where it is along the boat, and half the
 *   width of the boat there, in meters.
 */
function findHullWidth(
  section: HullSection,
  height: number,
): [number, number] {
  const [rimAlong, rimHalf, rimHeight, bottomAlong, bottomHalf, bottomHeight] =
    section;
  const share: number = (height - bottomHeight) / (rimHeight - bottomHeight);
  return [
    bottomAlong + (rimAlong - bottomAlong) * share,
    bottomHalf + (rimHalf - bottomHalf) * share,
  ];
}

/**
 * Finds a corner of a cross section of the hull of the boat on one side.
 *
 * @param {HullSection} section - The cross section.
 * @param {number} side - The side: -1 for the left, or 1 for the right.
 * @param {'rim' | 'bottom' | number} level - Where: on the rim, on the
 *   edge of the bottom, or at a height above the bottom, in meters.
 * @returns {Corner} The corner.
 */
function findHullCorner(
  section: HullSection,
  side: number,
  level: 'rim' | 'bottom' | number,
): Corner {
  const [rimAlong, rimHalf, rimHeight, bottomAlong, bottomHalf, bottom] =
    section;
  if (level === 'rim') {
    return [side * rimHalf, rimHeight, rimAlong];
  }
  if (level === 'bottom') {
    return [side * bottomHalf, bottom, bottomAlong];
  }
  const [along, half] = findHullWidth(section, level);
  return [side * half, level, along];
}

/**
 * Creates the hull of the boat: a small, open rowing boat with low sides,
 * narrower at its square stern, tapering to a pointed bow, its rim rising
 * a little toward either end, with a floor above the water it sits in and
 * plank benches across it.
 *
 * @param {MeshStandardMaterial} wood - The material of its wood.
 * @returns {Mesh} The hull, the middle of its bottom on the origin, its
 *   bow toward +Z.
 */
function createHull(wood: MeshStandardMaterial): Mesh {
  const positions: number[] = [];
  HULL.forEach((section: HullSection, index: number) => {
    const next: HullSection | undefined = HULL[index + 1];
    if (next === undefined) {
      return;
    }
    // The sides, the bottom and the floor up to the next cross section.
    for (const side of [-1, 1]) {
      addQuad(positions, [
        findHullCorner(section, side, 'bottom'),
        findHullCorner(section, side, 'rim'),
        findHullCorner(next, side, 'rim'),
        findHullCorner(next, side, 'bottom'),
      ]);
    }
    for (const level of ['bottom', BOAT_FLOOR] as const) {
      addQuad(positions, [
        findHullCorner(section, -1, level),
        findHullCorner(section, 1, level),
        findHullCorner(next, 1, level),
        findHullCorner(next, -1, level),
      ]);
    }
  });
  const [stern] = HULL;
  if (stern !== undefined) {
    addQuad(positions, [
      findHullCorner(stern, -1, 'rim'),
      findHullCorner(stern, 1, 'rim'),
      findHullCorner(stern, 1, 'bottom'),
      findHullCorner(stern, -1, 'bottom'),
    ]);
  }
  for (const index of BENCH_SECTIONS) {
    const section: HullSection | undefined = HULL[index];
    if (section === undefined) {
      continue;
    }
    const [along, half] = findHullWidth(section, BENCH_HEIGHT);
    addQuad(positions, [
      [-half, BENCH_HEIGHT, along - BENCH_HALF_WIDTH],
      [half, BENCH_HEIGHT, along - BENCH_HALF_WIDTH],
      [half, BENCH_HEIGHT, along + BENCH_HALF_WIDTH],
      [-half, BENCH_HEIGHT, along + BENCH_HALF_WIDTH],
    ]);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.computeVertexNormals();
  const hull = new Mesh(shape, wood);
  // Its thin sides, seen from either side, would shadow themselves in fine
  // stripes, so it casts shadows but takes none.
  hull.castShadow = true;
  return hull;
}

/**
 * Creates the pair of oars lying in the boat, along it on its benches,
 * their blades toward its stern.
 *
 * @param {MeshStandardMaterial} wood - The material of their wood.
 * @returns {Mesh} The oars, as the hull has them.
 */
function createOars(wood: MeshStandardMaterial): Mesh {
  const shaft: number = OAR_LENGTH - BLADE_LENGTH;
  const oars: BufferGeometry[] = OAR_HANDLES.map(
    ([x, y, z]: Corner, index: number): BufferGeometry => {
      const oar: BufferGeometry = mergeGeometries([
        createBox(
          OAR_THICKNESS,
          [-OAR_THICKNESS / 2, OAR_THICKNESS / 2],
          shaft,
          0,
          -shaft / 2,
        ),
        createBox(
          BLADE_WIDTH,
          [-BLADE_THICKNESS / 2, BLADE_THICKNESS / 2],
          BLADE_LENGTH,
          0,
          -OAR_LENGTH + BLADE_LENGTH / 2,
        ),
      ]);
      const side: number = index === 0 ? -1 : 1;
      oar.applyMatrix4(
        new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromAxisAngle(
            new Vector3(0, 1, 0),
            -side * OAR_SPLAY,
          ),
          new Vector3(1, 1, 1),
        ),
      );
      return oar;
    },
  );
  const mesh = new Mesh(mergeGeometries(oars), wood);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Creates the boat: a small, open rowing boat with a pointed bow and a
 * narrower square stern, with a pair of oars lying in it.
 *
 * @param {MeshStandardMaterial} wood - The material of its wood.
 * @returns {Group} The boat, the middle of its bottom on the origin, its
 *   bow toward +Z, with its hull and its oars as its children.
 */
function createBoat(wood: MeshStandardMaterial): Group {
  const boat = new Group();
  boat.add(createHull(wood), createOars(wood));
  return boat;
}

/**
 * Creates the mountain lake that lies across the mountain road beyond the
 * palisade gate: still, low-poly water with a bare bank all round, a long
 * arm reaching east and a shorter, round basin west, its near shore
 * running square across the end of the road where the players stop, in
 * bays and round the headlands at the end of the hills on either side, and
 * its far shore running along the foot of the mountains and round a
 * lakeside meadow, where the road leaves it on toward the pass.  A plank
 * landing reaches out over the water from either shore, the near one at
 * the end of the road, the far one where the road leaves, the crossing
 * between them a little aslant, and a rowing boat with its oars lies tied
 * up alongside the far one, its bow toward the far shore, with nobody to
 * row it across.  It is the same every time.
 *
 * @returns {Group} The lake, named `mountain-lake`, with its water, its
 *   bank, its near and its far landing, and the boat as its children, in
 *   that order.
 */
export function createMountainLake(): Group {
  const wood: MeshStandardMaterial = createWood();
  const nearLanding: Mesh = createLanding(wood);
  nearLanding.position.set(NEAR_LANDING.x, 0, NEAR_LANDING.z);
  nearLanding.rotation.y = CROSSING_TURN;
  const farLanding: Mesh = createLanding(wood);
  farLanding.position.set(FAR_LANDING.x, 0, FAR_LANDING.z);
  farLanding.rotation.y = CROSSING_TURN + Math.PI;
  const boat: Group = createBoat(wood);
  boat.position.set(
    FAR_LANDING.x - CROSSING.x * BOAT_OFFSHORE + CROSSING.z * BOAT_ASIDE,
    WATER_HEIGHT - BOAT_DRAFT,
    FAR_LANDING.z - CROSSING.z * BOAT_OFFSHORE - CROSSING.x * BOAT_ASIDE,
  );
  boat.rotation.y = CROSSING_TURN;
  const lake = new Group();
  lake.name = 'mountain-lake';
  lake.add(createWater(), createBank(), nearLanding, farLanding, boat);
  return lake;
}

/**
 * Has the water and the bank of the lake take on the color of the sky
 * instead of their own, as far as told, as the hills around them do, so
 * that they darken at night with them instead of staying a bright blue and
 * a pale rim round it.  Its landings and the boat keep their own colors.
 *
 * @param {Object3D} lake - The lake, as {@link createMountainLake} creates
 *   it.
 * @param {Color} sky - The color of the sky.
 * @param {number} share - How far the water and the bank take on the color
 *   of the sky, from 0 for their own colors to 1 for the color of the sky
 *   alone.
 */
export function tintMountainLake(
  lake: Object3D,
  sky: Color,
  share: number,
): void {
  const [water, bank] = lake.children;
  const looks: [Object3D | undefined, string, number][] = [
    [water, WATER_COLOR, WATER_SKY_SHADE],
    [bank, BANK_COLOR, BANK_SKY_SHADE],
  ];
  for (const [part, color, skyShade] of looks) {
    if (!(part instanceof Mesh)) {
      continue;
    }
    const material = part.material as MeshStandardMaterial;
    material.color.set(color).multiplyScalar(1 - share);
    material.emissive.copy(sky).multiplyScalar(skyShade * share);
  }
}

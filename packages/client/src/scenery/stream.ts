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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/stream Laying the stream of the village on the
 *   flat ground: its water and its wet banks, the stones and the reeds
 *   along it and at its two springs, its pools, the fan of water at its
 *   mouth, and the road bridge over the brook, in low-poly, flat-shaded
 *   pieces.
 */

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  ShapeUtils,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import {
  BROOK,
  MAIN_STREAM,
  ROAD_BRIDGE,
  STREAM_SPRINGS,
  createBand,
} from '@clovervale/shared';
import type { BandPoint, GroundVector, Shape } from '@clovervale/shared';

import { widenOutline } from './mountain-lake.ts';
import { pickInRange } from './ranges.ts';
import type { Range } from './ranges.ts';
import { createRandom } from './seeded-random.ts';

/** A pool of the stream, where the water lies deeper. */
interface Pool {
  /** The middle of the pool along the X axis, in meters. */
  readonly x: number;
  /** The middle of the pool along the Z axis, in meters. */
  readonly z: number;
  /** Half the size of the pool across the valley, in meters. */
  readonly halfWidth: number;
  /** Half the size of the pool along the valley, in meters. */
  readonly halfLength: number;
}

/** How high the water of the stream lies above the ground, in meters. */
const WATER_HEIGHT = 0.05;
/** The color of the water. */
const WATER_COLOR = '#4f93b0';
/** How rough the water is. */
const WATER_ROUGHNESS = 0.35;
/** How high the deeper water of a pool lies above the ground, in meters. */
const POOL_HEIGHT = 0.054;
/** The color of the deeper water of a pool. */
const POOL_COLOR = '#3c7c99';
/** The number of corners of the outline of a pool. */
const POOL_CORNERS = 7;
/** How far the corners of a pool wander in or out, as a share of it. */
const POOL_WANDER = 0.15;
/**
 * The pools of the main course, at the widest of its broad bend and of its
 * tighter bend, each well inside the water there.
 */
const POOLS: readonly Pool[] = [
  { x: -11.2, z: 37, halfWidth: 1.2, halfLength: 1.8 },
  { x: -9, z: 56.8, halfWidth: 1, halfLength: 1.3 },
];
/**
 * The outline of the water where the main course of the stream fans out
 * into the mountain lake past the gorge, once round it: up the middle of
 * the course into the lake, back west along under the water of the lake,
 * and back along the shore up the west edge of the fan, which spreads
 * wider and wider toward the lake, from soon past the gate, over most of
 * the flat ground on the side of the stream away from the road, leaving a
 * strip of it open before the spur.
 */
export const MOUTH_FAN: readonly GroundVector[] = [
  { x: -6.2, z: 74 },
  { x: -6.2, z: 77 },
  { x: -6.2, z: 79 },
  { x: -6.3, z: 81 },
  { x: -6.4, z: 83 },
  { x: -6.5, z: 85 },
  { x: -6.6, z: 87 },
  { x: -6.8, z: 90 },
  { x: -9.5, z: 89.7 },
  { x: -14, z: 88.6 },
  { x: -19, z: 87.4 },
  { x: -17.6, z: 85.6 },
  { x: -15.6, z: 84 },
  { x: -13.6, z: 82 },
  { x: -11.6, z: 80 },
  { x: -9.8, z: 78 },
  { x: -8.7, z: 76 },
  { x: -8, z: 74 },
];
/**
 * How far the wet bank reaches beyond the water, in meters, where the
 * water is wide enough.
 */
export const BANK_WIDTH = 0.6;
/**
 * Half the width of the water, in meters, from which the wet bank reaches
 * its full width: narrower, toward a spring, it narrows with the water.
 */
const FULL_BANK_HALF_WIDTH = 0.5;
/**
 * How high the wet bank lies above the ground, in meters: above the bare
 * earth, and below the water.
 */
const BANK_HEIGHT = 0.035;
/** The color of the wet bank: damp, dark earth, with grass in it. */
const BANK_COLOR = '#7c8a4c';

/** How far apart the stones along the banks are tried, in meters. */
const STONE_STEP = 1.4;
/** How likely a stone is at each place it is tried. */
const STONE_CHANCE = 0.55;
/** How large a stone is, its radius, in meters. */
const STONE_SIZE: Range = [0.12, 0.3];
/** How flat a stone is: its height, as a share of its radius. */
const STONE_FLATNESS = 0.55;
/**
 * How far out from the edge of the water a stone along the banks lies, in
 * meters: from a little in the water to a little up the bank.
 */
const STONE_OUT: Range = [-0.15, 0.3];
/** The color of the stones. */
const STONE_COLOR = '#8f8b80';
/** How bright a stone is, as a share of the color of the stones. */
const STONE_SHADE: Range = [0.8, 1.15];
/**
 * Half the width of the water, at most, where the stream runs shallow over
 * stones, in meters.
 */
const RIFFLE_HALF_WIDTH = 0.85;
/** The number of stones at a spring, where the water seeps out. */
const SPRING_STONES = 3;
/** How far from a spring its stones lie, at most, in meters. */
const SPRING_STONE_REACH = 0.45;

/** How far apart the clumps of reeds along the banks are tried, in meters. */
const REED_STEP = 2.2;
/** How likely a clump of reeds is at each place it is tried. */
const REED_CHANCE = 0.4;
/** The number of reeds in a clump. */
const REEDS_PER_CLUMP = 5;
/** How far the reeds of a clump spread from its middle, in meters. */
const REED_SPREAD = 0.25;
/** How tall a reed is, in meters. */
const REED_HEIGHT: Range = [0.6, 1.1];
/** The radius of a reed at its foot, in meters. */
const REED_RADIUS = 0.035;
/** How far a reed leans from upright, at most, in radians. */
const REED_LEAN = 0.2;
/**
 * How far out from the edge of the water a clump of reeds stands, in
 * meters: right at the edge, its foot in the water or in the wet bank.
 */
const REED_OUT: Range = [-0.2, 0.2];
/** The color of the reeds. */
const REED_COLOR = '#5f8f3a';
/** How bright a reed is, as a share of the color of the reeds. */
const REED_SHADE: Range = [0.8, 1.15];
/**
 * How far from the middle of the mountain road a clump of reeds or a stone
 * along the banks keeps, at least, in meters, so that the road and its
 * bridge stay clear.
 */
const ROAD_CLEARANCE = 3;

/** How high the top of the deck of the road bridge lies, in meters. */
const DECK_TOP = 0.09;
/** How thick the deck of the road bridge is, in meters. */
const DECK_THICKNESS = 0.06;
/** The number of planks the deck of the road bridge is laid with. */
const DECK_PLANKS = 13;
/** The colors of the planks of the deck, one after the other. */
const PLANK_COLORS: readonly string[] = ['#9a7046', '#8a6440'];
/** The color of the logs along the sides of the road bridge. */
const CURB_COLOR = '#76532f';
/** How thick the logs along the sides of the road bridge are, in meters. */
const CURB_SIZE = 0.14;
/**
 * How far the logs along the sides of the road bridge reach on beyond the
 * water on either side, along the road, in meters.
 */
const CURB_OVERHANG = 0.35;

/** The seed of the stones and the reeds along the stream. */
const SEED = 0x57e4;

/**
 * Finds the way a line of the stream runs at each of its points, of unit
 * length: halfway between the ways it comes in and goes out.
 *
 * @param {readonly BandPoint[]} line - The points of the line.
 * @returns {GroundVector[]} The ways, one a point.
 */
function findRunning(line: readonly BandPoint[]): GroundVector[] {
  return line.map((point: BandPoint, index: number) => {
    const before: BandPoint = line[index - 1] ?? point;
    const after: BandPoint = line[index + 1] ?? point;
    const dx: number = after.x - before.x;
    const dz: number = after.z - before.z;
    const length: number = Math.hypot(dx, dz);
    return length > 0 ? { x: dx / length, z: dz / length } : { x: 0, z: 1 };
  });
}

/**
 * Creates a flat, level strip along a line of the stream.
 *
 * @param {readonly BandPoint[]} line - The points of its middle line.
 * @param {(halfWidth: number) => number} widen - How much wider than the
 *   water it reaches on either side, in meters, from half the width of the
 *   water.
 * @param {number} height - How high it lies, in meters.
 * @returns {BufferGeometry} The strip, facing up.
 */
function createStrip(
  line: readonly BandPoint[],
  widen: (halfWidth: number) => number,
  height: number,
): BufferGeometry {
  const running: GroundVector[] = findRunning(line);
  const positions: number[] = [];
  const indices: number[] = [];
  line.forEach((point: BandPoint, row: number) => {
    const way: GroundVector = running[row] ?? { x: 0, z: 1 };
    const reach: number = point.halfWidth + widen(point.halfWidth);
    positions.push(
      point.x - way.z * reach,
      height,
      point.z + way.x * reach,
      point.x + way.z * reach,
      height,
      point.z - way.x * reach,
    );
    if (row > 0) {
      const [lastLeft, lastRight, left, right] = [
        2 * row - 2,
        2 * row - 1,
        2 * row,
        2 * row + 1,
      ];
      indices.push(lastLeft, lastRight, left, left, lastRight, right);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return orientUp(geometry);
}

/**
 * Creates a flat, level patch of a few corners, a little irregular.
 *
 * @param {Pool} pool - Where the patch lies, and how large it is.
 * @param {number} height - How high it lies, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {BufferGeometry} The patch, facing up.
 */
function createPatch(
  pool: Pool,
  height: number,
  random: () => number,
): BufferGeometry {
  const positions: number[] = [pool.x, height, pool.z];
  const indices: number[] = [];
  for (let corner = 0; corner < POOL_CORNERS; corner++) {
    const angle: number = (2 * Math.PI * corner) / POOL_CORNERS;
    const wander: number = 1 + (random() * 2 - 1) * POOL_WANDER;
    positions.push(
      pool.x + Math.sin(angle) * pool.halfWidth * wander,
      height,
      pool.z + Math.cos(angle) * pool.halfLength * wander,
    );
    indices.push(0, 1 + corner, 1 + ((corner + 1) % POOL_CORNERS));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return orientUp(geometry);
}

/**
 * Creates a flat, level sheet in a shape.
 *
 * @param {readonly GroundVector[]} outline - The edge of the sheet, once
 *   round it, in the world.
 * @param {number} height - How high it lies, in meters.
 * @returns {BufferGeometry} The sheet, facing up.
 */
function createSheet(
  outline: readonly GroundVector[],
  height: number,
): BufferGeometry {
  const corners: Vector2[] = outline.map(
    ({ x, z }: GroundVector) => new Vector2(x, z),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      outline.flatMap(({ x, z }: GroundVector) => [x, height, z]),
      3,
    ),
  );
  geometry.setIndex(ShapeUtils.triangulateShape(corners, []).flat());
  return orientUp(geometry);
}

/**
 * Turns every triangle of a flat, level geometry to face up, and gives it
 * the normals of a flat face.
 *
 * @param {BufferGeometry} geometry - The geometry, indexed.
 * @returns {BufferGeometry} The geometry, without an index.
 */
function orientUp(geometry: BufferGeometry): BufferGeometry {
  const index: number[] = Array.from(geometry.getIndex()?.array ?? []);
  const position = geometry.getAttribute('position');
  for (let corner = 0; corner + 2 < index.length; corner += 3) {
    const [a = 0, b = 0, c = 0] = index.slice(corner, corner + 3);
    const turn: number =
      (position.getX(b) - position.getX(a)) *
        (position.getZ(c) - position.getZ(a)) -
      (position.getZ(b) - position.getZ(a)) *
        (position.getX(c) - position.getX(a));
    // The corners of a face that faces down turn this way; two of them
    // swapped, it faces up.
    if (turn > 0) {
      index[corner + 1] = c;
      index[corner + 2] = b;
    }
  }
  geometry.setIndex(index);
  const flat: BufferGeometry = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/**
 * Creates a flat-shaded material.
 *
 * @param {string} color - Its color.
 * @param {number} [roughness] - How rough it is, fully by default.
 * @returns {MeshStandardMaterial} The material.
 */
function createMaterial(color: string, roughness = 1): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, flatShading: true });
}

/**
 * Creates a flat mesh lying on the ground, which takes shadows.
 *
 * @param {readonly BufferGeometry[]} parts - Its pieces.
 * @param {MeshStandardMaterial} material - Its material.
 * @returns {Mesh} The mesh.
 */
function createFlat(
  parts: readonly BufferGeometry[],
  material: MeshStandardMaterial,
): Mesh {
  const mesh = new Mesh(mergeGeometries([...parts]), material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Tells whether a point lies in the fan of water at the mouth of the
 * stream.
 *
 * @param {GroundVector} point - The point.
 * @returns {boolean} Whether it does.
 */
function isInMouthFan(point: GroundVector): boolean {
  let isInside = false;
  MOUTH_FAN.forEach((from: GroundVector, index: number) => {
    const to: GroundVector = MOUTH_FAN[(index + 1) % MOUTH_FAN.length] ?? from;
    if (
      from.z > point.z !== to.z > point.z &&
      point.x <
        from.x + ((point.z - from.z) * (to.x - from.x)) / (to.z - from.z)
    ) {
      isInside = !isInside;
    }
  });
  return isInside;
}

/**
 * Lists the places along a line of the stream at some distance from each
 * other, on either bank, a little out of line, but for those in the fan
 * of water at its mouth.
 *
 * @param {readonly BandPoint[]} line - The points of its middle line.
 * @param {number} step - How far apart the places are tried, in meters.
 * @param {number} chance - How likely a place is where it is tried.
 * @param {Range} out - How far out from the edge of the water a place
 *   lies, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {BandPoint[]} The places, each with half the width of the water
 *   beside it.
 */
function listBankPlaces(
  line: readonly BandPoint[],
  step: number,
  chance: number,
  out: Range,
  random: () => number,
): BandPoint[] {
  const running: GroundVector[] = findRunning(line);
  const places: BandPoint[] = [];
  let walked = 0;
  line.forEach((point: BandPoint, index: number) => {
    const before: BandPoint = line[index - 1] ?? point;
    walked += Math.hypot(point.x - before.x, point.z - before.z);
    if (walked < step) {
      return;
    }
    walked -= step;
    const way: GroundVector = running[index] ?? { x: 0, z: 1 };
    for (const side of [-1, 1]) {
      if (random() >= chance) {
        continue;
      }
      const reach: number =
        side * (point.halfWidth + pickInRange(out, random()));
      const along: number = (random() - 0.5) * step;
      const place: BandPoint = {
        x: point.x - way.z * reach + way.x * along,
        z: point.z + way.x * reach + way.z * along,
        halfWidth: point.halfWidth,
      };
      if (
        Math.abs(place.x - ROAD_BRIDGE.x) >= ROAD_CLEARANCE &&
        !isInMouthFan(place)
      ) {
        places.push(place);
      }
    }
  });
  return places;
}

/**
 * Places a stone lying on the ground, turned its own way.
 *
 * @param {GroundVector} at - Where it lies.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {Matrix4} Where it lies, how it is turned, and how large it is.
 */
function placeStone(at: GroundVector, random: () => number): Matrix4 {
  const size: number = pickInRange(STONE_SIZE, random());
  return new Matrix4().compose(
    new Vector3(at.x, 0, at.z),
    new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      random() * 2 * Math.PI,
    ),
    new Vector3(size, size * STONE_FLATNESS, size * (0.8 + random() * 0.4)),
  );
}

/**
 * Lists where the stones of the stream lie: along its banks, a few in the
 * water where it runs shallow, and a few at the tip of each spring, where
 * the water seeps out.
 *
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {Matrix4[]} Where each lies.
 */
function listStones(random: () => number): Matrix4[] {
  const stones: Matrix4[] = [];
  for (const line of [MAIN_STREAM, BROOK]) {
    const places: BandPoint[] = listBankPlaces(
      line,
      STONE_STEP,
      STONE_CHANCE,
      STONE_OUT,
      random,
    );
    for (const place of places) {
      stones.push(placeStone(place, random));
    }
    // Over the shallows, stones show through the water near either edge.
    for (const place of listBankPlaces(
      line,
      STONE_STEP,
      STONE_CHANCE,
      [-0.45, -0.2],
      random,
    )) {
      if (place.halfWidth <= RIFFLE_HALF_WIDTH) {
        stones.push(placeStone(place, random));
      }
    }
  }
  for (const spring of STREAM_SPRINGS) {
    for (let index = 0; index < SPRING_STONES; index++) {
      const angle: number = random() * 2 * Math.PI;
      const reach: number = random() * SPRING_STONE_REACH;
      stones.push(
        placeStone(
          {
            x: spring.x + Math.sin(angle) * reach,
            z: spring.z + Math.cos(angle) * reach,
          },
          random,
        ),
      );
    }
  }
  return stones;
}

/**
 * Lists where the reeds along the banks of the stream stand, in clumps,
 * with a clump at the tip of each spring, where the water seeps out.
 *
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {Matrix4[]} Where each reed stands, how it leans, and how tall
 *   it is.
 */
function listReeds(random: () => number): Matrix4[] {
  const reeds: Matrix4[] = [];
  const clumps: BandPoint[] = [
    ...STREAM_SPRINGS,
    ...[MAIN_STREAM, BROOK].flatMap((line: readonly BandPoint[]) =>
      listBankPlaces(line, REED_STEP, REED_CHANCE, REED_OUT, random),
    ),
  ];
  for (const clump of clumps) {
    for (let reed = 0; reed < REEDS_PER_CLUMP; reed++) {
      const height: number = pickInRange(REED_HEIGHT, random());
      const lean: Quaternion = new Quaternion().setFromAxisAngle(
        new Vector3(random() - 0.5, 0, random() - 0.5).normalize(),
        random() * REED_LEAN,
      );
      reeds.push(
        new Matrix4().compose(
          new Vector3(
            clump.x + (random() * 2 - 1) * REED_SPREAD,
            0,
            clump.z + (random() * 2 - 1) * REED_SPREAD,
          ),
          lean,
          new Vector3(1, height, 1),
        ),
      );
    }
  }
  return reeds;
}

/**
 * Creates pieces standing on the ground, each its own place and shade.
 *
 * @param {BufferGeometry} shape - The shape of each.
 * @param {string} color - Their color.
 * @param {Range} shade - How bright each is, as a share of their color.
 * @param {readonly Matrix4[]} places - Where each stands.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {InstancedMesh} The pieces.
 */
function createScattered(
  shape: BufferGeometry,
  color: string,
  shade: Range,
  places: readonly Matrix4[],
  random: () => number,
): InstancedMesh {
  const pieces = new InstancedMesh(
    shape,
    createMaterial(color),
    places.length,
  );
  places.forEach((place: Matrix4, index: number) => {
    pieces.setMatrixAt(index, place);
    pieces.setColorAt(
      index,
      new Color().setScalar(pickInRange(shade, random())),
    );
  });
  pieces.castShadow = true;
  pieces.receiveShadow = true;
  pieces.computeBoundingSphere();
  return pieces;
}

/**
 * Creates the shape of a reed: a thin, three-sided spike, its foot on the
 * origin, one meter tall.
 *
 * @returns {BufferGeometry} The shape.
 */
function createReedShape(): BufferGeometry {
  const reed = new ConeGeometry(REED_RADIUS, 1, 3);
  reed.translate(0, 0.5, 0);
  return reed;
}

/**
 * Creates the shape of a stone: a low-poly lump, its middle on the origin,
 * one meter in radius.
 *
 * @returns {BufferGeometry} The shape.
 */
function createStoneShape(): BufferGeometry {
  return new DodecahedronGeometry(1, 0);
}

/**
 * Creates the road bridge over the brook: a deck of planks laid across the
 * road, flush with the ground, and a log along either side of it over the
 * water.
 *
 * @returns {Group} The bridge, in the world.
 */
function createRoadBridge(): Group {
  const bridge = new Group();
  const { x, z, halfWidth, halfLength } = ROAD_BRIDGE;
  const plank: number = (2 * halfLength) / DECK_PLANKS;
  PLANK_COLORS.forEach((color: string, shade: number) => {
    const planks: BufferGeometry[] = [];
    for (let index = shade; index < DECK_PLANKS; index += 2) {
      const box = new BoxGeometry(2 * halfWidth, DECK_THICKNESS, plank - 0.02);
      box.translate(
        x,
        DECK_TOP - DECK_THICKNESS / 2,
        z - halfLength + plank * (index + 0.5),
      );
      planks.push(box);
    }
    const deck = new Mesh(mergeGeometries(planks), createMaterial(color));
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);
  });
  const water: number =
    Math.max(
      ...BROOK.filter(
        (point: BandPoint) => Math.abs(point.x - x) <= halfWidth,
      ).map((point: BandPoint) => point.halfWidth + Math.abs(point.z - z)),
    ) + CURB_OVERHANG;
  const curbs: BufferGeometry[] = [-1, 1].map((side: number) => {
    const curb = new BoxGeometry(CURB_SIZE, CURB_SIZE, 2 * water);
    curb.translate(
      x + side * (halfWidth - CURB_SIZE / 2),
      DECK_TOP + CURB_SIZE / 2,
      z,
    );
    return curb;
  });
  const curb = new Mesh(mergeGeometries(curbs), createMaterial(CURB_COLOR));
  curb.castShadow = true;
  curb.receiveShadow = true;
  bridge.add(curb);
  return bridge;
}

/**
 * Measures how far the wet bank reaches beyond the water of the stream:
 * its full width where the water is wide enough, and narrowing with the
 * water toward a spring, to nothing at its tip.
 *
 * @param {number} halfWidth - Half the width of the water, in meters.
 * @returns {number} How far the bank reaches beyond it, in meters.
 */
function measureBank(halfWidth: number): number {
  return BANK_WIDTH * Math.min(halfWidth / FULL_BANK_HALF_WIDTH, 1);
}

/**
 * Lists the ground the wet banks of the stream take up, its water and all,
 * for what keeps off them.
 *
 * @returns {Shape[]} The banks, as bands along the stream.
 */
export function listStreamBanks(): Shape[] {
  return [MAIN_STREAM, BROOK].map((line: readonly BandPoint[]) =>
    createBand(
      line.map(
        (point: BandPoint): BandPoint => ({
          ...point,
          halfWidth: point.halfWidth + measureBank(point.halfWidth),
        }),
      ),
    ),
  );
}

/**
 * Creates the stream of the village, lying flat on the ground: its water,
 * which seeps out of the ground at either spring and widens downstream,
 * with its wet banks, a little wider, narrowing with it toward the springs,
 * its pools of deeper water, the fan of water where it runs out into the
 * mountain lake, the stones along its banks, in its shallows and at its
 * springs, clumps of reeds along its banks and at its springs, and the road
 * bridge over the brook.  It is the same every time.
 *
 * @returns {Group} The stream, named `stream`, in the world.
 */
export function createStream(): Group {
  const random: () => number = createRandom(SEED);
  const lines: readonly (readonly BandPoint[])[] = [MAIN_STREAM, BROOK];
  const banks: Mesh = createFlat(
    [
      ...lines.map((line: readonly BandPoint[]) =>
        createStrip(line, measureBank, BANK_HEIGHT),
      ),
      createSheet(widenOutline(MOUTH_FAN, BANK_WIDTH), BANK_HEIGHT),
    ],
    createMaterial(BANK_COLOR),
  );
  const water: Mesh = createFlat(
    [
      ...lines.map((line: readonly BandPoint[]) =>
        createStrip(line, () => 0, WATER_HEIGHT),
      ),
      createSheet(MOUTH_FAN, WATER_HEIGHT),
    ],
    createMaterial(WATER_COLOR, WATER_ROUGHNESS),
  );
  const pools: Mesh = createFlat(
    POOLS.map((pool: Pool) => createPatch(pool, POOL_HEIGHT, random)),
    createMaterial(POOL_COLOR, WATER_ROUGHNESS),
  );
  const stones: InstancedMesh = createScattered(
    createStoneShape(),
    STONE_COLOR,
    STONE_SHADE,
    listStones(random),
    random,
  );
  const reeds: InstancedMesh = createScattered(
    createReedShape(),
    REED_COLOR,
    REED_SHADE,
    listReeds(random),
    random,
  );
  const stream = new Group();
  stream.name = 'stream';
  stream.add(banks, water, pools, stones, reeds, createRoadBridge());
  return stream;
}

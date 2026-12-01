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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/mountains Raising the mountains around the valley.
 */

import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import type { Color, Object3D } from 'three';

import type { GroundVector } from '@clovervale/shared';

/** The least and the most of something. */
export type Range = readonly [least: number, most: number];

/** A point a smooth curve runs through, as two numbers. */
export type CurvePoint = readonly [first: number, second: number];

/**
 * A point the foot of a ridge runs through: its direction around the
 * middle of the valley, as the turn around the Y axis from +Z toward +X, in
 * degrees, and its distance out from the middle, in meters.
 */
export type FootPoint = readonly [degrees: number, distance: number];

/**
 * A wave that a length wanders by over the ground: how far, how fast it
 * runs along X and along Z, in radians a meter, and where it starts, in
 * radians.
 */
export type GroundWave = readonly [
  size: number,
  alongX: number,
  alongZ: number,
  phase: number,
];

/**
 * A lake that lies in front of a ridge, which the foot of the ridge comes
 * down to and its lower slope sinks under.
 */
export interface RidgeLake {
  /**
   * Tells whether a point on the ground lies in the lake.
   *
   * @param {GroundVector} point - The point.
   * @returns {boolean} Whether it lies in the lake.
   */
  readonly isInside: (point: GroundVector) => boolean;
  /**
   * Measures how far a point on the ground is from the shore of the lake.
   *
   * @param {GroundVector} point - The point.
   * @returns {number} The distance to the nearest point of the shore, in
   *   meters.
   */
  readonly measureShoreDistance: (point: GroundVector) => number;
  /**
   * Measures how far out from the middle of the valley the lake lies in a
   * direction.
   *
   * @param {number} turn - The direction, around the Y axis from +Z toward
   *   +X, in radians.
   * @returns {Range | null} The distances to its nearest and its farthest
   *   shore in that direction, in meters, or `null` where it lies nowhere
   *   in that direction.
   */
  readonly measureReach: (turn: number) => Range | null;
}

/** A ridge of mountains that rings the valley. */
interface Ridge {
  /** The color of its slopes. */
  readonly color: string;
  /**
   * How far its foot is from the middle of the valley, where its steep
   * slopes start, in meters.
   */
  readonly foot: number;
  /**
   * Its gentle lower slope, which reaches in from its foot toward the
   * valley, or `null` if it rises straight from the ground at its foot.
   */
  readonly apron: Apron | null;
  /** How far its crest is from the middle of the valley, in meters. */
  readonly crest: number;
  /** How high its saddles rise, in meters. */
  readonly saddle: Range;
  /** How high its peaks rise, in meters. */
  readonly peak: Range;
  /** The number of its peaks. */
  readonly peakCount: number;
  /** How many points its foot, shoulder and crest each have around it. */
  readonly columns: number;
  /** The seed of its shape. */
  readonly seed: number;
  /**
   * How bright it is when it takes on the color of the sky, as a share
   * of the brightness of the sky.
   */
  readonly skyShade: number;
  /**
   * How far it sinks in the pass out of the valley beyond the village
   * gate, as a share of its height.
   */
  readonly passDepth: number;
  /**
   * The points its foot runs through toward the village gate, where it
   * stands nearer the middle of the valley or farther from it than
   * elsewhere, in rising directions, or `null` if its foot keeps to its
   * distance all round.
   */
  readonly footLine: readonly FootPoint[] | null;
  /**
   * Whether its foot comes down to the far shore of a lake that lies in
   * front of it, its lower slope sinking under the water.
   */
  readonly meetsLake: boolean;
}

/**
 * A row of the gentle lower slope of a ridge: how far it is from the
 * middle of the valley, and how high, both in meters.
 */
type ApronRow = readonly [distance: number, height: number];

/** The gentle lower slope of a ridge, which reaches in from its foot. */
interface Apron {
  /**
   * Its rows, from where it sinks into the ground under the back of the
   * hills out toward the foot of the ridge.
   */
  readonly rows: readonly ApronRow[];
  /** How high it rises at the foot of the ridge, in meters. */
  readonly rise: Range;
}

/**
 * A point on a ridge or on a ring of hills: its direction around the
 * middle, as the turn around the Y axis from +Z toward +X, in radians,
 * and its distance out from the middle and its height, in meters.
 */
export type RidgePoint = readonly [
  turn: number,
  distance: number,
  height: number,
];

/** A peak: where around it stands, how high, and how wide it spreads. */
type Peak = readonly [turn: number, height: number, spread: number];

/**
 * The way out of the valley through the village gate, as the turn around
 * the Y axis from +Z toward +X, in radians.
 */
export const GATE_TURN = 0;

/**
 * How far to either side of the way out through the village gate the low
 * land is gone, the lower slope of the nearest ridge, which leaves the
 * mountain road and the hills that line it the ground in front of the
 * pass, in radians.
 */
export const LOWLAND_OPENING = 0.26;
/** How far beyond that the low land rises again to its full height. */
export const LOWLAND_OPENING_SPREAD = 0.34;

/**
 * The points the foot of the nearest ridge runs through toward the village
 * gate, where it comes in to the lake beyond the palisade gate, from its
 * west end round to its east end: in to the far shore at the west spur,
 * out again behind the lakeside meadow, and parting for a gorge to the
 * pass, about 22 meters wide 160 meters out, flaring to about 45 meters
 * 140 meters out, then in along the far shore of the east arm of the lake.
 */
const NEAREST_FOOT_LINE: readonly FootPoint[] = [
  [-80, 172],
  [-65, 165],
  [-52, 150],
  [-44, 141],
  [-36, 140],
  [-28, 146],
  [-20, 144],
  [-14, 136],
  [-10, 128],
  [-7, 136],
  [-4.5, 152],
  [-2, 166],
  [0, 172],
  [2, 166],
  [4.5, 158],
  [7, 148],
  [10, 140],
  [15, 143],
  [20, 146],
  [26, 140],
  [31, 133],
  [37, 140],
  [43, 146],
  [50, 150],
  [57, 156],
  [64, 162],
  [72, 168],
  [80, 172],
];

/**
 * The ridges, nearest first: each farther one paler and more blue-gray,
 * and higher, so that it shows above the nearer ones, and closer to the
 * sky in brightness when it takes on the color of the sky.  Each sinks
 * into the pass beyond the village gate, the nearer ones deeper, so that
 * the farther ones show above them there.  The nearest one reaches in
 * with a gentle lower slope from under the back of the hills, low enough
 * that the camera stays above it, and gone toward the gate, where the
 * mountain road runs between the hills toward the pass.  Its foot comes
 * nearer toward the gate, down to the far shore of the lake beyond the
 * palisade gate, but for a gorge to the pass.
 */
const RIDGES: readonly Ridge[] = [
  {
    color: '#6f9476',
    foot: 170,
    apron: {
      rows: [
        [50, -2],
        [70, 0],
        [136, 2],
      ],
      rise: [5, 9],
    },
    crest: 245,
    saddle: [26, 40],
    peak: [55, 90],
    peakCount: 9,
    columns: 90,
    seed: 0x5eed01,
    skyShade: 0.62,
    passDepth: 0.6,
    footLine: NEAREST_FOOT_LINE,
    meetsLake: true,
  },
  {
    color: '#87a2ae',
    foot: 255,
    apron: null,
    crest: 330,
    saddle: [45, 70],
    peak: [85, 130],
    peakCount: 11,
    columns: 108,
    seed: 0x5eed02,
    skyShade: 0.74,
    passDepth: 0.5,
    footLine: null,
    meetsLake: false,
  },
  {
    color: '#a8bdcb',
    foot: 340,
    apron: null,
    crest: 415,
    saddle: [70, 100],
    peak: [115, 160],
    peakCount: 13,
    columns: 126,
    seed: 0x5eed03,
    skyShade: 0.86,
    passDepth: 0.4,
    footLine: null,
    meetsLake: false,
  },
];

/** How deep the foot of a ridge sinks into the ground, in meters. */
const FOOT_DEPTH = 2;
/** How far the foot and the crest wander in and out, in meters. */
const WANDER = 4;
/** How far a column wanders around, as a share of the room between two. */
const COLUMN_WANDER = 0.3;
/** How much the height of the crest varies at random, as a share of it. */
const ROUGHNESS = 0.08;
/** How wide a peak spreads to either side, at least and at most, in radians. */
const PEAK_SPREAD: Range = [0.1, 0.24];
/**
 * How far to either side of the way out through the village gate the pass
 * reaches, in radians.
 */
const PASS_SPREAD = 0.5;
/**
 * The number of points a smooth curve through the points the foot of a
 * ridge runs through has from each of them to the next.
 */
const FOOT_LINE_SAMPLES = 10;
/**
 * How far beyond its foot the shoulder of a ridge comes along with its
 * foot where the foot stands nearer or farther than elsewhere, less the
 * farther out, in meters: short of its crest, which stays.
 */
const SHOULDER_PULL_SPREAD = 80;
/**
 * How far behind the far shore of a lake in front of a ridge its foot
 * stands, at least, in meters.
 */
const LAKE_FOOT_GAP = 2;
/**
 * The number of rows the lower slope of a ridge has from each of its rows
 * to the next, and from its last row out to its foot, so that it can sink
 * smoothly under a lake in front of it.
 */
const APRON_SPLITS = 6;
/**
 * How far in front of the foot of a ridge its lower slope ends, at least,
 * in meters.
 */
const APRON_FOOT_GAP = 2;
/**
 * How far from the shore of a lake in front of a ridge its lower slope
 * sinks smoothly under the water, about, in meters.
 */
const APRON_SHORE_FALL = 12;
/** How that distance wanders along the shore. */
const APRON_SHORE_WAVES: readonly GroundWave[] = [
  [5, 0.11, 0.07, 0],
  [3, 0.29, 0, -1],
];

/**
 * Creates a source of numbers that seem random, the same every time for the
 * same seed.
 *
 * @param {number} seed - The seed.
 * @returns {() => number} A function that gives the next number, from 0 up
 *   to 1.
 */
export function createRandom(seed: number): () => number {
  let state: number = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed: number = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks a number in a range.
 *
 * @param {Range} range - The range.
 * @param {number} share - How far into the range, from 0 to 1.
 * @returns {number} The number.
 */
export function pickInRange([least, most]: Range, share: number): number {
  return least + (most - least) * share;
}

/**
 * Measures how far apart two directions around the valley are.
 *
 * @param {number} a - One direction, in radians.
 * @param {number} b - The other direction, in radians.
 * @returns {number} The smaller angle between them, in radians.
 */
export function measureTurn(a: number, b: number): number {
  const difference: number = Math.abs(a - b) % (2 * Math.PI);
  return Math.min(difference, 2 * Math.PI - difference);
}

/**
 * Measures how open a direction around the valley is toward the way out
 * through the village gate.
 *
 * @param {number} turn - The direction, around the Y axis from +Z toward
 *   +X, in radians.
 * @param {number} open - How far to either side of the way out it is
 *   wide open, in radians.
 * @param {number} spread - How far beyond that it closes smoothly, in
 *   radians.
 * @returns {number} 1 where it is wide open, falling smoothly to 0 where
 *   it is not open at all.
 */
export function measureGateOpening(
  turn: number,
  open: number,
  spread: number,
): number {
  const away: number = measureTurn(turn, GATE_TURN);
  return 1 - MathUtils.smoothstep(away, open, open + spread);
}

/**
 * Measures how open a direction around the valley is toward the way out
 * through the village gate, where the low land is gone.
 *
 * @param {number} turn - The direction, around the Y axis from +Z toward
 *   +X, in radians.
 * @returns {number} 1 where the low land is gone, falling smoothly to 0
 *   where it rises to its full height.
 */
export function measureLowlandOpening(turn: number): number {
  return measureGateOpening(turn, LOWLAND_OPENING, LOWLAND_OPENING_SPREAD);
}

/**
 * Finds a number on a Catmull-Rom curve between two of the points it runs
 * through, from the numbers of the points on either side of them.
 *
 * @param {readonly number[]} numbers - The numbers of the point before,
 *   the two points, and the point after.
 * @param {number} share - How far from the first of the two points to the
 *   second, from 0 to 1.
 * @returns {number} The number on the curve.
 */
function blendCurve(numbers: readonly number[], share: number): number {
  const [a = 0, b = 0, c = 0, d = 0] = numbers;
  return (
    0.5 *
    (2 * b +
      (c - a) * share +
      (2 * a - 5 * b + 4 * c - d) * share ** 2 +
      (3 * b - a - 3 * c + d) * share ** 3)
  );
}

/**
 * Traces a smooth Catmull-Rom curve through points.
 *
 * @param {readonly CurvePoint[]} points - The points it runs through.
 * @param {boolean} isClosed - Whether it runs on from the last point back
 *   to the first.
 * @param {number} samples - The number of points it has from each point
 *   it runs through to the next.
 * @returns {CurvePoint[]} The points of the curve, from the first point it
 *   runs through, on to the last for a curve left open.
 */
export function traceCurve(
  points: readonly CurvePoint[],
  isClosed: boolean,
  samples: number,
): CurvePoint[] {
  const count: number = points.length;
  const pick = (index: number): CurvePoint =>
    (isClosed
      ? points[(index + count) % count]
      : points[Math.min(Math.max(index, 0), count - 1)]) ?? [0, 0];
  const spans: number = isClosed ? count : count - 1;
  const curve: CurvePoint[] = [];
  for (let span = 0; span < spans; span++) {
    const near: CurvePoint[] = [-1, 0, 1, 2].map((offset: number) =>
      pick(span + offset),
    );
    for (let sample = 0; sample < samples; sample++) {
      const share: number = sample / samples;
      curve.push([
        blendCurve(near.map(([first]: CurvePoint) => first), share),
        blendCurve(near.map(([, second]: CurvePoint) => second), share),
      ]);
    }
  }
  const last: CurvePoint | undefined = points.at(-1);
  if (!isClosed && last !== undefined) {
    curve.push(last);
  }
  return curve;
}

/**
 * Measures a length that wanders by waves over the ground.
 *
 * @param {number} length - The length without the waves, in meters.
 * @param {readonly GroundWave[]} waves - The waves.
 * @param {GroundVector} point - Where on the ground.
 * @returns {number} The length there, in meters.
 */
export function measureWavyLength(
  length: number,
  waves: readonly GroundWave[],
  point: GroundVector,
): number {
  return waves.reduce(
    (total: number, [size, alongX, alongZ, phase]: GroundWave) =>
      total + size * Math.sin(alongX * point.x + alongZ * point.z + phase),
    length,
  );
}

/**
 * Measures how far out from the middle of the valley the foot of a ridge
 * stands in a direction, before it wanders.
 *
 * @param {Ridge} ridge - The ridge.
 * @param {CurvePoint[] | null} line - The smooth curve its foot
 *   runs along toward the village gate, as {@link FootPoint}s, or `null` if
 *   it keeps to its distance all round.
 * @param {number} turn - The direction, around the Y axis from +Z toward
 *   +X, in radians.
 * @returns {number} The distance, in meters.
 */
function measureFoot(
  ridge: Ridge,
  line: readonly CurvePoint[] | null,
  turn: number,
): number {
  const degrees: number = MathUtils.radToDeg(
    Math.atan2(Math.sin(turn), Math.cos(turn)),
  );
  const [first] = line ?? [];
  const last: CurvePoint | undefined = line?.at(-1);
  if (
    line === null ||
    first === undefined ||
    last === undefined ||
    degrees <= first[0] ||
    degrees >= last[0]
  ) {
    return ridge.foot;
  }
  const after: number = line.findIndex(
    ([direction]: CurvePoint) => direction >= degrees,
  );
  const [toward = degrees, to = ridge.foot] = line[after] ?? [];
  const [from = toward, at = to] = line[after - 1] ?? [];
  const span: number = toward - from;
  return span > 0 ? MathUtils.lerp(at, to, (degrees - from) / span) : to;
}

/**
 * Counts the rows of the lower slope of a ridge.
 *
 * @param {Apron} apron - The lower slope.
 * @returns {number} The number of its rows, as
 *   {@link listApronReaches} lists them.
 */
function countApronRows(apron: Apron): number {
  return 1 + APRON_SPLITS * apron.rows.length;
}

/**
 * Lists how far out from the middle of the valley the rows of the lower
 * slope of a ridge lie in a column: its first row, then evenly spaced rows
 * up to each next row, then on toward its foot, all short of its foot.
 *
 * @param {Apron} apron - The lower slope.
 * @param {number} foot - How far out the foot of the ridge stands in the
 *   column, in meters.
 * @returns {number[]} The distances, in meters, from the nearest, as many
 *   as {@link countApronRows} counts.
 */
function listApronReaches(apron: Apron, foot: number): number[] {
  const end: number = foot - APRON_FOOT_GAP;
  const marks: number[] = [
    ...apron.rows.map(([distance]: ApronRow) => Math.min(distance, end)),
    end,
  ];
  const [first = end] = marks;
  const reaches: number[] = [first];
  marks.slice(1).forEach((to: number, index: number) => {
    const from: number = marks[index] ?? to;
    for (let split = 1; split <= APRON_SPLITS; split++) {
      reaches.push(pickInRange([from, to], split / APRON_SPLITS));
    }
  });
  return reaches;
}

/**
 * Measures how high a curve of distances and heights is at a distance,
 * straight between its points, and level beyond its ends.
 *
 * @param {readonly CurvePoint[]} levels - The points of the curve, as
 *   distances and heights, in meters, the distances rising.
 * @param {number} distance - The distance, in meters.
 * @returns {number} The height there, in meters.
 */
function measureLevel(
  levels: readonly CurvePoint[],
  distance: number,
): number {
  const after: number = levels.findIndex(([at]: CurvePoint) => at >= distance);
  const [to = distance, high = 0] =
    levels[after === -1 ? levels.length - 1 : after] ?? [];
  const [from = to, low = high] = levels[after - 1] ?? [];
  if (after <= 0 || to <= from) {
    return high;
  }
  return MathUtils.lerp(low, high, (distance - from) / (to - from));
}

/**
 * Sinks a point of the lower slope of a ridge under a lake in front of it:
 * down to its foot depth where it lies in the lake, and smoothly down to
 * that near the shore, from a distance that wanders along the shore.
 *
 * @param {RidgeLake} lake - The lake.
 * @param {number} turn - The direction of the point, around the Y axis
 *   from +Z toward +X, in radians.
 * @param {number} distance - How far out from the middle of the valley the
 *   point is, in meters.
 * @param {number} height - How high the point is without the lake, in
 *   meters.
 * @returns {number} How high it is with the lake, in meters.
 */
function sinkUnderLake(
  lake: RidgeLake,
  turn: number,
  distance: number,
  height: number,
): number {
  const point: GroundVector = {
    x: Math.sin(turn) * distance,
    z: Math.cos(turn) * distance,
  };
  if (lake.isInside(point)) {
    return -FOOT_DEPTH;
  }
  const fall: number = measureWavyLength(
    APRON_SHORE_FALL,
    APRON_SHORE_WAVES,
    point,
  );
  return MathUtils.lerp(
    -FOOT_DEPTH,
    height,
    MathUtils.smoothstep(lake.measureShoreDistance(point), 0, fall),
  );
}

/**
 * Finds the points of the lower slope, the foot, the shoulder and the
 * crest of a ridge in each column around it.
 *
 * @param {Ridge} ridge - The ridge.
 * @param {RidgeLake | null} lake - The lake in front of it, if any, which
 *   its foot comes down to if it meets a lake.
 * @returns {RidgePoint[][]} The rows of its lower slope, if any, then its
 *   foot, its shoulder and its crest, each with a point a column.
 */
function findRidgePoints(
  ridge: Ridge,
  lake: RidgeLake | null,
): RidgePoint[][] {
  const random: () => number = createRandom(ridge.seed);
  const water: RidgeLake | null = ridge.meetsLake ? lake : null;
  const line: CurvePoint[] | null =
    ridge.footLine === null
      ? null
      : traceCurve(ridge.footLine, false, FOOT_LINE_SAMPLES);
  const waves: number[] = [random(), random()].map(
    (share: number) => share * 2 * Math.PI,
  );
  const peaks: Peak[] = Array.from(
    { length: ridge.peakCount },
    (_, index: number): Peak => [
      ((index + random() * 0.8) * 2 * Math.PI) / ridge.peakCount,
      pickInRange(ridge.peak, random()),
      pickInRange(PEAK_SPREAD, random()),
    ],
  );
  const aprons: RidgePoint[][] = Array.from(
    { length: ridge.apron === null ? 0 : countApronRows(ridge.apron) },
    () => [],
  );
  const feet: RidgePoint[] = [];
  const shoulders: RidgePoint[] = [];
  const crests: RidgePoint[] = [];
  for (let column = 0; column < ridge.columns; column++) {
    const shift: number = (random() * 2 - 1) * COLUMN_WANDER;
    const turn: number = ((column + shift) * 2 * Math.PI) / ridge.columns;
    const [first = 0, second = 0] = waves;
    const swell: number =
      0.5 +
      0.3 * Math.sin(2 * turn + first) +
      0.2 * Math.sin(5 * turn + second);
    let height: number = pickInRange(ridge.saddle, swell);
    for (const [peakTurn, peakHeight, spread] of peaks) {
      const fall: number = measureTurn(turn, peakTurn) / spread;
      height = Math.max(height, peakHeight * (1 - fall));
    }
    height *= 1 + (random() - 0.5) * ROUGHNESS;
    height *= 1 - ridge.passDepth * measureGateOpening(turn, 0, PASS_SPREAD);
    const wander: number = (random() * 2 - 1) * WANDER;
    const crest: number = ridge.crest + (random() * 2 - 1) * WANDER;
    const shoulder: number = pickInRange(
      [ridge.foot + wander, crest],
      0.45 + random() * 0.2,
    );
    // The foot keeps behind the far shore of the lake, and the shoulder
    // comes along with it, less the farther out.
    const [, shore = -Infinity] = water?.measureReach(turn) ?? [];
    const foot: number = Math.max(
      measureFoot(ridge, line, turn) + wander,
      shore + LAKE_FOOT_GAP,
    );
    const pull: number =
      (ridge.foot + wander - foot) *
      (1 - MathUtils.smoothstep(shoulder, foot, foot + SHOULDER_PULL_SPREAD));
    shoulders.push([
      turn,
      shoulder - pull,
      height * (0.4 + random() * 0.25),
    ]);
    crests.push([turn, crest, height]);
    if (ridge.apron === null) {
      feet.push([turn, foot, -FOOT_DEPTH]);
      continue;
    }
    const standing: number = 1 - measureLowlandOpening(turn);
    const rise: number = pickInRange(ridge.apron.rise, swell);
    // How the lower slope rises out to where the foot would stand without
    // the lake and the foot line, as a curve of distances and heights.
    const levels: CurvePoint[] = [
      ...ridge.apron.rows.map(
        ([distance, up]: ApronRow): CurvePoint => [
          distance,
          MathUtils.lerp(-FOOT_DEPTH, up, standing),
        ],
      ),
      [ridge.foot + wander, MathUtils.lerp(-FOOT_DEPTH, rise, standing)],
    ];
    listApronReaches(ridge.apron, foot).forEach(
      (distance: number, row: number) => {
        const level: number = measureLevel(levels, distance);
        aprons[row]?.push([
          turn,
          distance,
          water === null
            ? level
            : sinkUnderLake(water, turn, distance, level),
        ]);
      },
    );
    feet.push([turn, foot, levels.at(-1)?.[1] ?? -FOOT_DEPTH]);
  }
  return [...aprons, feet, shoulders, crests];
}

/**
 * Puts the corners of a triangle of a ring of land into a list of
 * positions.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {readonly RidgePoint[]} corners - The corners.
 */
function addTriangle(
  positions: number[],
  corners: readonly RidgePoint[],
): void {
  for (const [turn, distance, height] of corners) {
    positions.push(
      Math.sin(turn) * distance,
      height,
      Math.cos(turn) * distance,
    );
  }
}

/**
 * Creates a low-poly ring of land around the middle, from rows of points
 * that each go once around it, the first row its inner edge, each next
 * row farther out, its top side facing up and toward the middle where it
 * rises outward.  A ring left open has a gap between the last point of
 * each row and the first.
 *
 * @param {readonly (readonly RidgePoint[])[]} rows - The rows, each with
 *   as many points, one a column, in order around the middle.
 * @param {string} color - The color of the land.
 * @param {boolean} [isClosed] - Whether the ring closes, as by default, or
 *   is left open.
 * @returns {Mesh} The ring, with flat facets in the color, around the
 *   origin.
 */
export function createRing(
  rows: readonly (readonly RidgePoint[])[],
  color: string,
  isClosed = true,
): Mesh {
  const columns: number = rows[0]?.length ?? 0;
  const spans: number = isClosed ? columns : columns - 1;
  const positions: number[] = [];
  for (let band = 0; band + 1 < rows.length; band++) {
    const lower: readonly RidgePoint[] = rows[band] ?? [];
    const upper: readonly RidgePoint[] = rows[band + 1] ?? [];
    for (let column = 0; column < spans; column++) {
      // In a closed ring, the last column joins the first.
      const next: number = (column + 1) % columns;
      const a: RidgePoint | undefined = lower[column];
      const b: RidgePoint | undefined = lower[next];
      const c: RidgePoint | undefined = upper[column];
      const d: RidgePoint | undefined = upper[next];
      if (
        a === undefined ||
        b === undefined ||
        c === undefined ||
        d === undefined
      ) {
        continue;
      }
      // The facets lean one way and the other in turn.
      if ((column + band) % 2 === 0) {
        addTriangle(positions, [a, c, b]);
        addTriangle(positions, [b, c, d]);
      } else {
        addTriangle(positions, [a, d, b]);
        addTriangle(positions, [a, c, d]);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color,
    roughness: 1,
    flatShading: true,
  });
  return new Mesh(geometry, material);
}

/**
 * Creates a ridge of mountains that rings the valley, its slopes facing
 * the middle.
 *
 * @param {Ridge} ridge - The ridge.
 * @param {RidgeLake | null} lake - The lake in front of it, if any, which
 *   its foot comes down to if it meets a lake.
 * @returns {Mesh} The ridge.
 */
function createRidge(ridge: Ridge, lake: RidgeLake | null): Mesh {
  return createRing(findRidgePoints(ridge, lake), ridge.color);
}

/**
 * Creates the mountains around the valley: a few ridges of low-poly peaks
 * and saddles, ringing the village with their crests far beyond where the
 * players can walk and the camera can go, each farther one paler, more
 * blue-gray and higher, and all sinking into a pass beyond the village
 * gate.  The nearest one rises gently from under the back of the hills, so
 * that the land climbs on from the hills to the mountains, always below
 * where the camera can go, and is gone toward the gate, where the mountain
 * road runs between the hills toward the pass.  Its foot comes nearer
 * toward the gate, but for a gorge to the pass, and where a lake lies in
 * front of it, it stands no nearer than just behind the far shore, its
 * lower slope sinking smoothly under the water near the shore.
 * They are the same every time.
 *
 * @param {RidgeLake | null} [lake] - The lake in front of the nearest
 *   ridge, if any, as by default none.
 * @returns {Group} The mountains, named `mountains`, with a ridge a child,
 *   nearest first.
 */
export function createMountains(lake: RidgeLake | null = null): Group {
  const mountains = new Group();
  mountains.name = 'mountains';
  for (const ridge of RIDGES) {
    mountains.add(createRidge(ridge, lake));
  }
  return mountains;
}

/**
 * Has the mountains take on the color of the sky instead of their own, as
 * far as told, so that they melt into a dark or a colored sky as they do
 * into a pale one.  Each ridge then glows in the color of the sky, the
 * nearer ridges a little darker than the farther ones, as its own color
 * fades.
 *
 * @param {Object3D} mountains - The mountains, as {@link createMountains}
 *   creates them.
 * @param {Color} sky - The color of the sky.
 * @param {number} share - How far they take on the color of the sky, from
 *   0 for their own colors to 1 for the color of the sky alone.
 */
export function tintMountains(
  mountains: Object3D,
  sky: Color,
  share: number,
): void {
  mountains.children.forEach((child: Object3D, index: number) => {
    const ridge: Ridge | undefined = RIDGES[index];
    if (ridge === undefined || !(child instanceof Mesh)) {
      return;
    }
    const material = child.material as MeshStandardMaterial;
    material.color.set(ridge.color).multiplyScalar(1 - share);
    material.emissive.copy(sky).multiplyScalar(ridge.skyShade * share);
  });
}

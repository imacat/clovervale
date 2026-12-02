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
 * @module shared/village-stream The stream that runs down the valley of
 *   the village into the mountain lake, and the ground its water takes up.
 *
 * The stream lies flat on the flat ground.  Its main course rises from a
 * spring beside the farm field of the cottage, and runs along the west
 * side of the mountain road, through a gap in the palisade and
 * out through the gorge into the lake.  A short brook rises from a spring
 * beside the stones around the burrow of the wild dog, and runs under the
 * road bridge into it.
 */

import { blendCurve } from './curves.ts';
import { createBand } from './shapes.ts';
import type { BandPoint, Shape } from './shapes.ts';

/**
 * A point a course of the stream runs through: where it is in the world,
 * along X and Z, and how wide the water is there, in meters.
 */
type CoursePoint = readonly [x: number, z: number, width: number];

/**
 * A flat timber bridge that carries the mountain road over the stream,
 * square with the road.
 */
export interface RoadBridge {
  /** The middle of its deck along the X axis, in meters. */
  readonly x: number;
  /** The middle of its deck along the Z axis, in meters. */
  readonly z: number;
  /** Half the width of its deck, across the road, in meters. */
  readonly halfWidth: number;
  /** Half the length of its deck, along the road, in meters. */
  readonly halfLength: number;
}

/**
 * Where the gap in the palisade stands that lets the stream out of the
 * valley, closed only by a low wattle fence across the water.
 */
export interface StreamGap {
  /** The middle of its opening along the X axis, in meters. */
  readonly x: number;
  /** Half the width of its opening, in meters. */
  readonly halfWidth: number;
}

/**
 * The points the main course of the stream runs through, from its spring
 * just north of the far end of the farm field of the cottage, where it
 * seeps out of the ground, to out in the mountain lake: east along the
 * field as a long tongue, widening downstream, below the pine tree north
 * of the field; then broad, north-east toward the mountain road, past the
 * village with room to walk between, to where the brook runs into it,
 * wider than the brook; then down the valley well west of the road, no
 * narrower than above, and widening gently toward the palisade, in
 * meanders of uneven size, a broad one with a pool, a straighter stretch,
 * and a tighter one with a smaller pool, through the gap in the
 * palisade and out through the gorge into the lake, its east bank
 * staying clear of the ground walked on beside the road.
 */
const MAIN_COURSE: readonly CoursePoint[] = [
  [-25.8, 4.2, 0],
  [-23.5, 4.5, 0.8],
  [-21, 5.5, 1.5],
  [-18.4, 7.1, 2.1],
  [-16.1, 9.4, 2.5],
  [-12.6, 11.4, 2.8],
  [-9.4, 14.1, 3],
  [-7.5, 17.5, 3.1],
  [-6.3, 20.4, 3.1],
  [-6, 23.1, 3.1],
  [-7, 26, 3.2],
  [-9, 29.5, 3.3],
  [-10.8, 33.5, 3.5],
  [-11.2, 37, 4.2],
  [-9.6, 40.5, 3.4],
  [-7.4, 43.5, 3.45],
  [-6.6, 47, 3.5],
  [-6.6, 50.5, 3.5],
  [-7.6, 54, 3.55],
  [-9, 56.8, 3.9],
  [-8.4, 59.8, 3.6],
  [-7, 62.8, 3.6],
  [-6.6, 66, 3.6],
  [-6.4, 70, 3.6],
  [-6.2, 74, 3.7],
  [-6.2, 78, 3.7],
  [-6.4, 82, 3.8],
  [-6.6, 86, 3.9],
  [-6.8, 90.5, 4],
];

/**
 * The points the brook runs through, from its spring north-east of the
 * stones around the burrow of the wild dog, just out of reach of the dog,
 * where it seeps out of the ground, and runs as a long tongue, widening
 * downstream, north-west and then west across the mountain road under the
 * road bridge, into the main course.
 */
const BROOK_COURSE: readonly CoursePoint[] = [
  [13.4, 17.4, 0],
  [11.2, 18.2, 0.7],
  [9, 19, 1.1],
  [6.2, 19.8, 1.4],
  [3.2, 20.6, 1.5],
  [0, 21, 1.5],
  [-2.6, 21.6, 1.6],
  [-4.6, 22.3, 1.7],
  [-6, 23.1, 1.8],
];

/**
 * Half the width of the water, in meters, below which a player steps
 * across it: the trickle near either spring, which stands in nobody's way.
 */
export const WADING_HALF_WIDTH = 0.25;

/**
 * How far apart the points of the middle line of the stream lie, at most,
 * in meters.
 */
const STREAM_STEP = 1;

/**
 * The flat timber bridge that carries the mountain road over the brook,
 * where it crosses the middle of the road, its deck lying flush with the
 * ground.
 */
export const ROAD_BRIDGE: RoadBridge = {
  x: 0,
  z: 21,
  halfWidth: 2,
  halfLength: 2.6,
};

/**
 * The gap in the palisade, a little west of the mountain road, where the
 * main course of the stream runs out of the valley.
 */
export const STREAM_GAP: StreamGap = { x: -6.6, halfWidth: 2.1 };

/**
 * Traces a course of the stream: a smooth Catmull-Rom curve through its
 * points, from the first on to the last, alike to the last bit in every
 * JavaScript engine, its width easing from each point to the next.
 *
 * @param {readonly CoursePoint[]} course - The points it runs through.
 * @returns {BandPoint[]} The points of its middle line, at most
 *   {@link STREAM_STEP} apart, each with half the width of the water
 *   there.
 */
function traceCourse(course: readonly CoursePoint[]): BandPoint[] {
  const last: number = course.length - 1;
  const pick = (index: number): CoursePoint =>
    course[Math.min(Math.max(index, 0), last)] ?? [0, 0, 0];
  const line: BandPoint[] = [];
  for (let span = 0; span < last; span++) {
    const a: CoursePoint = pick(span - 1);
    const b: CoursePoint = pick(span);
    const c: CoursePoint = pick(span + 1);
    const d: CoursePoint = pick(span + 2);
    const dx: number = c[0] - b[0];
    const dz: number = c[1] - b[1];
    const samples: number = Math.max(
      1,
      Math.ceil(Math.sqrt(dx * dx + dz * dz) / STREAM_STEP),
    );
    for (let sample = 0; sample < samples; sample++) {
      const share: number = sample / samples;
      const ease: number = share * share * (3 - 2 * share);
      line.push({
        x: blendCurve(a[0], b[0], c[0], d[0], share),
        z: blendCurve(a[1], b[1], c[1], d[1], share),
        halfWidth: (b[2] + (c[2] - b[2]) * ease) / 2,
      });
    }
  }
  const [x, z, width] = pick(last);
  line.push({ x, z, halfWidth: width / 2 });
  return line;
}

/**
 * The middle line of the main course of the stream, from its spring to
 * the mountain lake, each point with half the width of the water there.
 */
export const MAIN_STREAM: readonly BandPoint[] = traceCourse(MAIN_COURSE);

/**
 * The middle line of the brook, from its spring to where it runs into the
 * main course, each point with half the width of the water there.
 */
export const BROOK: readonly BandPoint[] = traceCourse(BROOK_COURSE);

/** The springs the stream rises from: the main course's, then the brook's. */
export const STREAM_SPRINGS: readonly BandPoint[] = [MAIN_STREAM, BROOK].map(
  (line: readonly BandPoint[]): BandPoint =>
    line[0] ?? { x: 0, z: 0, halfWidth: 0 },
);

/**
 * Cuts a line of the stream where it runs under a stretch of ground
 * across the X axis, as under the deck of a bridge: into the runs of it on
 * either side, each ending where the round end of its water touches the
 * edge of that stretch.  The line crosses the stretch once, along X, and
 * no point of it lies more than a step from the next.
 *
 * @param {readonly BandPoint[]} line - The points of the line.
 * @param {number} west - The west edge of the stretch, along X, in meters.
 * @param {number} east - The east edge of the stretch, along X, in meters.
 * @returns {BandPoint[][]} The runs, in the order the line runs.
 */
function cutUnder(
  line: readonly BandPoint[],
  west: number,
  east: number,
): BandPoint[][] {
  const runs: BandPoint[][] = [];
  let run: BandPoint[] = [];
  const isOut = ({ x, halfWidth }: BandPoint): boolean =>
    x <= west - halfWidth || x >= east + halfWidth;
  line.forEach((point: BandPoint, index: number) => {
    const before: BandPoint | undefined = line[index - 1];
    if (before !== undefined && isOut(before) !== isOut(point)) {
      const outside: BandPoint = isOut(before) ? before : point;
      const edge: number =
        outside.x <= west
          ? west - outside.halfWidth
          : east + outside.halfWidth;
      const share: number = (edge - before.x) / (point.x - before.x);
      run.push({
        x: edge,
        z: before.z + (point.z - before.z) * share,
        halfWidth:
          before.halfWidth + (point.halfWidth - before.halfWidth) * share,
      });
      if (isOut(before)) {
        runs.push(run);
        run = [];
      }
    }
    if (isOut(point)) {
      run.push(point);
    }
  });
  runs.push(run);
  return runs.filter((part: BandPoint[]) => part.length >= 2);
}

/**
 * Leaves out the head of a line of the stream where its water is too
 * narrow to stand in anyone's way, from its spring down to where it is
 * {@link WADING_HALF_WIDTH} wide, the water widening all the way down.
 *
 * @param {readonly BandPoint[]} line - The points of the line.
 * @returns {BandPoint[]} The points from where the water is that wide on.
 */
function trimTrickle(line: readonly BandPoint[]): BandPoint[] {
  const start: number = line.findIndex(
    (point: BandPoint) => point.halfWidth >= WADING_HALF_WIDTH,
  );
  const first: BandPoint | undefined = line[start];
  const before: BandPoint | undefined = line[start - 1];
  if (first === undefined || before === undefined) {
    return start < 0 ? [] : line.slice(start);
  }
  const share: number =
    (WADING_HALF_WIDTH - before.halfWidth) /
    (first.halfWidth - before.halfWidth);
  return [
    {
      x: before.x + (first.x - before.x) * share,
      z: before.z + (first.z - before.z) * share,
      halfWidth: WADING_HALF_WIDTH,
    },
    ...line.slice(start),
  ];
}

/**
 * Where the near shore of the mountain lake crosses the main course of the
 * stream, along the Z axis, in meters.
 */
const MAIN_STREAM_SHORE = 88.1;

/**
 * Leaves out the end of a line of the stream that runs out into the
 * mountain lake, so that the round end of its water reaches about the
 * shore, and no farther.  The line runs on toward +Z out into the lake.
 *
 * @param {readonly BandPoint[]} line - The points of the line.
 * @param {number} shore - Where the shore crosses the line, along Z, in
 *   meters.
 * @returns {BandPoint[]} The points up to where the round end of its water
 *   reaches the shore.
 */
function cutAtShore(line: readonly BandPoint[], shore: number): BandPoint[] {
  const reach = ({ z, halfWidth }: BandPoint): number => z + halfWidth;
  const end: number = line.findIndex(
    (point: BandPoint) => reach(point) > shore,
  );
  const first: BandPoint | undefined = line[end];
  const before: BandPoint | undefined = line[end - 1];
  if (first === undefined || before === undefined) {
    return end < 0 ? [...line] : [];
  }
  const share: number =
    (shore - reach(before)) / (reach(first) - reach(before));
  return [
    ...line.slice(0, end),
    {
      x: before.x + (first.x - before.x) * share,
      z: before.z + (first.z - before.z) * share,
      halfWidth:
        before.halfWidth + (first.halfWidth - before.halfWidth) * share,
    },
  ];
}

/**
 * The ground the water of the stream takes up, where nobody can walk: the
 * main course up to the shore of the mountain lake, and the brook on
 * either side of the road bridge, which players cross it on, but for the
 * trickle near either spring, which players step across.
 */
export const STREAM_FOOTPRINTS: readonly Shape[] = [
  createBand(cutAtShore(trimTrickle(MAIN_STREAM), MAIN_STREAM_SHORE)),
  ...cutUnder(
    trimTrickle(BROOK),
    ROAD_BRIDGE.x - ROAD_BRIDGE.halfWidth,
    ROAD_BRIDGE.x + ROAD_BRIDGE.halfWidth,
  ).map((run: BandPoint[]) => createBand(run)),
];

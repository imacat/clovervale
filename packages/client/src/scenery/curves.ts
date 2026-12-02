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
 * @module client/scenery/curves Tracing smooth curves through points.
 */

/** A point a smooth curve runs through, as two numbers. */
export type CurvePoint = readonly [first: number, second: number];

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

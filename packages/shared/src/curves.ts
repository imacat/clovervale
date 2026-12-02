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
 * @module shared/curves Smooth curves through points on the ground, alike
 *   to the last bit in every JavaScript engine.
 */

/**
 * Finds a number on a Catmull-Rom curve between two of the points it runs
 * through, from the numbers of the points on either side of them, alike to
 * the last bit in every JavaScript engine.
 *
 * @param {number} a - The number of the point before the two.
 * @param {number} b - The number of the first of the two points.
 * @param {number} c - The number of the second of the two points.
 * @param {number} d - The number of the point after the two.
 * @param {number} share - How far from the first of the two points to the
 *   second, from 0 to 1.
 * @returns {number} The number on the curve.
 */
export function blendCurve(
  a: number,
  b: number,
  c: number,
  d: number,
  share: number,
): number {
  const square: number = share * share;
  return (
    0.5 *
    (2 * b +
      (c - a) * share +
      (2 * a - 5 * b + 4 * c - d) * square +
      (3 * b - a - 3 * c + d) * square * share)
  );
}

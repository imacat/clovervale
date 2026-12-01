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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/helpers/netcode Helpers for the tests of the
 *   netcode.
 */

import { TOBY_ENDS } from '@clovervale/shared';
import type { GroundVector } from '@clovervale/shared';

/** The way Toby runs from the end of his run by the cottage, one meter long. */
export const RUN_WAY: GroundVector = (() => {
  const [first, second] = TOBY_ENDS;
  const length: number = Math.hypot(second.x - first.x, second.z - first.z);
  return {
    x: (second.x - first.x) / length,
    z: (second.z - first.z) / length,
  };
})();

/**
 * The way square to his run toward the back of the village, away from the
 * fence, one meter long.
 */
export const OFF_RUN: GroundVector = { x: RUN_WAY.z, z: -RUN_WAY.x };

/**
 * Measures how far a point lies from the line of the run of Toby, on the
 * side away from the fence.
 *
 * @param {GroundVector} point - The point.
 * @returns {number} The distance, in meters, negative on the side of the
 *   fence.
 */
export function measureOffRun(point: GroundVector): number {
  const [first] = TOBY_ENDS;
  return (point.x - first.x) * OFF_RUN.x + (point.z - first.z) * OFF_RUN.z;
}

/**
 * Measures how far apart two places are.
 *
 * @param {GroundVector} a - One place.
 * @param {GroundVector} b - The other place.
 * @returns {number} The distance, in meters.
 */
export function measureApart(a: GroundVector, b: GroundVector): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

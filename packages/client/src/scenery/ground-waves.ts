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
 * @module client/scenery/ground-waves Lengths that wander by waves over the
 *   ground.
 */

import type { GroundVector } from '@clovervale/shared';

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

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/scenery/shadow-layers Tests for the near and the far
 *   shadows of the sun and of the moon.
 */

import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { NOON, findPhaseTime } from '@clovervale/shared';
import type { GroundVector } from '@clovervale/shared';

import { findDaylight } from '../../src/scenery/daylight.ts';
import {
  FAR_SHADOWS,
  NEAR_SHADOWS,
  findNearShare,
  findShadowCenter,
} from '../../src/scenery/shadow-layers.ts';

/** The directions toward the sun and the moon, high and low. */
const DIRECTIONS: readonly Vector3[] = [
  findDaylight(NOON).lightDirection,
  findDaylight(findPhaseTime('dawn', 0.55)).lightDirection,
  findDaylight(findPhaseTime('dusk', 0.45)).lightDirection,
  findDaylight(0).lightDirection,
];

/** Where the player stands. */
const FOCUS: GroundVector = { x: 3.71, z: -12.4 };

/**
 * Finds a point on the ground across the light from the player, at right
 * angles to the direction of the light along the ground.
 *
 * @param {Vector3} direction - The direction toward the light.
 * @param {number} distance - How far the point is from the player, in
 *   meters.
 * @returns {Vector3} The point.
 */
function findAcross(direction: Vector3, distance: number): Vector3 {
  const bearing: Vector3 = new Vector3(direction.x, 0, direction.z)
    .normalize()
    .multiplyScalar(distance);
  return new Vector3(FOCUS.x - bearing.z, 0, FOCUS.z + bearing.x);
}

describe('findNearShare', () => {
  it('uses the near shadows around the player and the far ones out', () => {
    for (const direction of DIRECTIONS) {
      const center: Vector3 = findShadowCenter(
        FOCUS,
        direction,
        NEAR_SHADOWS,
      );
      for (let distance = 0; distance <= 15; distance += 0.5) {
        const point: Vector3 = findAcross(direction, distance);
        expect(findNearShare(point, center, direction)).toBe(1);
        // A point up in the air above it too.
        point.y = 6;
        expect(findNearShare(point, center, direction)).toBe(1);
      }
      for (let distance = NEAR_SHADOWS.reach; distance <= 200; distance++) {
        const point: Vector3 = findAcross(direction, distance);
        expect(findNearShare(point, center, direction)).toBe(0);
        expect(
          findNearShare(findAcross(direction, -distance), center, direction),
        ).toBe(0);
      }
    }
  });

  it('blends the near shadows into the far ones without a seam', () => {
    for (const direction of DIRECTIONS) {
      const center: Vector3 = findShadowCenter(
        FOCUS,
        direction,
        NEAR_SHADOWS,
      );
      let previous = 1;
      let blended = 0;
      for (let step = 1; step <= 3000; step++) {
        const share: number = findNearShare(
          findAcross(direction, step / 100),
          center,
          direction,
        );
        expect(share).toBeLessThanOrEqual(previous);
        expect(previous - share).toBeLessThan(0.01);
        if (share > 0 && share < 1) {
          blended++;
        }
        previous = share;
      }
      // The blend runs over a meter and a half at least.
      expect(blended).toBeGreaterThan(150);
    }
  });
});

describe('findShadowCenter', () => {
  it('stands the far shadows around the player, as the near ones', () => {
    for (const direction of DIRECTIONS) {
      for (const layer of [NEAR_SHADOWS, FAR_SHADOWS]) {
        const center: Vector3 = findShadowCenter(FOCUS, direction, layer);
        const across: Vector3 = center
          .clone()
          .sub(new Vector3(FOCUS.x, 0, FOCUS.z))
          .projectOnPlane(direction);
        expect(across.length()).toBeLessThanOrEqual(layer.texel);
      }
    }
  });
});

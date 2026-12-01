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

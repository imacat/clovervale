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
 * @module client/tests/scenery/mountain-lake Tests for the mountain lake
 *   that ends the road beyond the palisade gate, as the players meet it.
 */

import { Raycaster, Vector3 } from 'three';
import type { Group, Intersection, Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import {
  GATE_OUTSIDE_STAND,
  PLAYER_RADIUS,
  VILLAGE_TERRAIN,
} from '@clovervale/shared';
import type { GroundVector } from '@clovervale/shared';

import {
  MOUNTAIN_LAKE,
  NEAR_LANDING,
  createMountainLake,
} from '../../src/scenery/mountain-lake.ts';

/**
 * The least room a player keeps between its body and the water of the
 * lake, in meters: well clear of the shallows along its shore.
 */
const LEAST_SHORE_GAP = 1;
/** How far a player walks at each step, in meters. */
const STEP = 0.1;
/** How many steps a player takes on each walk. */
const STEPS = 400;
/** How many ways a player walks from each start, evenly around. */
const HEADINGS = 36;
/**
 * Where the players start walking from beyond the palisade gate: on the
 * road, and on the ground on either side of it, on the west short of the
 * stream.
 */
const STARTS: readonly GroundVector[] = [
  { x: GATE_OUTSIDE_STAND.x, z: GATE_OUTSIDE_STAND.z + 12 },
  { x: GATE_OUTSIDE_STAND.x - 3.6, z: GATE_OUTSIDE_STAND.z + 13 },
  { x: GATE_OUTSIDE_STAND.x + 8, z: GATE_OUTSIDE_STAND.z + 13 },
];

describe('the mountain lake', () => {
  it('keeps the players out of its water, wherever they walk', () => {
    for (const start of STARTS) {
      expect(VILLAGE_TERRAIN.isClear(start), JSON.stringify(start)).toBe(
        true,
      );
      for (let heading = 0; heading < HEADINGS; heading++) {
        const turn: number = (heading / HEADINGS) * 2 * Math.PI;
        const way: GroundVector = { x: Math.sin(turn), z: Math.cos(turn) };
        let at: GroundVector = start;
        for (let step = 0; step < STEPS; step++) {
          at = VILLAGE_TERRAIN.resolveMove(at, {
            x: at.x + way.x * STEP,
            z: at.z + way.z * STEP,
          });
          const where = `${String(at.x)}, ${String(at.z)}`;
          expect(MOUNTAIN_LAKE.isInside(at), where).toBe(false);
          expect(
            MOUNTAIN_LAKE.measureShoreDistance(at) - PLAYER_RADIUS,
            where,
          ).toBeGreaterThanOrEqual(LEAST_SHORE_GAP);
        }
      }
    }
  });

  it('has its near landing reach back to where the players stop', () => {
    const lake: Group = createMountainLake().group;
    const [, , nearLanding] = lake.children;
    if (nearLanding === undefined) {
      throw new Error('The lake has no near landing.');
    }
    lake.updateMatrixWorld(true);
    let at: GroundVector = { x: NEAR_LANDING.x, z: GATE_OUTSIDE_STAND.z };
    for (let step = 0; step < STEPS; step++) {
      at = VILLAGE_TERRAIN.resolveMove(at, { x: at.x, z: at.z + STEP });
    }
    expect(at.x).toBeCloseTo(NEAR_LANDING.x, 9);
    const down = new Raycaster(
      new Vector3(at.x, 10, at.z),
      new Vector3(0, -1, 0),
    );
    const hits: Object3D[] = down
      .intersectObject(nearLanding)
      .map((hit: Intersection) => hit.object);
    expect(hits).toContain(nearLanding);
  });
});

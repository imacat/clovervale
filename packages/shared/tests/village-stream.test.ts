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
 * @module shared/tests/village-stream Tests for the stream that runs down
 *   the valley of the village.
 */

import { describe, expect, it } from 'vitest';

import {
  BROOK,
  MAIN_STREAM,
  MONSTER_KINDS,
  PALISADE_GATE_POSE,
  PLAYER_RADIUS,
  ROAD_BRIDGE,
  SPAWN_STONES_POSE,
  STREAM_GAP,
  STREAM_SPRINGS,
  Terrain,
  VILLAGE_PLACEMENTS,
  VILLAGE_TERRAIN,
  WADING_HALF_WIDTH,
  findFootprints,
} from '../src/index.ts';
import type { BandPoint, Placement } from '../src/index.ts';

/**
 * How much room the water keeps from everything that stands in the
 * village, at least, in meters: room for its wet bank.
 */
const BANK_ROOM = 1;

/**
 * Tells whether a point lies under the deck of the road bridge.
 *
 * @param {BandPoint} point - The point.
 * @returns {boolean} Whether it does.
 */
function isUnderBridge(point: BandPoint): boolean {
  return (
    Math.abs(point.x - ROAD_BRIDGE.x) < ROAD_BRIDGE.halfWidth &&
    Math.abs(point.z - ROAD_BRIDGE.z) < ROAD_BRIDGE.halfLength
  );
}

describe('the stream', () => {
  it('keeps players off its water, but for the road bridge', () => {
    for (const point of [...MAIN_STREAM, ...BROOK]) {
      if (!isUnderBridge(point) && point.halfWidth >= WADING_HALF_WIDTH) {
        expect(
          VILLAGE_TERRAIN.isClear(point),
          `${String(point.x)}, ${String(point.z)}`,
        ).toBe(false);
      }
    }
  });

  it('rises from the ground at either spring, and widens downstream', () => {
    for (const line of [MAIN_STREAM, BROOK]) {
      expect(line[0]?.halfWidth).toBe(0);
      line.slice(1).forEach((point: BandPoint, index: number) => {
        const before: BandPoint | undefined = line[index];
        if (point.z < PALISADE_GATE_POSE.z && before !== undefined) {
          expect(point.halfWidth).toBeGreaterThanOrEqual(
            Math.min(before.halfWidth, 0.8),
          );
        }
      });
    }
  });

  it('lets players step across the trickle at either spring', () => {
    for (const spring of STREAM_SPRINGS) {
      expect(VILLAGE_TERRAIN.isClear(spring)).toBe(true);
    }
    for (const line of [MAIN_STREAM, BROOK]) {
      const trickle: BandPoint[] = line.filter(
        (point: BandPoint) => point.halfWidth < WADING_HALF_WIDTH / 2,
      );
      expect(trickle.length).toBeGreaterThan(0);
      for (const point of trickle) {
        expect(VILLAGE_TERRAIN.isClear(point)).toBe(true);
      }
    }
  });

  it('lets players cross the brook on the road bridge', () => {
    const { x, z, halfLength } = ROAD_BRIDGE;
    expect(
      VILLAGE_TERRAIN.isPathClear(
        { x, z: z - halfLength - 1 },
        { x, z: z + halfLength + 1 },
        1,
      ),
    ).toBe(true);
  });

  it('lets nobody cross the brook beside the road bridge', () => {
    const { x, z, halfLength } = ROAD_BRIDGE;
    for (const aside of [-2.7, -2.4, 2.4, 2.7]) {
      expect(
        VILLAGE_TERRAIN.isPathClear(
          { x: x + aside, z: z - halfLength },
          { x: x + aside, z: z + halfLength },
        ),
        String(aside),
      ).toBe(false);
    }
  });

  it('runs out of the valley through the gap in the palisade', () => {
    const [at] = MAIN_STREAM.toSorted(
      (a: BandPoint, b: BandPoint) =>
        Math.abs(a.z - PALISADE_GATE_POSE.z) -
        Math.abs(b.z - PALISADE_GATE_POSE.z),
    );
    expect(at?.z).toBeCloseTo(PALISADE_GATE_POSE.z, 1);
    expect(
      Math.abs((at?.x ?? Infinity) - STREAM_GAP.x) + (at?.halfWidth ?? 0),
    ).toBeLessThan(STREAM_GAP.halfWidth);
  });

  it('rises out of reach of the wild dog', () => {
    const { leashRange } = MONSTER_KINDS['village-dog'];
    const { x, z } = SPAWN_STONES_POSE;
    for (const point of [...MAIN_STREAM, ...BROOK]) {
      expect(
        Math.hypot(point.x - x, point.z - z) - point.halfWidth,
      ).toBeGreaterThan(leashRange + PLAYER_RADIUS);
    }
  });

  it('rises from two springs within the valley', () => {
    expect(STREAM_SPRINGS).toHaveLength(2);
    for (const spring of STREAM_SPRINGS) {
      expect(spring.z).toBeLessThan(PALISADE_GATE_POSE.z);
      expect(
        new Terrain([], VILLAGE_TERRAIN.boundary).isClear(spring, 1),
      ).toBe(true);
    }
  });

  it('keeps clear of everything that stands in the village', () => {
    const standing = new Terrain(
      VILLAGE_PLACEMENTS.filter(
        (placement: Placement) => placement.model !== 'palisade-gate',
      ).flatMap(findFootprints),
      // A boundary far out of the way.
      { x: 0, z: 0, radius: 1000 },
    );
    for (const point of [...MAIN_STREAM, ...BROOK]) {
      expect(
        standing.isClear(point, point.halfWidth + BANK_ROOM - PLAYER_RADIUS),
        `${String(point.x)}, ${String(point.z)}`,
      ).toBe(true);
    }
  });

  it('leaves none of the lakeside meadow it cuts off to walk on', () => {
    for (let x = -13; x <= -7; x += 0.5) {
      for (let z = 80; z <= 86; z += 0.5) {
        expect(
          VILLAGE_TERRAIN.isClear({ x, z }),
          `${String(x)}, ${String(z)}`,
        ).toBe(false);
      }
    }
  });
});

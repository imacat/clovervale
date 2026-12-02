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
 * @module client/tests/scenery/stream Tests for the stream laid on the
 *   ground of the village.
 */

import { Raycaster, Vector3 } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { MAIN_STREAM, ROAD_BRIDGE } from '@clovervale/shared';
import type { BandPoint } from '@clovervale/shared';

import { MOUNTAIN_LAKE } from '../../src/scenery/mountain-lake.ts';
import { createStream } from '../../src/scenery/stream.ts';

describe('the stream', () => {
  const stream: Object3D = createStream();
  stream.updateMatrixWorld(true);

  it('runs into the mountain lake', () => {
    const mouth: BandPoint | undefined = MAIN_STREAM.at(-1);
    expect(mouth).toBeDefined();
    expect(MOUNTAIN_LAKE.isInside(mouth ?? { x: 0, z: 0 })).toBe(true);
  });

  it('lays the deck of the road bridge flush with the ground', () => {
    const down = new Vector3(0, -1, 0);
    const [hit] = new Raycaster(
      new Vector3(ROAD_BRIDGE.x, 10, ROAD_BRIDGE.z),
      down,
    ).intersectObject(stream, true);
    expect(hit?.point.y).toBeGreaterThan(0);
    expect(hit?.point.y).toBeLessThan(0.15);
  });
});

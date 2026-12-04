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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/5
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/tests/simulation Tests for the simulation loop of the
 *   worlds.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';

import { SIMULATION_RATE, STEP_MILLISECONDS } from '@clovervale/shared';

import { Realm } from '../src/realm.ts';
import { RESIDENT_FACTORIES } from '../src/resident-factories.ts';
import { runSimulation } from '../src/simulation.ts';
import { createRandom } from './helpers.ts';

describe('runSimulation', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('resumes from now after a long stall instead of replaying it', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const stop: () => void = runSimulation(
      realm,
      new Map<WebSocket, number>(),
      0,
    );
    now = 60 * 60 * 1000;
    vi.advanceTimersByTime(STEP_MILLISECONDS);
    const afterStall: number = realm.stepCount;
    expect(afterStall).toBeGreaterThan(0);
    expect(afterStall).toBeLessThanOrEqual(SIMULATION_RATE);
    now += STEP_MILLISECONDS;
    vi.advanceTimersByTime(STEP_MILLISECONDS);
    expect(realm.stepCount).toBe(afterStall + 1);
    stop();
  });
});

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
 * @module client/tests/helpers/space-action Helpers for the tests of what
 *   the space bar makes a player do.
 */

import { NO_WORLD_ITEMS, createMotion } from '@clovervale/shared';
import type { CaveContainer, PlayerMotion } from '@clovervale/shared';

import { findSpaceAction } from '../../src/input/space-action.ts';
import type {
  SpaceAction,
  SpaceContext,
} from '../../src/input/space-action.ts';

/**
 * Works out what the space bar makes a player do, at the first step, with
 * nothing to pick and nothing carried, in the village and without monsters,
 * unless told otherwise.
 *
 * @param {PlayerMotion} motion - The motion of the player.
 * @param {Partial<SpaceContext>} [context] - What differs from that.
 * @returns {SpaceAction} What the player does.
 */
export function findAction(
  motion: PlayerMotion,
  context: Partial<SpaceContext> = {},
): SpaceAction {
  return findSpaceAction({
    step: 0,
    world: NO_WORLD_ITEMS,
    inventory: [],
    map: 'village',
    monsters: [],
    ...context,
    motion,
  });
}

/**
 * Makes a player in front of a container, close by it, facing it.
 *
 * @param {CaveContainer} container - The container.
 * @returns {PlayerMotion} The player.
 */
export function standBefore(container: CaveContainer): PlayerMotion {
  const yaw: number = (container.yaw * Math.PI) / 180;
  return createMotion(
    {
      x: container.x + Math.sin(yaw) * 0.75,
      z: container.z + Math.cos(yaw) * 0.75,
    },
    container.yaw + 180,
  );
}

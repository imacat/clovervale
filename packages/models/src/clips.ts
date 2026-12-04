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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/4
// AI assistance: Claude Code (Anthropic)

/**
 * @module models/clips The names of the animation clips of the models.
 *
 * The clips of what a player, a monster or Toby does are named after it.
 */

import type {
  ActionState,
  MonsterAction,
  TobyActivity,
} from '@clovervale/shared';

/**
 * The name of the clip of idling, which a model plays when it lacks the
 * clip for what it is doing.
 */
export const IDLE_CLIP = 'Idle' satisfies ActionState & MonsterAction;

/** The name of the clip of walking. */
export const WALK_CLIP = 'Walk' satisfies ActionState & MonsterAction;

/** The name of the clip of a player slashing. */
export const SLASH_CLIP = 'Slash' satisfies ActionState;

/** The name of the clip of dying. */
export const DIE_CLIP = 'Die' satisfies ActionState & MonsterAction;

/** The name of the clip of a monster attacking. */
export const ATTACK_CLIP = 'Attack' satisfies MonsterAction;

/** The name of the clip of Martha sitting down on the ground, beaten. */
export const SIT_CLIP = 'Sit' satisfies MonsterAction;

/**
 * The name of the clip of an NPC at work, which it plays in place of
 * idling while it stands in the village.
 */
export const WORK_CLIP = 'Work';

/** The name of the clip of Toby squatting down at a patch of clover. */
export const SQUAT_CLIP = 'Squat' satisfies TobyActivity;

/** The name of the clip of Toby picking at a patch of clover. */
export const PICK_CLIP = 'Pick' satisfies TobyActivity;

/**
 * The name of the clip of Toby picking at a patch of clover as he finds
 * its four-leaf clover, over the whole of his picking.
 */
export const FIND_CLIP = 'Find';

/** The name of the clip of Toby standing up from a patch of clover. */
export const RISE_CLIP = 'Rise' satisfies TobyActivity;

/** The name of the clip of Toby turning around. */
export const TURN_CLIP = 'Turn' satisfies TobyActivity;

/** The name of the clip of Toby running to the other patch of clover. */
export const RUN_CLIP = 'Run' satisfies TobyActivity;

/**
 * The ending of the name of the clip of a model doing something while it
 * holds a weapon, as Martha does her pitchfork.
 */
export const ARMED_CLIP_SUFFIX = 'Armed';

/**
 * Names the clip of a model doing something while it holds a weapon.
 *
 * @param {string} clip - The name of the clip of doing it without.
 * @returns {string} The name of the clip of doing it armed.
 */
export function nameArmedClip(clip: string): string {
  return `${clip}${ARMED_CLIP_SUFFIX}`;
}

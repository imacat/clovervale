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
 * @module client/tests/helpers/speech Helpers and lines of the villagers for
 *   the tests of the speech bubbles.
 */

import { getVillager } from '@clovervale/shared';
import type { Villager } from '@clovervale/shared';

/** Nancy the villager. */
export const NANCY: Villager = getVillager('nancy');

/** Martha the village chief, who has two lines. */
export const MARTHA: Villager = getVillager('martha');

/** What Martha says, in English, in order. */
export const MARTHA_LINES: readonly string[] = [
  "Welcome to Clovervale. I'm Martha, the village chief. If you need " +
    'anything, just come see me.',
  'That well dried up long ago, so I boarded it up to keep the children ' +
    'from falling in.',
];

/** What Nancy says first, to welcome a player, in English. */
export const NANCY_WELCOME =
  'Welcome to Clovervale! If you need anything, go see the village ' +
  'chief. She lives in the biggest house, right at the back.';

/** What Nancy says first, to welcome a player, in Traditional Chinese. */
export const NANCY_WELCOME_ZH_TW =
  '歡迎來到四葉谷！有事可以找村長，她住在後面最大的那間房子。';

/** What Nancy says of the wild dogs, in English. */
export const NANCY_DOGS_LINE =
  'A pack of wild dogs has been hanging around the village gate ' +
  "lately, and everyone's too scared to go outside. Nobody knows " +
  'where they came from. What are we going to do?';

/**
 * Makes a source of random numbers that gives the same numbers, in turn,
 * over and over.
 *
 * @param {readonly number[]} numbers - The numbers, each in [0, 1).
 * @returns {() => number} The source.
 */
export function createSequence(numbers: readonly number[]): () => number {
  let index = 0;
  return (): number => numbers[index++ % numbers.length] ?? 0;
}

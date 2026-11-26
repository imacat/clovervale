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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/17
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/model-catalog Knowing which models the page shows, and
 *   how it shows the monsters.
 */

import {
  MODEL_FILES,
  MONSTER_FILE,
  REQUIRED_MODEL_FILES,
  compareCodeUnits,
  isModelUsed,
} from '@clovervale/shared';
import type { MonsterKindId } from '@clovervale/shared';

/** The models to show, and the required ones that cannot be shown. */
export interface ModelPlan {
  /** The file names of the models to show, in alphabetical order. */
  readonly shown: readonly string[];
  /** The file names of the required models that are not available. */
  readonly missing: readonly string[];
}

/**
 * The name of the bone of the pitchfork in the hands of Martha, who holds
 * it only while she is out to deal with a player.
 */
export const PITCHFORK_BONE = 'Pitchfork';

/**
 * How high above the ground the number of a hit on a dog starts, in meters,
 * just above its health bar, as the dog is lower than a player.
 */
const DOG_HIT_HEIGHT = 1.8;

/** How a monster of a kind is shown. */
export interface MonsterModel {
  /** The file name of its model. */
  readonly file: string;
  /**
   * The name of the bone of the weapon in the hands of the model, which is
   * shown only while the monster holds it, or `null` for a kind that holds
   * none.
   */
  readonly weaponBone: string | null;
  /**
   * How high above the ground the number of a hit on the monster starts, in
   * meters, or `null` for as high as on a player.
   */
  readonly hitHeight: number | null;
}

/**
 * How each kind of monster is shown: the wild dogs as the wild dog, and
 * Martha, the village chief, who fights as a monster, as herself, with her
 * pitchfork in her hands.
 */
export const MONSTER_MODELS: Readonly<Record<MonsterKindId, MonsterModel>> = {
  'village-dog': {
    file: MONSTER_FILE,
    weaponBone: null,
    hitHeight: DOG_HIT_HEIGHT,
  },
  'cave-dog': {
    file: MONSTER_FILE,
    weaponBone: null,
    hitHeight: DOG_HIT_HEIGHT,
  },
  martha: {
    file: MODEL_FILES.martha,
    weaponBone: PITCHFORK_BONE,
    hitHeight: null,
  },
};

/**
 * Plans which of the available model files to show.
 *
 * @param {readonly string[]} available - The file names of the models that
 *   are available.
 * @returns {ModelPlan} The models to show, and the required ones that are
 *   not available.
 */
export function planModels(available: readonly string[]): ModelPlan {
  const shown: string[] = [...new Set(available)]
    .filter(isModelUsed)
    .sort(compareCodeUnits);
  const missing: string[] = REQUIRED_MODEL_FILES.filter(
    (file: string) => !shown.includes(file),
  );
  return { shown, missing };
}

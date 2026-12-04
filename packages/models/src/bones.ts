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
 * @module models/bones The names of the bones of the models that the page
 *   and the model checks look up.
 */

/** The name of the bone of the hips, the root of the skeleton. */
export const HIPS_BONE = 'Hips';

/** The name of the bone the head goes with. */
export const HEAD_BONE = 'Head';

/**
 * How the name of the bone of either hand starts, followed by the side,
 * `L` or `R`.
 */
export const HAND_BONE_PREFIX = 'Hand';

/** The name of the bone the right hand goes with. */
export const RIGHT_HAND_BONE = `${HAND_BONE_PREFIX}R`;

/**
 * How the name of the bone of each foot or paw starts, followed by what
 * tells them apart.
 */
export const FOOT_BONE_PREFIX = 'Foot';

/**
 * The name of the bone of the pitchfork in the hands of Martha, who holds
 * it only while she is out to deal with a player.
 */
export const PITCHFORK_BONE = 'Pitchfork';

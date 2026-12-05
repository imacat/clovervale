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
 * @module client/scenery/ranges Ranges of numbers and picking numbers in
 *   them.
 */

/** The least and the greatest value of something. */
export type Range = readonly [least: number, most: number];

/**
 * Picks a number in a range.
 *
 * @param {Range} range - The range.
 * @param {number} share - How far into the range, from 0 to 1.
 * @returns {number} The number.
 */
export function pickInRange([least, most]: Range, share: number): number {
  return least + (most - least) * share;
}

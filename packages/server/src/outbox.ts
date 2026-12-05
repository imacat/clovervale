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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/30
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/outbox What the players of a world are still to be told
 *   of what was said to them, or within their hearing.
 */

import type { Saying, Speech } from './player.ts';

/**
 * What the players of a world are still to be told, each player by its
 * identifier.  It holds what the villagers have said to them in passing, or
 * within their hearing.  It also holds what the players have said within
 * their hearing.
 */
export class Outbox {
  readonly #speeches = new Map<number, Speech[]>();
  readonly #sayings = new Map<number, Saying[]>();

  /**
   * Keeps what a villager says to a player in passing, or within its
   * hearing, for the player to be told once.
   *
   * @param {number} id - The identifier of the player.
   * @param {Speech} speech - What the villager says.
   */
  addSpeech(id: number, speech: Speech): void {
    this.#speeches.set(id, [...(this.#speeches.get(id) ?? []), speech]);
  }

  /**
   * Takes what the villagers have said to a player in passing, or within
   * its hearing, since it was last taken.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Speech[]} What they said, in the order they said it, each
   *   taken only once.
   */
  takeSpeeches(id: number): Speech[] {
    const speeches: Speech[] = this.#speeches.get(id) ?? [];
    this.#speeches.delete(id);
    return speeches;
  }

  /**
   * Keeps what a player says within the hearing of a player, for the
   * player to be told once.
   *
   * @param {number} id - The identifier of the player who hears it.
   * @param {Saying} saying - What is said.
   */
  addSaying(id: number, saying: Saying): void {
    this.#sayings.set(id, [...(this.#sayings.get(id) ?? []), saying]);
  }

  /**
   * Takes what the players nearby, and the player itself, have said within
   * the hearing of a player since it was last taken.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Saying[]} What was said, in the order it was said, each taken
   *   only once.
   */
  takeSayings(id: number): Saying[] {
    const sayings: Saying[] = this.#sayings.get(id) ?? [];
    this.#sayings.delete(id);
    return sayings;
  }

  /**
   * Has a player be told nothing of what was said to it, or within its
   * hearing, before now.
   *
   * @param {number} id - The identifier of the player.
   */
  forget(id: number): void {
    this.#speeches.delete(id);
    this.#sayings.delete(id);
  }
}

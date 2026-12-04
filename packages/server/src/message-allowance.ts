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
 * @module server/message-allowance How many messages a peer may still
 *   send.
 */

/**
 * How many messages a peer may still send: it earns them at its rate, up to
 * its burst, which it has earned when the allowance starts, and spends one
 * with every message.
 */
export class MessageAllowance {
  /** How many messages are earned a second. */
  readonly #rate: number;
  /** The most messages that may be earned at once. */
  readonly #burst: number;
  /** How many messages are earned and not yet spent. */
  #earned: number;
  /** When the messages earned were last counted. */
  #earnedTime: number;

  /**
   * Starts with the whole burst earned.
   *
   * @param {number} rate - How many messages are earned a second.
   * @param {number} burst - The most messages that may be earned at once.
   */
  constructor(rate: number, burst: number) {
    this.#rate = rate;
    this.#burst = burst;
    this.#earned = burst;
    this.#earnedTime = performance.now();
  }

  /**
   * Spends a message, if one has been earned.
   *
   * @returns {boolean} Whether a message had been earned to spend.
   */
  spend(): boolean {
    const now: number = performance.now();
    this.#earned = Math.min(
      this.#earned + ((now - this.#earnedTime) * this.#rate) / 1000,
      this.#burst,
    );
    this.#earnedTime = now;
    if (this.#earned < 1) {
      return false;
    }
    this.#earned--;
    return true;
  }
}

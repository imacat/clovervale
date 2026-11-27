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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/27
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/full-notice The notice that tells the person at the page
 *   that the village is full, as the game server turns the page away.
 */

import { isGameKey } from './player-input.ts';

/**
 * The notice that the village is full.  Once it opens, it stays open for
 * as long as the page is: no key closes it.  While it is open, it takes
 * every key of the game, so that nothing else on the page does anything
 * with it, and leaves every other key to the browser.
 */
export class FullNotice {
  #isOpen = false;

  /**
   * Whether the notice is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /** Opens the notice, for good. */
  open(): void {
    this.#isOpen = true;
  }

  /**
   * Takes a key pressed, if it is for the notice.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @returns {boolean | null} Whether the notice took the key, which is
   *   then for nothing else on the page, or `null` while it is closed.
   */
  pressKey(code: string): boolean | null {
    return this.#isOpen ? isGameKey(code) : null;
  }
}

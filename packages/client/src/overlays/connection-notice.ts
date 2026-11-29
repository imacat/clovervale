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
 * @module client/overlays/connection-notice The notice that tells the person at
 *   the page that the village is full, as the game server turns the page away,
 *   or that the page has lost its connection and is connecting again.
 */

import { isGameKey } from '../input/player-input.ts';

/**
 * Why the notice is open: `full` while the server has turned the page away
 * for being full, or `lost` while the page has lost its connection and is
 * connecting again.
 */
export type NoticeReason = 'full' | 'lost';

/**
 * The notice of the connection to the game server.  No key closes it.
 * Once it tells the village is full, it stays so for as long as the page
 * is; a notice that the connection is lost closes only once the page is
 * connected again.  While it is open, it takes every key of the game, so
 * that nothing else on the page does anything with it, and leaves every
 * other key to the browser.
 */
export class ConnectionNotice {
  #reason: NoticeReason | null = null;

  /**
   * Whether the notice is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#reason !== null;
  }

  /**
   * Why the notice is open.
   *
   * @returns {NoticeReason | null} The reason, or `null` while it is
   *   closed.
   */
  get reason(): NoticeReason | null {
    return this.#reason;
  }

  /**
   * Opens the notice for a reason, unless it already tells the village is
   * full, which it then goes on telling.
   *
   * @param {NoticeReason} reason - The reason.
   */
  open(reason: NoticeReason): void {
    if (this.#reason !== 'full') {
      this.#reason = reason;
    }
  }

  /**
   * Closes the notice as the page is connected again, unless it tells the
   * village is full, which it then goes on telling.
   */
  close(): void {
    if (this.#reason === 'lost') {
      this.#reason = null;
    }
  }

  /**
   * Takes a key pressed, if it is for the notice.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @returns {boolean | null} Whether the notice took the key, which is
   *   then for nothing else on the page, or `null` while it is closed.
   */
  pressKey(code: string): boolean | null {
    return this.isOpen ? isGameKey(code) : null;
  }
}

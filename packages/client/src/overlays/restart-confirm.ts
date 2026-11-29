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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/28
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/restart-confirm The question that asks the person at
 *   the page whether to leave the journey of its player and start the game over
 *   with a new player.
 */

import { isGameKey } from '../input/player-input.ts';

/** The key that opens the question, and closes it while it is open. */
export const RESTART_KEY = 'KeyR';

/** The keys that answer yes. */
const CONFIRM_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter']);

/** What the question makes of a key. */
export interface RestartResponse {
  /**
   * Whether the question took the key, which is then for nothing else on
   * the page, or `null` for a key it does not take while it is closed.
   */
  readonly isHandled: boolean | null;
  /** Whether the key answered yes, which closes the question. */
  readonly isConfirmed: boolean;
}

/** A key the question does not take while it is closed. */
const PASSED: RestartResponse = { isHandled: null, isConfirmed: false };

/** A key the question takes without answering yes. */
const TAKEN: RestartResponse = { isHandled: true, isConfirmed: false };

/**
 * The question whether to start the game over.
 *
 * The R key opens it.  While it is open, Enter answers yes and closes it,
 * Esc and the R key close it without an answer, and it takes every other
 * key of the game too, so that nothing else on the page does anything with
 * it, and leaves every other key to the browser.  A key held down and
 * repeating neither opens it, nor closes it, nor answers it.
 */
export class RestartConfirm {
  #isOpen = false;

  /**
   * Whether the question is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /** Opens the question. */
  open(): void {
    this.#isOpen = true;
  }

  /** Closes the question without an answer. */
  close(): void {
    this.#isOpen = false;
  }

  /**
   * Answers yes, which closes the question.
   *
   * @returns {boolean} Whether the question was open to answer.
   */
  confirm(): boolean {
    const wasOpen: boolean = this.#isOpen;
    this.#isOpen = false;
    return wasOpen;
  }

  /**
   * Takes a key pressed, if it is for the question.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @param {boolean} [isRepeat] - Whether the key is held down and
   *   repeats; not if left out.
   * @returns {RestartResponse} Whether the question took the key, and
   *   whether the key answered yes.
   */
  pressKey(code: string, isRepeat = false): RestartResponse {
    if (!this.#isOpen) {
      if (code !== RESTART_KEY) {
        return PASSED;
      }
      if (!isRepeat) {
        this.open();
      }
      return TAKEN;
    }
    if (isRepeat) {
      return { isHandled: isGameKey(code), isConfirmed: false };
    }
    if (CONFIRM_KEYS.has(code)) {
      return { isHandled: true, isConfirmed: this.confirm() };
    }
    if (code === 'Escape' || code === RESTART_KEY) {
      this.close();
      return TAKEN;
    }
    return { isHandled: isGameKey(code), isConfirmed: false };
  }
}

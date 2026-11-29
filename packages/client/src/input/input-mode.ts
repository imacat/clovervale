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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/input/input-mode Telling whether the person at the page plays
 *   with a gamepad, as the latest input tells.
 */

/**
 * Where an input comes from: a key, a pointer, as a mouse or a finger, or
 * a gamepad.
 */
export type InputKind = 'keyboard' | 'pointer' | 'gamepad';

/**
 * Whether the person at the page plays with a gamepad: from the latest
 * input on a gamepad until the next on the keyboard or a pointer.  A
 * gamepad that is merely connected does not count.
 */
export class InputMode {
  /** Whether the latest input came from a gamepad. */
  #isPad = false;

  /**
   * Tells whether the person at the page plays with a gamepad now.
   *
   * @returns {boolean} Whether the latest input came from a gamepad, which
   *   it did not before any input.
   */
  get isPad(): boolean {
    return this.#isPad;
  }

  /**
   * Takes note of an input.
   *
   * @param {InputKind} kind - Where the input comes from.
   * @returns {boolean} Whether {@link InputMode.isPad} has changed by it.
   */
  notice(kind: InputKind): boolean {
    const isPad: boolean = kind === 'gamepad';
    if (isPad === this.#isPad) {
      return false;
    }
    this.#isPad = isPad;
    return true;
  }
}

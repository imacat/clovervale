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
 *   with a gamepad, and whether the page is used by touch, as the latest
 *   input tells.
 */

import { noticePointerType } from './touch-controls.ts';

/**
 * Where an input comes from: a key, a pointer, as a mouse or a finger, or
 * a gamepad.
 */
export type InputKind = 'keyboard' | 'pointer' | 'gamepad';

/**
 * Whether the person at the page plays with a gamepad: from the latest
 * input on a gamepad until the next on the keyboard or a pointer.  A
 * gamepad that is merely connected does not count.  Also whether the page
 * is used by touch, judged by the latest pointer pressed, following
 * {@link noticePointerType}.
 */
export class InputMode {
  /** Whether the latest input came from a gamepad. */
  #isPad = false;
  /** Whether the page is used by touch. */
  #isTouch: boolean;

  /**
   * Starts with no gamepad in use, and with the page used by touch or not
   * as given.
   *
   * @param {boolean} isTouch - Whether the page is used by touch from the
   *   start.
   */
  constructor(isTouch: boolean) {
    this.#isTouch = isTouch;
  }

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
   * Tells whether the page is used by touch now.
   *
   * @returns {boolean} Whether it is: from a touch until the next press of
   *   a mouse, or as it was at the start before either.
   */
  get isTouch(): boolean {
    return this.#isTouch;
  }

  /**
   * Takes note of an input.
   *
   * @param {InputKind} kind - Where the input comes from.
   * @param {string} pointerType - The type of the pointer pressed, as in a
   *   pointer event, or an empty string for an input that is not a pointer
   *   press, which leaves whether the page is used by touch as it was.
   * @returns {boolean} Whether {@link InputMode.isPad} or
   *   {@link InputMode.isTouch} has changed by it.
   */
  notice(kind: InputKind, pointerType = ''): boolean {
    const isPad: boolean = kind === 'gamepad';
    const isTouch: boolean = noticePointerType(this.#isTouch, pointerType);
    if (isPad === this.#isPad && isTouch === this.#isTouch) {
      return false;
    }
    this.#isPad = isPad;
    this.#isTouch = isTouch;
    return true;
  }
}

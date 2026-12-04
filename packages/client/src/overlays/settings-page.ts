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
 * @module client/overlays/settings-page The sheets and the boxes the
 *   settings menu leads to, which go back to the menu once they are left.
 */

import type { InputSource } from '../input/input-device.ts';

/**
 * A sheet or a box the settings menu leads to, which goes back to the menu
 * once it is left.
 */
export interface SettingsPage {
  /**
   * Opens it, unless a sheet or a box before it is open.  Once the person
   * at the page leaves it, it goes back to where it was opened from; closed
   * otherwise, as by something that opens before it, it does not.
   *
   * @param {() => void} comeBack - Goes back to where it was opened from,
   *   called once it is left.
   * @param {InputSource} source - The kind of device that opened it.
   */
  readonly open: (comeBack: () => void, source: InputSource) => void;
}

/**
 * The way back from a sheet or a box to where it was opened from, which is
 * taken at most once.
 */
export class WayBack {
  /**
   * What goes back to where the sheet or the box was opened from, or `null`
   * if there is nowhere to go back to.
   */
  #comeBack: (() => void) | null = null;

  /**
   * Keeps the way back, as the sheet or the box opens.
   *
   * @param {() => void} comeBack - Goes back to where it was opened from.
   */
  keep(comeBack: () => void): void {
    this.#comeBack = comeBack;
  }

  /**
   * Forgets the way back, as the sheet or the box closes otherwise than by
   * being left.
   */
  forget(): void {
    this.#comeBack = null;
  }

  /**
   * Goes back to where the sheet or the box was opened from, if anywhere,
   * and forgets the way back.
   */
  follow(): void {
    const comeBack: (() => void) | null = this.#comeBack;
    this.#comeBack = null;
    comeBack?.();
  }
}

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/29
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/connection-notice-controller The notice of the
 *   connection over play, with what shows it on the page.
 */

import type { GameCommand } from '../input/input-device.ts';
import type { NoticeReason } from '../netcode/reconnection.ts';
import type { Translator } from '../words/translator.ts';
import { ConnectionNotice } from './connection-notice.ts';
import { createConnectionNoticeView } from './connection-notice-view.ts';
import type { ConnectionNoticeView } from './connection-notice-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';

/**
 * The notice of the connection over play, which comes before everything
 * else over play and which nothing on the page closes.
 */
export class ConnectionNoticeController implements Overlay {
  /** What the buttons of the gamepads do while the notice is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The notice. */
  readonly #notice = new ConnectionNotice();
  /** What shows the notice on the page. */
  readonly #view: ConnectionNoticeView;
  /** What the notice opens among the others by. */
  readonly #host: OverlayHost;

  /**
   * Shows the notice on the page, closed.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   */
  constructor(parent: HTMLElement, translator: Translator, host: OverlayHost) {
    this.#host = host;
    this.#view = createConnectionNoticeView(parent, translator, this.#notice);
  }

  /**
   * Tells whether the notice is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#notice.isOpen;
  }

  /**
   * Carries out a command for the notice: while it is open, it takes every
   * key of the game, Esc included, without closing, and leaves every other
   * key to the browser.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   while the notice is closed.
   */
  pressKey({ code }: GameCommand): boolean | null {
    return this.#notice.pressKey(code);
  }

  /** Leaves the notice as it is: nothing closes it. */
  close(): void {
    // Nothing over play comes before the notice to close it.
  }

  /** Shows the notice as it is now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Opens the notice for a reason, closing everything else over play and
   * holding the controls of play, or closes it as the page is connected
   * again, as {@link ConnectionNotice.open} and
   * {@link ConnectionNotice.close} tell.
   *
   * @param {NoticeReason | null} reason - Why the notice opens, or `null`
   *   to close it.
   */
  show(reason: NoticeReason | null): void {
    if (reason === null) {
      this.#notice.close();
    } else {
      this.#notice.open(reason);
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
  }
}

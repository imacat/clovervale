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
 * @module client/overlays/chat-controller The box a line is typed in for the
 *   player of the page to say, over play, with what shows it on the page.
 */

import type { Translator } from '../words/translator.ts';
import { ChatBox } from './chat-box.ts';
import type { ChatKey, ChatResponse } from './chat-box.ts';
import { createChatView } from './chat-view.ts';
import type { ChatView } from './chat-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import type { OnScreenButton } from './view-elements.ts';

/** The box a line is typed in for the player of the page to say. */
export class ChatController implements Overlay, OnScreenButton {
  /** What the buttons of the gamepads do while the box is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The box. */
  readonly #box = new ChatBox();
  /** What shows the box on the page. */
  readonly #view: ChatView;
  /** What the box opens among the others by. */
  readonly #host: OverlayHost;
  /** Tells whether the page has a player. */
  readonly #hasPlayer: () => boolean;
  /** Has the player of the page say a line. */
  readonly #sayLine: (line: string) => void;

  /**
   * Shows the box on the page, closed, with its button.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {(line: string) => void} sayLine - Has the player of the page
   *   say a line.
   * @param {() => boolean} hasPlayer - Tells whether the page has a player.
   * @param {() => boolean} isOffered - Tells whether the button of the box
   *   is shown.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    sayLine: (line: string) => void,
    hasPlayer: () => boolean,
    isOffered: () => boolean,
  ) {
    this.#host = host;
    this.#hasPlayer = hasPlayer;
    this.#sayLine = sayLine;
    this.#view = createChatView(
      parent,
      translator,
      this.#box,
      {
        clickButton: () => {
          this.#clickButton();
        },
        send: (text: string) => {
          this.#finish(this.#box.send(text));
        },
        cancel: () => {
          this.#box.close();
          this.#finish(null);
        },
        pressKey: (pressed: ChatKey, text: string): boolean => {
          const response: ChatResponse = this.#box.pressKey(pressed, text);
          if (response.isHandled !== true) {
            return false;
          }
          this.#finish(response.line);
          return true;
        },
        leave: () => {
          this.dismiss();
        },
      },
      isOffered,
    );
  }

  /**
   * Tells whether the box is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#box.isOpen;
  }

  /**
   * Carries out a command for the box, as {@link ChatBox.pressCommand}
   * tells: while a line is typed, every key is for the box, the browser and
   * the input method alone.
   *
   * @returns {boolean | null} `false` while the box is open, so that the
   *   game takes no key, or `null` while it is closed.
   */
  pressKey(): boolean | null {
    return this.#box.pressCommand();
  }

  /** Closes the box without sending, without showing it closed. */
  close(): void {
    this.#box.close();
  }

  /** Shows the box and its button as they are now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Shows or hides the button of the box as it is offered now, and shows
   * the box as it is now.
   */
  renderButton(): void {
    this.#view.render();
  }

  /**
   * Tells whether the box can be opened now: while the page has a player,
   * and no sheet or box before it is open.
   *
   * @returns {boolean} Whether it can.
   */
  canOpen(): boolean {
    return this.#hasPlayer() && this.#host.canOpen(this);
  }

  /**
   * Opens the box, if it can be opened, and holds the controls of play, so
   * that the player stands still while a line is typed.
   */
  open(): void {
    if (!this.canOpen()) {
      return;
    }
    this.#host.holdPlayUnder(this);
    this.#box.open();
    this.#view.render();
  }

  /** Closes the box without sending, if it is open, and shows it closed. */
  dismiss(): void {
    this.#box.close();
    this.#view.render();
  }

  /**
   * Shows the box closed and has the player say the line sent, if any.
   *
   * @param {string | null} line - The line sent, or `null` if none.
   */
  #finish(line: string | null): void {
    this.#view.render();
    if (line !== null) {
      this.#sayLine(line);
    }
  }

  /**
   * Opens the box if it is closed, and closes it without sending if open,
   * as a click on its button does.
   */
  #clickButton(): void {
    if (this.#box.isOpen) {
      this.dismiss();
    } else {
      this.open();
    }
  }
}

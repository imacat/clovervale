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
 * @module client/overlays/restart-controller The question whether to start
 *   the game over, asked over play, with what shows it on the page.
 */

import type { GameCommand } from '../input/input-device.ts';
import type { Translator } from '../words/translator.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import { RestartConfirm } from './restart-confirm.ts';
import type { RestartResponse } from './restart-confirm.ts';
import { createRestartView } from './restart-view.ts';
import type { RestartView } from './restart-view.ts';

/** The question whether to start the game over, over play. */
export class RestartController implements Overlay {
  /** What the buttons of the gamepads do while the question is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The question. */
  readonly #question = new RestartConfirm();
  /** What shows the question on the page. */
  readonly #view: RestartView;
  /** What the question opens among the others by. */
  readonly #host: OverlayHost;
  /** Starts the game over, with a new player. */
  readonly #restart: () => void;

  /**
   * Shows the question on the page, closed, with its button.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {() => void} restart - Starts the game over, with a new player,
   *   called once the question is answered yes.
   * @param {() => boolean} isOffered - Tells whether the button of the
   *   question is shown.
   * @param {() => boolean} isPad - Tells whether the label of the button
   *   tells of the button of the gamepad rather than the key.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    restart: () => void,
    isOffered: () => boolean,
    isPad: () => boolean,
  ) {
    this.#host = host;
    this.#restart = restart;
    this.#view = createRestartView(
      parent,
      translator,
      this.#question,
      {
        clickButton: () => {
          this.#clickButton();
        },
        confirm: () => {
          this.#confirm();
        },
        cancel: () => {
          this.#question.close();
          this.#view.render();
        },
      },
      isOffered,
      isPad,
    );
  }

  /**
   * Tells whether the question is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#question.isOpen;
  }

  /**
   * Carries out a command for the question, as
   * {@link RestartConfirm.pressKey} tells: the R key opens it, closing the
   * bag, and while it is open, Enter starts the game over.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   for a command other than R while the question is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const wasOpen: boolean = this.#question.isOpen;
    const response: RestartResponse = this.#question.pressKey(code, isRepeat);
    if (response.isHandled === null) {
      return null;
    }
    if (this.#question.isOpen && !wasOpen) {
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
    if (response.isConfirmed) {
      this.#restart();
    }
    return response.isHandled;
  }

  /** Closes the question, if it is open, without showing it closed. */
  close(): void {
    this.#question.close();
  }

  /** Shows the question and its button as they are now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Opens the question, as a click on its button does, unless a sheet or a
   * box before it is open, closing what is open after it and holding the
   * controls of play.
   */
  #clickButton(): void {
    if (this.#question.isOpen || !this.#host.canOpen(this)) {
      return;
    }
    this.#question.open();
    this.#host.holdPlayUnder(this);
    this.#view.render();
  }

  /**
   * Answers the question yes, as a click on its button that does so does,
   * and starts the game over.
   */
  #confirm(): void {
    const isConfirmed: boolean = this.#question.confirm();
    this.#view.render();
    if (isConfirmed) {
      this.#restart();
    }
  }
}

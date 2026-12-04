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
 * @module client/overlays/ending-controller The sheet of the ending and the
 *   credits of the game over play, with what shows it on the page.
 */

import type { GameCommand } from '../input/input-device.ts';
import type { Translator } from '../words/translator.ts';
import { EndingSheet, EndingWatch, ROLL_DURATION } from './ending-sheet.ts';
import type { EndingResponse } from './ending-sheet.ts';
import { createEndingView, prefersReducedMotion } from './ending-view.ts';
import type { EndingView } from './ending-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';

/** The sheet of the ending and the credits of the game, over play. */
export class EndingController implements Overlay {
  /** What the buttons of the gamepads do while the sheet is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The sheet. */
  readonly #sheet = new EndingSheet();
  /** What tells when the sheet opens by itself. */
  readonly #watch = new EndingWatch();
  /** What shows the sheet on the page. */
  readonly #view: EndingView;
  /** What the sheet opens among the others by. */
  readonly #host: OverlayHost;
  /** Tells the server the player has seen the ending through. */
  readonly #noteSeen: () => void;
  /** Whether the sheet is open as a preview, which the server is not told. */
  #isPreview = false;

  /**
   * Shows the sheet on the page, closed.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {() => void} noteSeen - Tells the server the player has seen
   *   the ending through, called once the sheet rolls up for good after
   *   the credits.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    noteSeen: () => void,
  ) {
    this.#host = host;
    this.#noteSeen = noteSeen;
    this.#view = createEndingView(parent, translator, this.#sheet, {
      advance: () => {
        this.#sheet.advance(performance.now());
        this.#view.render();
      },
    });
  }

  /**
   * Tells whether the sheet is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#sheet.isOpen;
  }

  /**
   * Carries out a command for the sheet, as {@link EndingSheet.pressKey}
   * tells: the sheet, which comes over the help sheet and the bag, which
   * are closed while it is open, takes every key of the game, and leaves
   * every other key to the browser.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   while the sheet is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const reply: EndingResponse = this.#sheet.pressKey(
      code,
      performance.now(),
      isRepeat,
    );
    if (reply.isHandled === null) {
      return null;
    }
    if (reply.scroll !== 0) {
      this.#view.scroll(reply.scroll);
    }
    this.#view.render();
    return reply.isHandled;
  }

  /** Closes the sheet, if it is open, without showing it closed. */
  close(): void {
    this.#sheet.close();
  }

  /**
   * Forgets that the sheet has opened with the ending, as the page
   * disconnects, so that it opens with it again once the server tells the
   * player of a later connection has reached the end of the story.
   */
  forget(): void {
    this.#watch.forget();
  }

  /** Shows the sheet as it is now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Shows the sheet as it unrolls and rolls up, and opens it with the
   * ending once {@link EndingWatch} tells it is to, closing the help sheet
   * and the bag and holding the controls of play.  It unrolls, unless the
   * person at the page asks for little motion.  Once it rolls up for good
   * after the credits, the server is told the player has seen the ending
   * through, unless it was opened as a preview.
   *
   * @param {boolean} isEndingReached - Whether the server has told that the
   *   player of the page has reached the end of the story.
   * @param {boolean} isEndingSeen - Whether the server has told that the
   *   player of the page has seen the ending through.
   * @param {boolean} isInDialogue - Whether the player is in a dialogue.
   * @returns {boolean} Whether the sheet has opened now.
   */
  update(
    isEndingReached: boolean,
    isEndingSeen: boolean,
    isInDialogue: boolean,
  ): boolean {
    const wasOpen: boolean = this.#sheet.isOpen;
    if (this.#sheet.update(performance.now())) {
      this.#view.render();
    }
    if (wasOpen && !this.#sheet.isOpen && !this.#isPreview) {
      this.#noteSeen();
    }
    if (!this.#watch.notice(isEndingReached, isInDialogue, isEndingSeen)) {
      return false;
    }
    this.#open();
    return true;
  }

  /**
   * Opens the sheet with the ending from the start, as it opens on reaching
   * the end of the story, for the owner to preview: the server is not told
   * once it rolls up for good, and nothing changes once it has.  Nothing
   * opens while the sheet is already open, or while a sheet or a box before
   * it, such as a dialogue, is open.
   */
  preview(): void {
    if (this.#sheet.isOpen) {
      return;
    }
    const isOpened: boolean | null = this.#host.openBy(this, () => {
      this.#unroll();
      return true;
    });
    if (isOpened !== null) {
      this.#isPreview = true;
    }
  }

  /**
   * Opens the sheet, closing what is open after it, and holds the controls
   * of play.  It unrolls, unless the person at the page asks for little
   * motion.  It opens even while a sheet or a box before it is open, as the
   * story tells it to.
   */
  #open(): void {
    this.#unroll();
    this.#host.holdPlayUnder(this);
    this.#view.render();
  }

  /**
   * Opens the sheet, not as a preview.  It unrolls, unless the person at
   * the page asks for little motion.
   */
  #unroll(): void {
    this.#isPreview = false;
    this.#sheet.rollDuration = prefersReducedMotion() ? 0 : ROLL_DURATION;
    this.#sheet.open(performance.now());
  }
}

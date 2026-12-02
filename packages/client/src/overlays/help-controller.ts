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
 * @module client/overlays/help-controller The help sheet that tells the
 *   controls of the game over play, with what shows it on the page.
 */

import type { GameCommand, InputSource } from '../input/input-device.ts';
import type { PageStorage } from '../page/page-storage.ts';
import type { Translator } from '../words/translator.ts';
import {
  GAMEPAD_PAGE,
  HelpSheet,
  KEYBOARD_PAGE,
  TOUCH_PAGE,
  openHelpOnFirstVisit,
} from './help-sheet.ts';
import { createHelpView } from './help-view.ts';
import type { HelpView } from './help-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';

/**
 * The page of the help sheet that tells the controls of each kind of
 * device, which the help sheet opens at as the device opens it.
 */
const HELP_PAGES: Readonly<Record<InputSource, number>> = {
  keyboard: KEYBOARD_PAGE,
  gamepad: GAMEPAD_PAGE,
  touch: TOUCH_PAGE,
};

/** The help sheet that tells the controls of the game, over play. */
export class HelpController implements Overlay {
  /** What the buttons of the gamepads do while the sheet is open. */
  readonly padScreen: Overlay['padScreen'] = 'help';
  /** The sheet. */
  readonly #sheet = new HelpSheet();
  /** What shows the sheet on the page. */
  readonly #view: HelpView;
  /** What the sheet opens among the others by. */
  readonly #host: OverlayHost;
  /**
   * What is called once the sheet, opened from somewhere to come back to,
   * is left, or `null` if there is nowhere to come back to.
   */
  #comeBack: (() => void) | null = null;

  /**
   * Shows the sheet on the page, open on the first visit with the welcome
   * to the game, which moves on to the page of touch on a touch device.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {() => boolean} isTouch - Tells whether the page is shown on a
   *   touch device.
   * @param {() => boolean} isPad - Tells whether the page is played with a
   *   gamepad.
   * @param {PageStorage | null} storage - Where the browser lets the page
   *   remember whether the sheet has been opened before.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    isTouch: () => boolean,
    isPad: () => boolean,
    storage: PageStorage | null,
  ) {
    this.#host = host;
    this.#view = createHelpView(
      parent,
      translator,
      this.#sheet,
      {
        close: () => {
          this.#sheet.close();
          this.#view.render();
          this.#leave();
        },
        moveOn: () => {
          this.#sheet.moveOn();
          this.#view.render();
        },
        turn: (steps: number) => {
          this.#sheet.turnToPage(this.#sheet.page + steps);
          this.#view.render();
        },
      },
      isTouch,
      isPad,
    );
    openHelpOnFirstVisit(
      this.#sheet,
      storage,
      isTouch() ? TOUCH_PAGE : KEYBOARD_PAGE,
    );
    this.#view.render();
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
   * Carries out a command for the sheet, as {@link HelpSheet.pressKey}
   * tells: while it is open, it takes every key of the game, and leaves
   * every other key to the browser.  While it shows the welcome, any
   * command moves on to its pages.  A sheet opened from somewhere to come
   * back to goes back there once a key closes it.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   while the sheet is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const isTaken: boolean | null = this.#sheet.pressKey(code, isRepeat);
    if (isTaken === null) {
      return null;
    }
    this.#view.render();
    // Read afresh, as the key may have closed the sheet.
    if (!this.isOpen()) {
      this.#leave();
    }
    return isTaken;
  }

  /**
   * Closes the sheet, if it is open, without showing it closed, and without
   * going back to where it was opened from.
   */
  close(): void {
    this.#sheet.close();
    this.#comeBack = null;
  }

  /** Shows the sheet as it is now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Has the sheet offer the credits of the game from now on, on a page of
   * their own, and shows it so.
   */
  offerCredits(): void {
    if (this.#sheet.hasCredits) {
      return;
    }
    this.#sheet.hasCredits = true;
    this.#view.render();
  }

  /**
   * Opens the sheet, unless a sheet or a box before it is open, at the page
   * that tells the controls of a kind of device, closing what is open after
   * it and holding the controls of play.  Once the person at the page
   * leaves the sheet, by a key, its cross or the button at its foot, it
   * goes back to where it was opened from; closed otherwise, as by
   * something that opens before it, it does not.
   *
   * @param {InputSource} source - The kind of device.
   * @param {() => void} comeBack - Goes back to where the sheet was opened
   *   from, called once the sheet is left.
   */
  open(source: InputSource, comeBack: () => void): void {
    if (!this.#host.canOpen(this)) {
      return;
    }
    this.#sheet.open(HELP_PAGES[source]);
    this.#host.holdPlayUnder(this);
    this.#view.render();
    this.#comeBack = comeBack;
  }

  /** Goes back to where the sheet was opened from, if anywhere, once. */
  #leave(): void {
    const comeBack: (() => void) | null = this.#comeBack;
    this.#comeBack = null;
    comeBack?.();
  }
}

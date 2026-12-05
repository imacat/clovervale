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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/look-controller The picker of the look of the
 *   player of the page, over play, with what shows it on the page.
 */

import type { PlayerState } from '@clovervale/shared';

import type { GameCommand } from '../input/input-device.ts';
import type { Translator } from '../words/translator.ts';
import { LookPicker } from './look-picker.ts';
import type { LookAction, LookResponse } from './look-picker.ts';
import { createLookView } from './look-view.ts';
import type { LookView } from './look-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import { WayBack } from './settings-page.ts';
import type { SettingsPage } from './settings-page.ts';
import type { DeviceCues, DeviceHintView } from './view-elements.ts';

/** What the picker of the look acts on outside itself. */
export interface LookHooks {
  /**
   * Tells the look the player of the page has, as the server last told.
   *
   * @returns {number | null} The number of the appearance, or `null` while
   *   the server has not told it.
   */
  readonly readLook: () => number | null;
  /**
   * Has the player of the page take on a look, for every player to see.
   *
   * @param {number} appearance - The number of the appearance, from 1.
   */
  readonly chooseLook: (appearance: number) => void;
}

/** The picker of the look of the player of the page, over play. */
export class LookController implements Overlay, SettingsPage, DeviceHintView {
  /** What the buttons of the gamepads do while the picker is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The picker. */
  readonly #picker = new LookPicker();
  /** What shows the picker on the page. */
  readonly #view: LookView;
  /** What the picker opens among the others by. */
  readonly #host: OverlayHost;
  /** What the picker acts on outside itself. */
  readonly #hooks: LookHooks;
  /** The way back to where the picker was opened from, once it is canceled. */
  readonly #wayBack = new WayBack();

  /**
   * Shows the picker on the page, closed.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {LookHooks} hooks - What it acts on outside itself.
   * @param {DeviceCues} cues - Tell whether the page is shown on a touch
   *   device, and whether it is played with a gamepad.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    hooks: LookHooks,
    cues: DeviceCues,
  ) {
    this.#host = host;
    this.#hooks = hooks;
    this.#view = createLookView(
      parent,
      translator,
      this.#picker,
      {
        turn: (steps: number) => {
          this.#picker.turn(steps);
          this.#view.render();
        },
        confirm: () => {
          this.#carryOut('confirm');
        },
        cancel: () => {
          this.#carryOut('cancel');
        },
      },
      cues.isTouch,
      cues.isPad,
    );
  }

  /**
   * Tells whether the picker is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#picker.isOpen;
  }

  /**
   * Carries out a command for the picker, as {@link LookPicker.pressKey}
   * tells: while it is open, the left and right arrows turn the look,
   * Enter confirms it, which has the player take it on, and Esc cancels,
   * which goes back to where the picker was opened from.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   while the picker is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const response: LookResponse = this.#picker.pressKey(code, isRepeat);
    if (response.isHandled === null) {
      return null;
    }
    if (response.action === null) {
      this.#view.render();
    } else {
      this.#carryOut(response.action);
    }
    return response.isHandled;
  }

  /**
   * Closes the picker, if it is open, without showing it closed, back to
   * the look the player had, and without going back to where it was opened
   * from.
   */
  close(): void {
    this.#picker.cancel();
    this.#wayBack.forget();
  }

  /** Shows the picker as it is now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Opens the picker at the look the player of the page has, unless a sheet
   * or a box before it is open or the server has not told the look.  Opening
   * it closes what is open after it and holds the controls of play.  Once
   * the picker is canceled, by Esc or its button, it goes back to where it
   * was opened from, and so it does at once if it cannot open for want of a
   * look; confirmed, or closed otherwise, as by something that opens before
   * it, it does not.
   *
   * @param {() => void} comeBack - Goes back to where the picker was opened
   *   from, called once it is canceled.
   */
  open(comeBack: () => void): void {
    const isOpened: boolean | null = this.#host.openBy(this, () => {
      const appearance: number | null = this.#hooks.readLook();
      if (appearance === null) {
        comeBack();
        return null;
      }
      this.#picker.open(appearance);
      return true;
    });
    if (isOpened !== null) {
      this.#wayBack.keep(comeBack);
    }
  }

  /**
   * Shows the player of the page among the players in the look the picker
   * shows, as {@link LookPicker.dress} tells.
   *
   * @param {readonly PlayerState[]} players - The players, as they are to
   *   be shown.
   * @param {number | null} ownId - The identifier of the player of the
   *   page, or `null` while the server has not told it.
   * @param {number} now - The time of the page, in milliseconds.
   * @returns {readonly PlayerState[]} The players as they are shown.
   */
  dress(
    players: readonly PlayerState[],
    ownId: number | null,
    now: number,
  ): readonly PlayerState[] {
    return this.#picker.dress(players, ownId, now);
  }

  /**
   * Confirms the look shown, which has the player take it on if it is
   * another, or cancels, which goes back to where the picker was opened
   * from, if anywhere, once.
   *
   * @param {LookAction} action - Whether to confirm or to cancel.
   */
  #carryOut(action: LookAction): void {
    if (action === 'confirm') {
      this.#wayBack.forget();
      const chosen: number | null = this.#picker.confirm(performance.now());
      this.#view.render();
      if (chosen !== null) {
        this.#hooks.chooseLook(chosen);
      }
      return;
    }
    this.#picker.cancel();
    this.#view.render();
    this.#wayBack.follow();
  }
}

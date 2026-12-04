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
 * @module client/overlays/dialogue-controller The dialogue the player of the
 *   page is in, over play, with what shows it on the page.
 */

import type { DialogueView, PlayerInput, VillagerId } from '@clovervale/shared';

import type { GameCommand } from '../input/input-device.ts';
import type { Translator } from '../words/translator.ts';
import { DialogueBox } from './dialogue-box.ts';
import type { DialogueRequest, DialogueResponse } from './dialogue-box.ts';
import { createDialogueView } from './dialogue-view.ts';
import type { DialogueBoxView, DialogueShown } from './dialogue-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import type { DeviceCues, DeviceHintView } from './view-elements.ts';

/** The dialogue the player of the page is in, over play. */
export class DialogueController implements Overlay, DeviceHintView {
  /** What the buttons of the gamepads do while the box is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The dialogue, and the reply chosen. */
  readonly #box = new DialogueBox();
  /** What shows the dialogue box on the page. */
  readonly #view: DialogueBoxView;
  /** What the dialogue box opens among the others by. */
  readonly #host: OverlayHost;
  /** Gives the player of the page an input. */
  readonly #sendInput: (input: PlayerInput) => boolean;
  /** The villagers who have told the player who they are, as last shown. */
  #acquaintances: readonly VillagerId[] = [];

  /**
   * Shows the dialogue box on the page, closed.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {(input: PlayerInput) => boolean} sendInput - Gives the player
   *   of the page an input.
   * @param {DeviceCues} cues - Tell whether the page is shown on a touch
   *   device, and whether it is played with a gamepad.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    sendInput: (input: PlayerInput) => boolean,
    cues: DeviceCues,
  ) {
    this.#host = host;
    this.#sendInput = sendInput;
    this.#view = createDialogueView(
      parent,
      translator,
      this.#box,
      {
        clickReply: (index: number) => {
          const request: DialogueRequest | null = this.#box.clickReply(index);
          if (request !== null) {
            sendInput(request);
          }
          this.#view.render();
        },
      },
      cues.isTouch,
      cues.isPad,
    );
  }

  /**
   * Tells whether the player of the page is in a dialogue.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#box.isOpen;
  }

  /**
   * Carries out a command for the dialogue box, as
   * {@link DialogueBox.pressKey} tells: the box takes every key of the game
   * while it is open, so that the player neither moves nor does anything
   * else, and leaves every other key to the browser.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   while the box is closed.
   */
  pressKey({ code }: GameCommand): boolean | null {
    const answer: DialogueResponse = this.#box.pressKey(code);
    if (answer.isHandled === null) {
      return null;
    }
    if (answer.request !== null) {
      this.#sendInput(answer.request);
    }
    this.#view.render();
    return answer.isHandled;
  }

  /**
   * Closes the dialogue box without showing it closed.  Only the server
   * ends a dialogue, which nothing over play comes before.
   */
  close(): void {
    this.#box.noticeDialogue(null);
  }

  /** Shows the dialogue box as it is now. */
  render(): void {
    this.#view.render();
  }

  /**
   * Describes the dialogue box as it is shown, for looking at.
   *
   * @returns {DialogueShown | null} What it shows, or `null` while it is
   *   closed.
   */
  describe(): DialogueShown | null {
    return this.#view.describe();
  }

  /**
   * Shows the dialogue the player of the page is in, as the server tells,
   * with the villagers called by the names they go by once they have told
   * the player who they are.  As a dialogue opens, what is open after the
   * box closes, and the controls of play are held.
   *
   * @param {DialogueView | null} dialogue - The dialogue, or `null` while
   *   the player is in none.
   * @param {readonly VillagerId[]} known - The villagers who have told the
   *   player who they are.
   * @returns {boolean} Whether a dialogue has opened now.
   */
  show(dialogue: DialogueView | null, known: readonly VillagerId[]): boolean {
    const wasOpen: boolean = this.#box.isOpen;
    const isSame: boolean =
      JSON.stringify(dialogue) === JSON.stringify(this.#box.dialogue) &&
      JSON.stringify(known) === JSON.stringify(this.#acquaintances);
    if (!isSame) {
      this.#acquaintances = [...known];
      this.#box.noticeDialogue(dialogue);
      this.#view.show(this.#acquaintances);
    }
    if (!this.#box.isOpen || wasOpen) {
      return false;
    }
    this.#host.holdPlayUnder(this);
    return true;
  }
}

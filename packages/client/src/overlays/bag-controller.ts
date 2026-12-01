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
 * @module client/overlays/bag-controller The bag of the player of the page
 *   over play, with what shows it on the page.
 */

import type { ItemKindId } from '@clovervale/shared';

import type { GameCommand } from '../input/input-device.ts';
import { findKeyCommand } from '../input/player-input.ts';
import type { Translator } from '../words/translator.ts';
import { createBagView } from './bag-view.ts';
import type { BagView } from './bag-view.ts';
import { InventoryBag } from './inventory-bag.ts';
import type { BagResponse, ItemRequest } from './inventory-bag.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';

/** The bag of the player of the page, over play. */
export class BagController implements Overlay {
  /** What the buttons of the gamepads do while the bag is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The bag, which the person at the page opens. */
  readonly #bag = new InventoryBag();
  /** What shows the bag on the page. */
  readonly #view: BagView;
  /** What the bag opens among the others by. */
  readonly #host: OverlayHost;
  /** Carries out an action chosen in the menu of an item. */
  readonly #carryOut: (request: ItemRequest) => void;

  /**
   * Shows the bag on the page, closed.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {(request: ItemRequest) => void} carryOut - Carries out an action
   *   chosen in the menu of an item.
   * @param {() => boolean} isTouch - Tells whether the page is shown on a
   *   touch device.
   * @param {() => boolean} isPad - Tells whether the page is played with a
   *   gamepad.
   * @param {() => boolean} isOffered - Tells whether the icon of the bag is
   *   shown.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    carryOut: (request: ItemRequest) => void,
    isTouch: () => boolean,
    isPad: () => boolean,
    isOffered: () => boolean,
  ) {
    this.#host = host;
    this.#carryOut = carryOut;
    this.#view = createBagView(
      parent,
      translator,
      this.#bag,
      carryOut,
      () => {
        this.#clickIcon();
      },
      isTouch,
      isPad,
      isOffered,
    );
  }

  /**
   * Tells whether the bag is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#bag.isOpen;
  }

  /**
   * Carries out a command for the bag, so that while it is open the arrow
   * keys, Enter and Esc do nothing else, and the keys of play do nothing
   * at all.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   for a command the bag does not take while it is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const wasOpen: boolean = this.#bag.isOpen;
    const response: BagResponse =
      isRepeat && code === 'KeyI'
        ? { isHandled: true, request: null }
        : this.#bag.pressKey(code);
    if (response.isHandled) {
      if (response.request !== null) {
        this.#carryOut(response.request);
      }
      if (this.#bag.isOpen && !wasOpen) {
        this.#host.holdPlayUnder(this);
      }
      this.#view.render();
      return true;
    }
    return this.#bag.isOpen ? findKeyCommand(code) !== null : null;
  }

  /** Closes the bag, if it is open, without showing it closed. */
  close(): void {
    if (this.#bag.isOpen) {
      this.#bag.clickIcon();
    }
  }

  /** Shows the bag as it is now. */
  render(): void {
    this.#view.render();
  }

  /** Shows or hides the icon of the bag as it is offered now. */
  renderIcon(): void {
    this.#view.renderIcon();
  }

  /**
   * Shows what the player of the page carries in the bag, with its health
   * and its silver coins.
   *
   * @param {(readonly ItemKindId[]) | null} inventory - What it carries, or
   *   `null` while the server has not told it.
   * @param {number} health - Its health.
   * @param {number} [silver] - Its silver coins, none if left out.
   */
  show(
    inventory: readonly ItemKindId[] | null,
    health: number,
    silver?: number,
  ): void {
    this.#view.show(inventory, health, silver);
  }

  /**
   * Opens the bag if it is closed, and closes it if open, as a click on its
   * icon does, unless a sheet or a box before it is open over the icon.
   */
  #clickIcon(): void {
    if (!this.#host.canOpen(this)) {
      return;
    }
    this.#bag.clickIcon();
    if (this.#bag.isOpen) {
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
  }
}

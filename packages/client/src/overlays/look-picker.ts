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
 * @module client/overlays/look-picker Choosing the look of the player of the
 *   page, previewed on the page alone until it is confirmed.
 */

import { APPEARANCE_COUNT } from '@clovervale/shared';
import type { PlayerState } from '@clovervale/shared';

import { isGameKey } from '../input/player-input.ts';

/**
 * The longest the page shows the player of the page in a look confirmed
 * before the server tells it has taken it on, in milliseconds.
 */
export const LOOK_HOLD = 2000;

/** The keys that confirm the look shown. */
const CONFIRM_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter']);

/** The steps the side arrows turn the look by. */
const SIDE_STEPS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

/** What a key asks of the picker beyond turning the look. */
export type LookAction = 'confirm' | 'cancel';

/** What the picker makes of a key. */
export interface LookResponse {
  /**
   * Whether the picker took the key, which is then for nothing else on the
   * page, or `null` for a key it does not take while it is closed.
   */
  readonly isHandled: boolean | null;
  /**
   * Whether the key asks to confirm the look shown or to cancel, or `null`
   * if neither.
   */
  readonly action: LookAction | null;
}

/** A key the picker does not take while it is closed. */
const PASSED: LookResponse = { isHandled: null, action: null };

/** A key the picker takes without asking anything more. */
const TAKEN: LookResponse = { isHandled: true, action: null };

/** A look confirmed, which the server is yet to tell. */
interface HeldLook {
  /** The number of the appearance. */
  readonly appearance: number;
  /** The time it is shown until at the latest, in milliseconds. */
  readonly until: number;
}

/**
 * The picker of the look of the player of the page, which shows the player
 * in the look it turns to on the page alone, while it is open.
 *
 * It opens only when told, at the look the player has, and takes no key
 * while closed.  While it is open, the left and right arrows turn the look
 * to the one before and after, round through every look, even held down;
 * Enter asks to confirm it and Esc to cancel, neither held down; and it
 * takes every other key of the game too, so that nothing else on the page
 * does anything with it, and leaves every other key to the browser.
 */
export class LookPicker {
  #isOpen = false;
  /** The look the player has, which the picker goes back to as it cancels. */
  #original = 1;
  /** The look shown. */
  #appearance = 1;
  /** The look last confirmed, while the server is yet to tell it. */
  #held: HeldLook | null = null;

  /**
   * Whether the picker is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /**
   * The look the picker shows, or the look the player had as it last
   * opened once it is cancelled.
   *
   * @returns {number} The number of the appearance, from 1.
   */
  get appearance(): number {
    return this.#appearance;
  }

  /**
   * Opens the picker at the look the player has.
   *
   * @param {number} appearance - The number of the appearance the player
   *   has, from 1.
   */
  open(appearance: number): void {
    this.#isOpen = true;
    this.#original = appearance;
    this.#appearance = appearance;
    this.#held = null;
  }

  /**
   * Turns the look shown to one before or after it, round through every
   * look.  A closed picker turns nothing.
   *
   * @param {number} steps - How many looks on, negative back.
   */
  turn(steps: number): void {
    if (!this.#isOpen) {
      return;
    }
    const index: number = this.#appearance - 1 + steps;
    this.#appearance =
      (((index % APPEARANCE_COUNT) + APPEARANCE_COUNT) % APPEARANCE_COUNT) + 1;
  }

  /**
   * Confirms the look shown, which closes the picker.  A look other than
   * the one the player had goes on being shown until the players are told
   * it, or for {@link LOOK_HOLD} milliseconds at most.
   *
   * @param {number} now - The time of the page, in milliseconds.
   * @returns {number | null} The number of the appearance chosen, or `null`
   *   if it is the one the player had, or the picker was closed.
   */
  confirm(now: number): number | null {
    if (!this.#isOpen) {
      return null;
    }
    this.#isOpen = false;
    if (this.#appearance === this.#original) {
      return null;
    }
    this.#held = { appearance: this.#appearance, until: now + LOOK_HOLD };
    return this.#appearance;
  }

  /** Closes the picker, back to the look the player had. */
  cancel(): void {
    this.#isOpen = false;
    this.#appearance = this.#original;
  }

  /**
   * Takes a key pressed, if it is for the picker.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @param {boolean} [isRepeat] - Whether the key is held down and
   *   repeats; not if left out.
   * @returns {LookResponse} Whether the picker took the key, and whether it
   *   asks to confirm or to cancel.
   */
  pressKey(code: string, isRepeat = false): LookResponse {
    if (!this.#isOpen) {
      return PASSED;
    }
    const step: number | undefined = SIDE_STEPS[code];
    if (step !== undefined) {
      this.turn(step);
      return TAKEN;
    }
    if (isRepeat) {
      return { isHandled: isGameKey(code), action: null };
    }
    if (CONFIRM_KEYS.has(code)) {
      return { isHandled: true, action: 'confirm' };
    }
    if (code === 'Escape') {
      return { isHandled: true, action: 'cancel' };
    }
    return { isHandled: isGameKey(code), action: null };
  }

  /**
   * Shows the player of the page among the players in the look the picker
   * shows while it is open, or in the look last confirmed until the players
   * tell it, as {@link LookPicker.confirm} tells, and the players as they
   * are otherwise.
   *
   * @param {readonly PlayerState[]} players - The players, as they are to
   *   be shown.
   * @param {number | null} ownId - The identifier of the player of the
   *   page, or `null` while the server has not told it.
   * @param {number} now - The time of the page, in milliseconds.
   * @returns {readonly PlayerState[]} The players as they are shown, the
   *   very list told if none is shown otherwise.
   */
  dress(
    players: readonly PlayerState[],
    ownId: number | null,
    now: number,
  ): readonly PlayerState[] {
    const own: PlayerState | undefined = players.find(
      (player: PlayerState) => player.id === ownId,
    );
    if (own === undefined) {
      return players;
    }
    let appearance: number = own.appearance;
    if (this.#isOpen) {
      appearance = this.#appearance;
    } else if (this.#held !== null) {
      const { appearance: held, until } = this.#held;
      if (own.appearance === held || now >= until) {
        this.#held = null;
      } else {
        appearance = held;
      }
    }
    if (appearance === own.appearance) {
      return players;
    }
    return players.map((player: PlayerState) =>
      player === own ? { ...player, appearance } : player,
    );
  }
}

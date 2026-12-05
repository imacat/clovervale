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
 * @module client/overlays/settings-menu The settings menu, which leads the
 *   person at the page to the help sheet, to choosing the look of its player
 *   and to starting the game over.  It also sets the language the page
 *   speaks and how the music is played.
 */

import { isGameKey } from '../input/player-input.ts';
import type { MusicSettings } from '../page/background-music.ts';
import { LANGUAGES } from '../words/language.ts';
import type { Language, LanguageCode } from '../words/language.ts';

/**
 * An item of the menu: the help sheet, the language the page speaks, the
 * look of the player of the page, whether the music is played, how loud it
 * is played, and starting the game over.
 */
export type SettingsItem =
  | 'help'
  | 'language'
  | 'look'
  | 'music'
  | 'volume'
  | 'restart';

/** An item of the menu that the menu closes for, to open what it leads to. */
export type SettingsChoice = 'help' | 'look' | 'restart';

/** The items of the menu, in the order it lists them. */
export const SETTINGS_ITEMS: readonly SettingsItem[] = [
  'help',
  'language',
  'look',
  'music',
  'volume',
  'restart',
];

/** How much a step turns the volume of the music down or up. */
export const VOLUME_STEP = 0.05;

/** The number of decimal places the volume is rounded to. */
const VOLUME_PRECISION = 2;

/** The keys that choose the item the cursor is on. */
const ENTER_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter']);

/** The steps the arrow keys move the cursor by. */
const CURSOR_STEPS: Readonly<Record<string, number>> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/**
 * The steps the arrow keys turn the volume by, or the language by, or which
 * way they turn the music.
 */
const SIDE_STEPS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

/** What the menu makes of a key. */
export interface SettingsResponse {
  /**
   * Whether the menu took the key, which is then for nothing else on the
   * page, or `null` for a key it does not take while it is closed.
   */
  readonly isHandled: boolean | null;
  /**
   * The item the key chose that the menu closed for, or `null` if none.
   */
  readonly choice: SettingsChoice | null;
}

/** A key the menu does not take while it is closed. */
const PASSED: SettingsResponse = { isHandled: null, choice: null };

/** A key the menu takes without choosing an item to close for. */
const TAKEN: SettingsResponse = { isHandled: true, choice: null };

/**
 * The settings menu, over the music the page plays, which it changes as
 * the person at the page sets it, and the languages the page speaks.
 *
 * Esc opens it, at its first item.  While it is open, the up and down
 * arrows move its cursor, stopping at the first and the last item; Enter
 * chooses the item the cursor is on: the help sheet, the look or starting
 * over, for which it closes, the language, which it turns to the next
 * one, round to the first, or the music, which it turns off or on; the
 * left and right arrows turn the language to the one before and after,
 * round, the music off and on, or the volume down and up a step, from
 * silent to full; and Esc closes it.  It takes every other key of the
 * game too, so that nothing else on the page does anything with it, and
 * leaves every other key to the browser.  A key held down and repeating
 * neither opens it, nor closes it, nor chooses, nor turns the language or
 * the music, while it still moves the cursor and turns the volume.
 */
export class SettingsMenu {
  /**
   * The language the menu shows the page speaking, which it turns as the
   * person at the page chooses another, and which the page is to speak.
   */
  language: LanguageCode;
  /** How the music is played, which the menu changes. */
  readonly #music: MusicSettings;
  #isOpen = false;
  #cursor = 0;

  /**
   * Starts closed.
   *
   * @param {MusicSettings} music - How the music is played, which the menu
   *   changes as the person at the page sets it.
   * @param {LanguageCode} language - The language the page speaks.
   */
  constructor(music: MusicSettings, language: LanguageCode) {
    this.#music = music;
    this.language = language;
  }

  /**
   * Whether the menu is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /**
   * The item the cursor is on.
   *
   * @returns {SettingsItem} The item.
   */
  get item(): SettingsItem {
    return SETTINGS_ITEMS[this.#cursor] ?? 'help';
  }

  /**
   * How the music is played, as the menu has it set.
   *
   * @returns {Readonly<MusicSettings>} How it is played.
   */
  get music(): Readonly<MusicSettings> {
    return this.#music;
  }

  /**
   * Opens the menu, its cursor on an item.
   *
   * @param {SettingsItem} [item] - The item; the first if left out.
   */
  open(item: SettingsItem = 'help'): void {
    this.#isOpen = true;
    this.#cursor = SETTINGS_ITEMS.indexOf(item);
  }

  /** Closes the menu. */
  close(): void {
    this.#isOpen = false;
  }

  /**
   * Chooses an item of the open menu, as clicked or tapped, as Enter does
   * with the cursor on it, and puts the cursor on it.  A closed menu
   * chooses nothing.
   *
   * @param {number} index - The place of the item, from 0.
   * @returns {SettingsChoice | null} The item, if the menu closed for it,
   *   or `null` if not.
   */
  clickItem(index: number): SettingsChoice | null {
    if (!this.#isOpen) {
      return null;
    }
    this.#cursor = index;
    return this.#chooseItem();
  }

  /**
   * Puts the cursor of the open menu on an item, as the mouse moves over
   * it.  A closed menu leaves its cursor where it is.
   *
   * @param {number} index - The place of the item, from 0; nothing happens
   *   for a place with no item.
   * @returns {boolean} Whether the cursor moved.
   */
  pointAtItem(index: number): boolean {
    if (
      !this.#isOpen ||
      index === this.#cursor ||
      SETTINGS_ITEMS[index] === undefined
    ) {
      return false;
    }
    this.#cursor = index;
    return true;
  }

  /**
   * Turns the volume of the music of the open menu down or up, from silent
   * to full, and puts the cursor on the volume.  A closed menu changes
   * nothing.
   *
   * @param {number} steps - How many steps up, negative down.
   */
  changeVolume(steps: number): void {
    if (!this.#isOpen) {
      return;
    }
    this.#cursor = SETTINGS_ITEMS.indexOf('volume');
    this.#turnVolume(steps);
  }

  /**
   * Takes a key pressed, if it is for the menu.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @param {boolean} isRepeat - Whether the key is held down and repeats.
   * @returns {SettingsResponse} Whether the menu took the key, and the item
   *   it chose that the menu closed for, if any.
   */
  pressKey(code: string, isRepeat: boolean): SettingsResponse {
    if (!this.#isOpen) {
      if (code !== 'Escape') {
        return PASSED;
      }
      if (!isRepeat) {
        this.open();
      }
      return TAKEN;
    }
    const cursorStep: number | undefined = CURSOR_STEPS[code];
    if (cursorStep !== undefined) {
      this.#cursor = Math.min(
        Math.max(this.#cursor + cursorStep, 0),
        SETTINGS_ITEMS.length - 1,
      );
      return TAKEN;
    }
    const sideStep: number | undefined = SIDE_STEPS[code];
    if (sideStep !== undefined) {
      this.#adjustItem(sideStep, isRepeat);
      return TAKEN;
    }
    if (isRepeat) {
      return { isHandled: isGameKey(code), choice: null };
    }
    if (code === 'Escape') {
      this.close();
      return TAKEN;
    }
    if (ENTER_KEYS.has(code)) {
      return { isHandled: true, choice: this.#chooseItem() };
    }
    return { isHandled: isGameKey(code), choice: null };
  }

  /**
   * Adjusts the item the cursor is on, as the left or right key does: turns
   * the volume down or up, the music off or on, or the language back or
   * on.  A held key that repeats changes only the volume.
   *
   * @param {number} step - The step of the key, negative for left.
   * @param {boolean} isRepeat - Whether the key is held down and repeats.
   */
  #adjustItem(step: number, isRepeat: boolean): void {
    if (this.item === 'volume') {
      this.#turnVolume(step);
    } else if (this.item === 'music' && !isRepeat) {
      this.#music.isEnabled = step > 0;
    } else if (this.item === 'language' && !isRepeat) {
      this.#turnLanguage(step);
    }
  }

  /**
   * Chooses the item the cursor is on: the help sheet, the look or
   * starting over, for which the menu closes, the language, which it turns
   * to the next one, or the music, which it turns off or on.
   *
   * @returns {SettingsChoice | null} The item, if the menu closed for it,
   *   or `null` if not.
   */
  #chooseItem(): SettingsChoice | null {
    const item: SettingsItem = this.item;
    if (item === 'music') {
      this.#music.isEnabled = !this.#music.isEnabled;
      return null;
    }
    if (item === 'language') {
      this.#turnLanguage(1);
      return null;
    }
    if (item === 'volume') {
      return null;
    }
    this.close();
    return item;
  }

  /**
   * Turns the language to one before or after it among those offered,
   * round from the last to the first and back.
   *
   * @param {number} steps - How many languages on, negative back.
   */
  #turnLanguage(steps: number): void {
    const count: number = LANGUAGES.length;
    const index: number = LANGUAGES.findIndex(
      (language: Language) => language.code === this.language,
    );
    const turned: Language | undefined =
      LANGUAGES[(((index + steps) % count) + count) % count];
    if (turned !== undefined) {
      this.language = turned.code;
    }
  }

  /**
   * Turns the volume of the music down or up, from silent to full.
   *
   * @param {number} steps - How many steps up, negative down.
   */
  #turnVolume(steps: number): void {
    const stepped: number =
      Math.round(this.#music.volume / VOLUME_STEP + steps) * VOLUME_STEP;
    const kept: number = Math.min(Math.max(stepped, 0), 1);
    this.#music.volume = Number(kept.toFixed(VOLUME_PRECISION));
  }
}

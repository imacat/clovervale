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
 * @module client/overlays/settings-controller The settings menu over play,
 *   with what shows it on the page.
 */

import type { GameCommand, InputSource } from '../input/input-device.ts';
import type { MusicSettings } from '../page/background-music.ts';
import { LANGUAGES } from '../words/language.ts';
import type { Language, LanguageCode } from '../words/language.ts';
import type { Translator } from '../words/translator.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import { SettingsMenu } from './settings-menu.ts';
import type {
  SettingsChoice,
  SettingsItem,
  SettingsResponse,
} from './settings-menu.ts';
import { createSettingsView } from './settings-view.ts';
import type { SettingsView } from './settings-view.ts';

/** What the settings menu leads to outside itself. */
export interface SettingsHooks {
  /**
   * Opens the help sheet, at the page that tells the controls of a kind of
   * device.
   *
   * @param {InputSource} source - The kind of device.
   * @param {() => void} comeBack - Opens the menu again, called once the
   *   sheet is left.
   */
  readonly openHelp: (source: InputSource, comeBack: () => void) => void;
  /**
   * Opens the question whether to start the game over.
   *
   * @param {() => void} comeBack - Opens the menu again, called once the
   *   question is answered no.
   */
  readonly openRestart: (comeBack: () => void) => void;
  /**
   * Opens the bar that chooses the look of the player of the page.
   *
   * @param {() => void} comeBack - Opens the menu again, called once the
   *   choice is cancelled.
   */
  readonly openLook: (comeBack: () => void) => void;
  /**
   * Has the page speak a language, and remembers the choice, once the page
   * speaks it.
   *
   * @param {LanguageCode} code - The language.
   * @returns {Promise<void>} A promise settled once the page speaks it, or
   *   once it cannot.
   */
  readonly chooseLanguage: (code: LanguageCode) => Promise<void>;
}

/** The settings menu, over play. */
export class SettingsController implements Overlay {
  /** What the buttons of the gamepads do while the menu is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The menu. */
  readonly #menu: SettingsMenu;
  /** What shows the menu on the page. */
  readonly #view: SettingsView;
  /** What the menu opens among the others by. */
  readonly #host: OverlayHost;
  /** What the menu leads to outside itself. */
  readonly #hooks: SettingsHooks;
  /** The translator of the page, which tells the language it speaks. */
  readonly #translator: Translator;
  /** Tells whether the page is shown on a touch device. */
  readonly #isTouch: () => boolean;

  /**
   * Shows the menu on the page, closed, with its button.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {MusicSettings} music - How the music is played, which the menu
   *   changes as the person at the page sets it.
   * @param {SettingsHooks} hooks - What the menu leads to outside itself.
   * @param {() => boolean} isTouch - Tells whether the page is shown on a
   *   touch device.
   * @param {() => boolean} isPad - Tells whether the page is played with a
   *   gamepad.
   * @param {() => boolean} isOffered - Tells whether the button of the menu
   *   is shown.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    music: MusicSettings,
    hooks: SettingsHooks,
    isTouch: () => boolean,
    isPad: () => boolean,
    isOffered: () => boolean,
  ) {
    this.#host = host;
    this.#hooks = hooks;
    this.#translator = translator;
    this.#isTouch = isTouch;
    this.#menu = new SettingsMenu(
      music,
      LANGUAGES.map((language: Language) => language.code),
      translator.language,
    );
    this.#view = createSettingsView(
      parent,
      translator,
      this.#menu,
      {
        clickButton: () => {
          this.#clickButton();
        },
        clickItem: (index: number) => {
          const choice: SettingsChoice | null = this.#menu.clickItem(index);
          this.#view.render();
          this.#carryOut(choice, this.#isTouch() ? 'touch' : 'keyboard');
        },
        changeVolume: (steps: number) => {
          this.#menu.changeVolume(steps);
          this.#view.render();
        },
        close: () => {
          this.#menu.close();
          this.#view.render();
        },
      },
      isTouch,
      isPad,
      isOffered,
    );
  }

  /**
   * Tells whether the menu is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#menu.isOpen;
  }

  /**
   * Carries out a command for the menu, as {@link SettingsMenu.pressKey}
   * tells: Esc opens it, unless a sheet or a box before it is open, and
   * while it is open, it takes every key of the game.  An item chosen that
   * the menu closes for opens what it leads to: the help sheet, at the page
   * that tells the controls of the device that gives the command, the bar
   * that chooses the look, or the question whether to start over, each of
   * which opens the menu again at the item once it is left or cancelled;
   * and a language the menu turns to is spoken.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   for a command other than Esc while the menu is closed.
   */
  pressKey({ code, isRepeat, source }: GameCommand): boolean | null {
    const wasOpen: boolean = this.#menu.isOpen;
    if (!wasOpen) {
      if (!this.#host.canOpen(this)) {
        return null;
      }
      this.#menu.language = this.#translator.language;
    }
    const response: SettingsResponse = this.#menu.pressKey(code, isRepeat);
    if (response.isHandled === null) {
      return null;
    }
    if (this.#menu.isOpen && !wasOpen) {
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
    this.#carryOut(response.choice, source);
    return response.isHandled;
  }

  /** Closes the menu, if it is open, without showing it closed. */
  close(): void {
    this.#menu.close();
  }

  /** Shows the menu and its button as they are now. */
  render(): void {
    this.#view.render();
  }

  /** Shows or hides the button of the menu as it is offered now. */
  renderButton(): void {
    this.#view.renderButton();
  }

  /**
   * Opens the menu, as a click on its button does, unless a sheet or a box
   * before it is open, closing what is open after it and holding the
   * controls of play.
   */
  #clickButton(): void {
    if (this.#menu.isOpen) {
      return;
    }
    this.#open('help');
  }

  /**
   * Opens the menu, its cursor on an item, unless a sheet or a box before
   * it is open, closing what is open after it and holding the controls of
   * play.
   *
   * @param {SettingsItem} item - The item.
   */
  #open(item: SettingsItem): void {
    if (!this.#host.canOpen(this)) {
      return;
    }
    this.#menu.language = this.#translator.language;
    this.#menu.open(item);
    this.#host.holdPlayUnder(this);
    this.#view.render();
  }

  /**
   * Opens what an item chosen leads to, if the menu closed for it, which
   * opens the menu again at the item once it is left; and has the page
   * speak the language the menu turned to, if it turned to another, the
   * menu showing the language the page speaks once it does, or once it
   * cannot.
   *
   * @param {SettingsChoice | null} choice - The item, or `null` if none.
   * @param {InputSource} source - The kind of device that chose it.
   */
  #carryOut(choice: SettingsChoice | null, source: InputSource): void {
    if (choice === 'help') {
      this.#hooks.openHelp(source, () => {
        this.#open('help');
      });
    } else if (choice === 'look') {
      this.#hooks.openLook(() => {
        this.#open('look');
      });
    } else if (choice === 'restart') {
      this.#hooks.openRestart(() => {
        this.#open('restart');
      });
    }
    const chosen: LanguageCode = this.#menu.language;
    if (chosen !== this.#translator.language) {
      void this.#hooks.chooseLanguage(chosen).finally(() => {
        this.#menu.language = this.#translator.language;
        this.#view.render();
      });
    }
  }
}

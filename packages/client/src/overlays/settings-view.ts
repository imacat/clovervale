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
 * @module client/overlays/settings-view The settings menu as the page shows
 *   it: its button beside the bag, and, while it is open, a small sheet of
 *   parchment in the middle of the page that lists its items.
 */

import type { PlainMessageId } from '../messages/en.ts';
import { findLanguage } from '../words/language.ts';
import type { Translator } from '../words/translator.ts';
import { drawClover, drawGear } from './icons.ts';
import { SETTINGS_ITEMS } from './settings-menu.ts';
import type { SettingsItem, SettingsMenu } from './settings-menu.ts';
import {
  createClickable,
  createElement,
  createModal,
  layParchment,
} from './view-elements.ts';
import type { ButtonCues, Modal } from './view-elements.ts';

/** The settings menu as the page shows it. */
export interface SettingsView {
  /** Shows the menu and its button as they are now. */
  readonly render: () => void;
  /** Shows or hides the button as it is offered now. */
  readonly renderButton: () => void;
}

/** What the menu calls as the player clicks or taps on it. */
export interface SettingsActions {
  /** Called when the button is clicked. */
  readonly clickButton: () => void;
  /**
   * Called when an item is clicked.
   *
   * @param {number} index - The place of the item, from 0.
   */
  readonly clickItem: (index: number) => void;
  /**
   * Called when the mouse moves over an item.
   *
   * @param {number} index - The place of the item, from 0.
   */
  readonly pointAtItem: (index: number) => void;
  /**
   * Called when the button that turns the volume down or up is clicked.
   *
   * @param {number} steps - -1 to turn it down, 1 to turn it up.
   */
  readonly changeVolume: (steps: number) => void;
  /** Called when the cross is clicked. */
  readonly close: () => void;
}

/** The message that names each item of the menu. */
const ITEM_NAMES: Readonly<Record<SettingsItem, PlainMessageId>> = {
  help: 'help.title',
  language: 'settings.language',
  look: 'settings.look',
  music: 'settings.music',
  volume: 'settings.volume',
  restart: 'settings.restart',
};

/** An item of the menu as the page shows it. */
interface ShownItem {
  /** The item. */
  readonly item: SettingsItem;
  /** The line of the item in the list. */
  readonly entry: HTMLDivElement;
  /** Where the name of the item is shown. */
  readonly name: HTMLSpanElement;
  /** Where the value of the item is shown. */
  readonly value: HTMLSpanElement;
}

/**
 * Creates the settings menu of the page: its button, the last of the
 * buttons, after that of the chat, a gear, with the key that opens it, Esc,
 * on it, or Start while the gamepad is played with, shown only while it is
 * offered, and, while the menu is open, a veil over the whole page but the
 * panel, and in the middle a small sheet of parchment with its title, a
 * cross that closes it at its top right, and its items one under another,
 * the item the cursor is on marked: the help sheet; the language, by its
 * own name; the look of the player; the music, with whether it is
 * played; its volume, as a share of the full, between buttons that turn
 * it down and up; and starting over.  At its foot, in smaller words, a
 * line tells the keys or the buttons of the gamepad that work it, but on
 * a touch device.  No click, tap or wheel on the page outside the panel
 * reaches the game underneath while the menu is open.  What the menu
 * shows is worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the menu is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {SettingsMenu} menu - The menu.
 * @param {SettingsActions} actions - What the menu calls as the player
 *   clicks or taps on it.
 * @param {ButtonCues} cues - Tell whether the page is used by touch, so
 *   that no line of keys is shown; whether it is played with a gamepad, so
 *   that the label of the button and the line at the foot tell of its
 *   buttons rather than the keys, unless the page is used by touch; and
 *   whether the button is to be shown now.
 * @returns {SettingsView} The menu as shown.
 */
export function createSettingsView(
  parent: HTMLElement,
  translator: Translator,
  menu: SettingsMenu,
  actions: SettingsActions,
  cues: ButtonCues,
): SettingsView {
  const {
    clickButton,
    clickItem,
    pointAtItem,
    changeVolume,
    close,
  }: SettingsActions = actions;
  const { isTouch, isPad, isOffered }: ButtonCues = cues;
  const button: HTMLDivElement = createClickable(
    'settings-button',
    clickButton,
  );
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'settings-key';
  key.textContent = 'Esc';
  // Start on the gamepad, drawn as on the help sheet, shown in place of the
  // key while the gamepad is played with.
  const padKey: HTMLElement = document.createElement('kbd');
  padKey.className = 'help-pad-start settings-pad-key';
  padKey.textContent = 'START';
  button.append(drawGear(), key, padKey);
  parent.append(button);

  const modal: Modal = createModal(
    parent,
    'settings',
    'settings-menu',
    'dialog',
  );
  const { frame }: Modal = modal;
  layParchment(frame, ['top-right']);
  frame.setAttribute('aria-labelledby', 'settings-title');
  const title: HTMLHeadingElement = document.createElement('h2');
  title.className = 'settings-title';
  title.id = 'settings-title';
  const cross: HTMLDivElement = createClickable('settings-close', close);
  const list: HTMLDivElement = document.createElement('div');
  list.className = 'settings-items';
  list.setAttribute('role', 'menu');
  const quieter: HTMLDivElement = createClickable('settings-quieter', () => {
    changeVolume(-1);
  });
  const louder: HTMLDivElement = createClickable('settings-louder', () => {
    changeVolume(1);
  });
  const shownItems: readonly ShownItem[] = SETTINGS_ITEMS.map(
    (item: SettingsItem, index: number): ShownItem => {
      const entry: HTMLDivElement = createClickable(
        `settings-item is-${item}`,
        () => {
          clickItem(index);
        },
      );
      entry.setAttribute(
        'role',
        item === 'music' ? 'menuitemcheckbox' : 'menuitem',
      );
      // Only a move of the mouse itself, not the page changing under a mouse
      // at rest, nor a touch, moves the cursor.
      entry.addEventListener('pointermove', (event: PointerEvent) => {
        const isMoved: boolean = event.movementX !== 0 || event.movementY !== 0;
        if (event.pointerType !== 'touch' && isMoved) {
          pointAtItem(index);
        }
      });
      const mark: HTMLSpanElement = createElement('span', 'cursor-mark');
      mark.append(drawClover());
      const name: HTMLSpanElement = document.createElement('span');
      name.className = 'settings-name';
      const value: HTMLSpanElement = document.createElement('span');
      value.className = 'settings-value';
      entry.append(mark, name, value);
      if (item === 'volume') {
        value.before(quieter);
        value.after(louder);
      }
      list.append(entry);
      return { item, entry, name, value };
    },
  );
  const hint: HTMLParagraphElement = document.createElement('p');
  hint.className = 'settings-hint';
  frame.append(title, cross, list, hint);

  const renderButton = (): void => {
    const isHidden = !isOffered();
    if (button.hidden !== isHidden) {
      button.hidden = isHidden;
    }
  };
  const render = (): void => {
    renderButton();
    const isPadShown: boolean = !isTouch() && isPad();
    const label: string = translator.translate(
      isPadShown ? 'settings.padIcon' : 'settings.icon',
    );
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(menu.isOpen));
    modal.show(menu.isOpen);
    title.textContent = translator.translate('settings.title');
    const closeLabel: string = translator.translate('help.close');
    cross.title = closeLabel;
    cross.setAttribute('aria-label', closeLabel);
    const { isEnabled, volume } = menu.music;
    const shownValues: Readonly<Record<SettingsItem, string>> = {
      help: '',
      language: findLanguage(menu.language).name,
      look: '',
      music: translator.translate(isEnabled ? 'settings.on' : 'settings.off'),
      volume: translator.translate('settings.percent', {
        percent: String(Math.round(volume * 100)),
      }),
      restart: '',
    };
    for (const { item, entry, name, value } of shownItems) {
      entry.classList.toggle('is-cursor', item === menu.item);
      name.textContent = translator.translate(ITEM_NAMES[item]);
      value.textContent = shownValues[item];
      if (item === 'music') {
        entry.setAttribute('aria-checked', String(isEnabled));
      }
    }
    for (const [arrow, id] of [
      [quieter, 'settings.quieter'],
      [louder, 'settings.louder'],
    ] as const) {
      const arrowLabel: string = translator.translate(id);
      arrow.title = arrowLabel;
      arrow.setAttribute('aria-label', arrowLabel);
    }
    hint.hidden = isTouch();
    hint.textContent = translator.translate(
      isPadShown ? 'settings.padHint' : 'settings.hint',
    );
  };
  render();
  translator.addListener(render);
  return { render, renderButton };
}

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
 * @module client/tests/overlays/settings-menu Tests for the settings menu,
 *   with the help sheet, the music and starting over in it.
 */

import { describe, expect, it } from 'vitest';

import {
  SETTINGS_ITEMS,
  SettingsMenu,
  VOLUME_STEP,
} from '../../src/overlays/settings-menu.ts';
import type { SettingsItem } from '../../src/overlays/settings-menu.ts';
import type { MusicSettings } from '../../src/page/background-music.ts';
import { LANGUAGES } from '../../src/words/language.ts';
import type { Language, LanguageCode } from '../../src/words/language.ts';
import { BROWSER_KEYS } from '../helpers/browser-keys.ts';

/** The languages the menu offers, in order. */
const OFFERED: readonly LanguageCode[] = LANGUAGES.map(
  (language: Language) => language.code,
);

/** The keys of the game that do nothing in the menu. */
const IDLE_GAME_KEYS: readonly string[] = [
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
];

/**
 * Makes a menu over the music and the languages offered, closed, the page
 * speaking English.
 *
 * @param {MusicSettings} [music] - How the music is played; on at 0.3 if
 *   left out.
 * @returns {SettingsMenu} The menu, closed.
 */
function createMenu(
  music: MusicSettings = { isEnabled: true, volume: 0.3 },
): SettingsMenu {
  return new SettingsMenu(music, 'en');
}

/**
 * Makes a menu over the music and the languages offered, opened with Esc,
 * the page speaking English.
 *
 * @param {MusicSettings} [music] - How the music is played; on at 0.3 if
 *   left out.
 * @returns {SettingsMenu} The menu, open.
 */
function openMenu(
  music: MusicSettings = { isEnabled: true, volume: 0.3 },
): SettingsMenu {
  const menu: SettingsMenu = createMenu(music);
  menu.pressKey('Escape', false);
  return menu;
}

/**
 * Moves the cursor of an open menu down to an item with the down arrow.
 *
 * @param {SettingsMenu} menu - The menu.
 * @param {SettingsItem} item - The item.
 */
function moveTo(menu: SettingsMenu, item: SettingsItem): void {
  for (let step = 0; step < SETTINGS_ITEMS.indexOf(item); step++) {
    menu.pressKey('ArrowDown', false);
  }
}

describe('the settings menu', () => {
  it('is closed at first, and takes no key but Esc then', () => {
    const menu: SettingsMenu = createMenu();
    expect(menu.isOpen).toBe(false);
    for (const code of [
      ...IDLE_GAME_KEYS,
      ...BROWSER_KEYS,
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]) {
      expect(menu.pressKey(code, false)).toEqual({
        isHandled: null,
        choice: null,
      });
      expect(menu.isOpen).toBe(false);
    }
  });

  it('opens with Esc at its first item, but not with Esc held down', () => {
    const held: SettingsMenu = createMenu();
    expect(held.pressKey('Escape', true)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(held.isOpen).toBe(false);
    const menu: SettingsMenu = createMenu();
    expect(menu.pressKey('Escape', false)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(menu.isOpen).toBe(true);
    expect(menu.item).toBe('help');
  });

  it('closes with Esc, but not with Esc held down', () => {
    const menu: SettingsMenu = openMenu();
    expect(menu.pressKey('Escape', true)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(menu.isOpen).toBe(true);
    expect(menu.pressKey('Escape', false)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(menu.isOpen).toBe(false);
  });

  it('moves its cursor with the up and down arrows, within its items', () => {
    const menu: SettingsMenu = openMenu();
    menu.pressKey('ArrowUp', false);
    expect(menu.item).toBe('help');
    for (const item of SETTINGS_ITEMS.slice(1)) {
      expect(menu.pressKey('ArrowDown', true)).toEqual({
        isHandled: true,
        choice: null,
      });
      expect(menu.item).toBe(item);
    }
    menu.pressKey('ArrowDown', false);
    expect(menu.item).toBe('restart');
    menu.pressKey('ArrowUp', false);
    expect(menu.item).toBe('volume');
  });

  it('opens again at its first item', () => {
    const menu: SettingsMenu = openMenu();
    moveTo(menu, 'restart');
    menu.pressKey('Escape', false);
    menu.pressKey('Escape', false);
    expect(menu.item).toBe('help');
  });

  it('opens at an item when told, as it comes back to it', () => {
    for (const item of ['help', 'look', 'restart'] as const) {
      const menu: SettingsMenu = createMenu();
      menu.open(item);
      expect(menu.isOpen).toBe(true);
      expect(menu.item).toBe(item);
    }
  });

  it('switches to the next language with Enter, round to the first', () => {
    const menu: SettingsMenu = openMenu();
    moveTo(menu, 'language');
    for (const code of [...OFFERED.slice(1), 'en']) {
      expect(menu.pressKey('Enter', false)).toEqual({
        isHandled: true,
        choice: null,
      });
      expect(menu.language).toBe(code);
    }
    expect(menu.isOpen).toBe(true);
  });

  it('switches the language with the left and right arrows, round', () => {
    const menu: SettingsMenu = openMenu();
    moveTo(menu, 'language');
    menu.pressKey('ArrowLeft', false);
    expect(menu.language).toBe(OFFERED.at(-1));
    menu.pressKey('ArrowRight', false);
    expect(menu.language).toBe('en');
    menu.pressKey('ArrowRight', false);
    expect(menu.language).toBe('es');
    menu.pressKey('ArrowRight', true);
    expect(menu.language).toBe('es');
  });

  it('switches the language clicked, as Enter does on it', () => {
    const menu: SettingsMenu = openMenu();
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('language'))).toBeNull();
    expect(menu.language).toBe('es');
    expect(menu.item).toBe('language');
    expect(menu.isOpen).toBe(true);
  });

  it('shows the language the page speaks, as it is told', () => {
    const menu: SettingsMenu = openMenu();
    menu.language = 'ja';
    moveTo(menu, 'language');
    menu.pressKey('ArrowRight', false);
    expect(menu.language).toBe('zh-TW');
  });

  it('chooses an item to close for with Enter, and closes', () => {
    for (const item of ['help', 'look', 'restart'] as const) {
      for (const code of ['Enter', 'NumpadEnter']) {
        const menu: SettingsMenu = openMenu();
        moveTo(menu, item);
        expect(menu.pressKey(code, false)).toEqual({
          isHandled: true,
          choice: item,
        });
        expect(menu.isOpen).toBe(false);
      }
    }
  });

  it('chooses nothing with Enter held down', () => {
    const menu: SettingsMenu = openMenu();
    expect(menu.pressKey('Enter', true)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(menu.isOpen).toBe(true);
  });

  it('turns the music off and on with Enter, and stays open', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    moveTo(menu, 'music');
    expect(menu.pressKey('Enter', false)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(music.isEnabled).toBe(false);
    menu.pressKey('Enter', false);
    expect(music.isEnabled).toBe(true);
    expect(menu.isOpen).toBe(true);
  });

  it('turns the music off and on with the left and right arrows', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    moveTo(menu, 'music');
    menu.pressKey('ArrowLeft', false);
    expect(music.isEnabled).toBe(false);
    menu.pressKey('ArrowRight', false);
    expect(music.isEnabled).toBe(true);
    menu.pressKey('ArrowRight', true);
    expect(music.isEnabled).toBe(true);
  });

  it('turns the volume down and up a step with the side arrows', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    moveTo(menu, 'volume');
    expect(menu.pressKey('ArrowRight', false)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(music.volume).toBeCloseTo(0.3 + VOLUME_STEP);
    menu.pressKey('ArrowLeft', true);
    menu.pressKey('ArrowLeft', true);
    expect(music.volume).toBeCloseTo(0.3 - VOLUME_STEP);
    expect(music.isEnabled).toBe(true);
  });

  it('keeps the volume from silent to full', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.95 };
    const menu: SettingsMenu = openMenu(music);
    moveTo(menu, 'volume');
    menu.pressKey('ArrowRight', false);
    menu.pressKey('ArrowRight', false);
    expect(music.volume).toBe(1);
    music.volume = 0.05;
    menu.pressKey('ArrowLeft', false);
    menu.pressKey('ArrowLeft', false);
    expect(music.volume).toBe(0);
  });

  it('changes nothing with Enter on the volume, and stays open', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    moveTo(menu, 'volume');
    expect(menu.pressKey('Enter', false)).toEqual({
      isHandled: true,
      choice: null,
    });
    expect(music).toEqual({ isEnabled: true, volume: 0.3 });
    expect(menu.isOpen).toBe(true);
  });

  it('changes nothing with the left and right arrows elsewhere', () => {
    for (const item of ['help', 'look', 'restart'] as const) {
      const music: MusicSettings = { isEnabled: true, volume: 0.3 };
      const menu: SettingsMenu = openMenu(music);
      moveTo(menu, item);
      for (const code of ['ArrowLeft', 'ArrowRight']) {
        expect(menu.pressKey(code, false)).toEqual({
          isHandled: true,
          choice: null,
        });
      }
      expect(music).toEqual({ isEnabled: true, volume: 0.3 });
      expect(menu.item).toBe(item);
      expect(menu.isOpen).toBe(true);
    }
  });

  it('takes every other key of the game, and stays open', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    for (const code of IDLE_GAME_KEYS) {
      expect(menu.pressKey(code, false)).toEqual({
        isHandled: true,
        choice: null,
      });
      expect(menu.isOpen).toBe(true);
    }
    expect(music).toEqual({ isEnabled: true, volume: 0.3 });
  });

  it('leaves the keys of the browser to it, and stays open', () => {
    const menu: SettingsMenu = openMenu();
    for (const code of BROWSER_KEYS) {
      expect(menu.pressKey(code, false)).toEqual({
        isHandled: false,
        choice: null,
      });
      expect(menu.isOpen).toBe(true);
    }
  });

  it('chooses an item clicked, as Enter does on it', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('music'))).toBeNull();
    expect(music.isEnabled).toBe(false);
    expect(menu.item).toBe('music');
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('volume'))).toBeNull();
    expect(menu.item).toBe('volume');
    expect(menu.isOpen).toBe(true);
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('restart'))).toBe(
      'restart',
    );
    expect(menu.isOpen).toBe(false);
  });

  it('chooses nothing clicked while it is closed', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = createMenu(music);
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('help'))).toBeNull();
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('music'))).toBeNull();
    expect(menu.clickItem(SETTINGS_ITEMS.indexOf('language'))).toBeNull();
    expect(music.isEnabled).toBe(true);
    expect(menu.language).toBe('en');
    expect(menu.isOpen).toBe(false);
  });

  it('moves its cursor to an item the mouse is over, choosing nothing', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    expect(menu.pointAtItem(SETTINGS_ITEMS.indexOf('music'))).toBe(true);
    expect(menu.item).toBe('music');
    expect(music.isEnabled).toBe(true);
    expect(menu.isOpen).toBe(true);
    expect(menu.pointAtItem(SETTINGS_ITEMS.indexOf('music'))).toBe(false);
    expect(menu.pointAtItem(SETTINGS_ITEMS.length)).toBe(false);
    expect(menu.item).toBe('music');
    menu.pressKey('ArrowDown', false);
    expect(menu.item).toBe('volume');
  });

  it('keeps its cursor where it is as the mouse moves while closed', () => {
    const menu: SettingsMenu = createMenu();
    expect(menu.pointAtItem(SETTINGS_ITEMS.indexOf('restart'))).toBe(false);
    menu.open();
    expect(menu.item).toBe('help');
  });

  it('turns the volume by the steps told, its cursor on the volume', () => {
    const music: MusicSettings = { isEnabled: true, volume: 0.3 };
    const menu: SettingsMenu = openMenu(music);
    menu.changeVolume(-1);
    expect(music.volume).toBeCloseTo(0.3 - VOLUME_STEP);
    expect(menu.item).toBe('volume');
    menu.changeVolume(2);
    expect(music.volume).toBeCloseTo(0.3 + VOLUME_STEP);
  });
});

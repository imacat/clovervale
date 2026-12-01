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
 * @module client/tests/overlays/look-picker Tests for choosing the look of
 *   the player of the page.
 */

import { describe, expect, it } from 'vitest';

import { APPEARANCE_COUNT } from '@clovervale/shared';
import type { PlayerState } from '@clovervale/shared';

import { LOOK_HOLD, LookPicker } from '../../src/overlays/look-picker.ts';
import { BROWSER_KEYS } from '../helpers/browser-keys.ts';

/** The keys of the game that do nothing in the picker. */
const IDLE_GAME_KEYS: readonly string[] = [
  'Space',
  'KeyI',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
];

/** The player of the page. */
const OWN: PlayerState = {
  id: 4,
  appearance: 3,
  x: 0,
  z: 0,
  yaw: 0,
  action: 'Idle',
  actionCount: 0,
  health: 100,
};

/** Another player. */
const OTHER: PlayerState = { ...OWN, id: 9, appearance: 6, x: 3 };

/**
 * Makes a picker, opened at the look of the player of the page.
 *
 * @returns {LookPicker} The picker, open.
 */
function openPicker(): LookPicker {
  const picker = new LookPicker();
  picker.open(OWN.appearance);
  return picker;
}

/**
 * Lists the looks the players are shown in.
 *
 * @param {readonly PlayerState[]} players - The players.
 * @returns {number[]} The look of each, in order.
 */
function listLooks(players: readonly PlayerState[]): number[] {
  return players.map((player: PlayerState) => player.appearance);
}

describe('the picker of the look', () => {
  it('is closed at first, and takes no key then', () => {
    const picker = new LookPicker();
    expect(picker.isOpen).toBe(false);
    for (const code of [
      ...IDLE_GAME_KEYS,
      ...BROWSER_KEYS,
      'ArrowLeft',
      'ArrowRight',
      'Enter',
      'Escape',
    ]) {
      expect(picker.pressKey(code, false)).toEqual({
        isHandled: null,
        action: null,
      });
    }
    expect(picker.isOpen).toBe(false);
  });

  it('opens at the look the player has', () => {
    const picker: LookPicker = openPicker();
    expect(picker.isOpen).toBe(true);
    expect(picker.appearance).toBe(OWN.appearance);
  });

  it('goes through every look with the side arrows, round', () => {
    const picker = new LookPicker();
    picker.open(1);
    expect(picker.pressKey('ArrowLeft', false)).toEqual({
      isHandled: true,
      action: null,
    });
    expect(picker.appearance).toBe(APPEARANCE_COUNT);
    picker.pressKey('ArrowRight', false);
    expect(picker.appearance).toBe(1);
    for (let look = 2; look <= APPEARANCE_COUNT; look++) {
      picker.pressKey('ArrowRight', true);
      expect(picker.appearance).toBe(look);
    }
    picker.pressKey('ArrowRight', false);
    expect(picker.appearance).toBe(1);
  });

  it('turns by the steps told, while it is open alone', () => {
    const picker = new LookPicker();
    picker.turn(1);
    expect(picker.isOpen).toBe(false);
    picker.open(2);
    picker.turn(-1);
    expect(picker.appearance).toBe(1);
    picker.turn(2);
    expect(picker.appearance).toBe(3);
  });

  it('confirms with Enter, and cancels with Esc', () => {
    for (const code of ['Enter', 'NumpadEnter']) {
      expect(openPicker().pressKey(code, false)).toEqual({
        isHandled: true,
        action: 'confirm',
      });
    }
    expect(openPicker().pressKey('Escape', false)).toEqual({
      isHandled: true,
      action: 'cancel',
    });
  });

  it('neither confirms nor cancels with a key held down', () => {
    for (const code of ['Enter', 'Escape']) {
      expect(openPicker().pressKey(code, true)).toEqual({
        isHandled: true,
        action: null,
      });
    }
  });

  it('takes the other keys of the game, leaving the browser its own', () => {
    const picker: LookPicker = openPicker();
    for (const code of IDLE_GAME_KEYS) {
      expect(picker.pressKey(code, false)).toEqual({
        isHandled: true,
        action: null,
      });
    }
    for (const code of BROWSER_KEYS) {
      expect(picker.pressKey(code, false)).toEqual({
        isHandled: false,
        action: null,
      });
    }
    expect(picker.isOpen).toBe(true);
    expect(picker.appearance).toBe(OWN.appearance);
  });

  it('gives the look chosen as it confirms, and closes', () => {
    const picker: LookPicker = openPicker();
    picker.turn(2);
    expect(picker.confirm(0)).toBe(OWN.appearance + 2);
    expect(picker.isOpen).toBe(false);
    expect(picker.confirm(0)).toBeNull();
  });

  it('gives no look as it confirms the look the player has', () => {
    const picker: LookPicker = openPicker();
    picker.turn(1);
    picker.turn(-1);
    expect(picker.confirm(0)).toBeNull();
    expect(picker.isOpen).toBe(false);
  });

  it('goes back to the look the player has as it cancels', () => {
    const picker: LookPicker = openPicker();
    picker.turn(1);
    picker.cancel();
    expect(picker.isOpen).toBe(false);
    expect(picker.appearance).toBe(OWN.appearance);
    expect(listLooks(picker.dress([OWN, OTHER], OWN.id, 0))).toEqual([3, 6]);
  });

  it('shows the player of the page alone in the look it previews', () => {
    const picker: LookPicker = openPicker();
    picker.turn(-1);
    expect(listLooks(picker.dress([OTHER, OWN], OWN.id, 0))).toEqual([6, 2]);
    expect(listLooks(picker.dress([OTHER, OWN], null, 0))).toEqual([6, 3]);
  });

  it('shows the players as they are while it is closed', () => {
    const picker = new LookPicker();
    const players: readonly PlayerState[] = [OWN, OTHER];
    expect(picker.dress(players, OWN.id, 0)).toBe(players);
  });

  it('shows the look confirmed until the players are told it', () => {
    const picker: LookPicker = openPicker();
    picker.turn(1);
    picker.confirm(1000);
    expect(listLooks(picker.dress([OWN, OTHER], OWN.id, 1100))).toEqual([
      4, 6,
    ]);
    const changed: PlayerState = { ...OWN, appearance: 4 };
    expect(listLooks(picker.dress([changed, OTHER], OWN.id, 1200))).toEqual([
      4, 6,
    ]);
    expect(listLooks(picker.dress([OWN, OTHER], OWN.id, 1300))).toEqual([
      3, 6,
    ]);
  });

  it('shows the look confirmed for a while at most', () => {
    const picker: LookPicker = openPicker();
    picker.turn(1);
    picker.confirm(1000);
    const before: number = 1000 + LOOK_HOLD - 1;
    expect(listLooks(picker.dress([OWN], OWN.id, before))).toEqual([4]);
    const after: number = 1000 + LOOK_HOLD;
    expect(listLooks(picker.dress([OWN], OWN.id, after))).toEqual([3]);
  });
});

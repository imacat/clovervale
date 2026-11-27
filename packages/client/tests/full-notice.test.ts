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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/27
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/full-notice Tests for the notice that tells the
 *   person at the page that the village is full.
 */

import { describe, expect, it } from 'vitest';

import { FullNotice } from '../src/full-notice.ts';

/** The keys the game uses. */
const GAME_KEYS: readonly string[] = [
  'Escape',
  'Enter',
  'NumpadEnter',
  'Space',
  'KeyH',
  'KeyI',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
];

/** Keys of the browser, which the game does not use. */
const BROWSER_KEYS: readonly string[] = ['F5', 'F11', 'F12', 'Tab', 'KeyR'];

describe('a full notice', () => {
  it('is closed at first, and takes no key then', () => {
    const notice = new FullNotice();
    expect(notice.isOpen).toBe(false);
    for (const code of [...GAME_KEYS, ...BROWSER_KEYS]) {
      expect(notice.pressKey(code)).toBeNull();
    }
  });

  it('opens', () => {
    const notice = new FullNotice();
    notice.open();
    expect(notice.isOpen).toBe(true);
  });

  it('takes every key of the game, and stays open', () => {
    const notice = new FullNotice();
    notice.open();
    for (const code of GAME_KEYS) {
      expect(notice.pressKey(code)).toBe(true);
      expect(notice.isOpen).toBe(true);
    }
  });

  it('leaves the keys of the browser to it, and stays open', () => {
    const notice = new FullNotice();
    notice.open();
    for (const code of BROWSER_KEYS) {
      expect(notice.pressKey(code)).toBe(false);
      expect(notice.isOpen).toBe(true);
    }
  });
});

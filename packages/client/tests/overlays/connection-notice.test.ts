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
 * @module client/tests/overlays/connection-notice Tests for the notice that
 *   tells the person at the page that the village is full, or that the page has
 *   lost its connection and is connecting again.
 */

import { describe, expect, it } from 'vitest';

import { ConnectionNotice } from '../../src/overlays/connection-notice.ts';
import type { NoticeReason } from '../../src/overlays/connection-notice.ts';

/** The keys the game uses. */
const GAME_KEYS: readonly string[] = [
  'Escape',
  'Enter',
  'NumpadEnter',
  'Space',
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
const BROWSER_KEYS: readonly string[] = [
  'F5',
  'F11',
  'F12',
  'Tab',
  'KeyQ',
  'KeyH',
  'KeyR',
];

/** Every reason the notice opens for. */
const REASONS: readonly NoticeReason[] = ['full', 'lost'];

describe('a connection notice', () => {
  it('is closed at first, and takes no key then', () => {
    const notice = new ConnectionNotice();
    expect(notice.isOpen).toBe(false);
    expect(notice.reason).toBeNull();
    for (const code of [...GAME_KEYS, ...BROWSER_KEYS]) {
      expect(notice.pressKey(code)).toBeNull();
    }
  });

  it('opens for each reason', () => {
    for (const reason of REASONS) {
      const notice = new ConnectionNotice();
      notice.open(reason);
      expect(notice.isOpen).toBe(true);
      expect(notice.reason).toBe(reason);
    }
  });

  it('takes every key of the game, and stays open', () => {
    for (const reason of REASONS) {
      const notice = new ConnectionNotice();
      notice.open(reason);
      for (const code of GAME_KEYS) {
        expect(notice.pressKey(code)).toBe(true);
        expect(notice.isOpen).toBe(true);
      }
    }
  });

  it('leaves the keys of the browser to it, and stays open', () => {
    for (const reason of REASONS) {
      const notice = new ConnectionNotice();
      notice.open(reason);
      for (const code of BROWSER_KEYS) {
        expect(notice.pressKey(code)).toBe(false);
        expect(notice.isOpen).toBe(true);
      }
    }
  });

  it('closes once the page is connected again', () => {
    const notice = new ConnectionNotice();
    notice.open('lost');
    notice.close();
    expect(notice.isOpen).toBe(false);
    expect(notice.reason).toBeNull();
    expect(notice.pressKey('Escape')).toBeNull();
  });

  it('tells the village is full for good', () => {
    const notice = new ConnectionNotice();
    notice.open('full');
    notice.close();
    notice.open('lost');
    expect(notice.reason).toBe('full');
  });

  it('turns from the lost connection to the village being full', () => {
    const notice = new ConnectionNotice();
    notice.open('lost');
    notice.open('full');
    notice.close();
    expect(notice.reason).toBe('full');
  });
});

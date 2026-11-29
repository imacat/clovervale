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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/28
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/overlays/restart-confirm Tests for the question whether
 *   to start the game over.
 */

import { describe, expect, it } from 'vitest';

import { RestartConfirm } from '../../src/overlays/restart-confirm.ts';

/** The keys of the game that neither answer nor close the question. */
const OTHER_GAME_KEYS: readonly string[] = [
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
const BROWSER_KEYS: readonly string[] = ['F5', 'F11', 'F12', 'Tab', 'KeyQ'];

/**
 * Makes a question, opened with the R key.
 *
 * @returns {RestartConfirm} The question, open.
 */
function openQuestion(): RestartConfirm {
  const question = new RestartConfirm();
  question.pressKey('KeyR');
  return question;
}

describe('the question whether to start over', () => {
  it('is closed at first, and takes no key but R then', () => {
    const question = new RestartConfirm();
    expect(question.isOpen).toBe(false);
    for (const code of [
      ...OTHER_GAME_KEYS,
      ...BROWSER_KEYS,
      'Enter',
      'Escape',
    ]) {
      expect(question.pressKey(code)).toEqual({
        isHandled: null,
        isConfirmed: false,
      });
      expect(question.isOpen).toBe(false);
    }
  });

  it('opens with R, but not with R held down', () => {
    const held = new RestartConfirm();
    expect(held.pressKey('KeyR', true).isHandled).toBe(true);
    expect(held.isOpen).toBe(false);
    const question = new RestartConfirm();
    expect(question.pressKey('KeyR')).toEqual({
      isHandled: true,
      isConfirmed: false,
    });
    expect(question.isOpen).toBe(true);
  });

  it('answers yes with Enter, and closes', () => {
    for (const code of ['Enter', 'NumpadEnter']) {
      const question: RestartConfirm = openQuestion();
      expect(question.pressKey(code)).toEqual({
        isHandled: true,
        isConfirmed: true,
      });
      expect(question.isOpen).toBe(false);
    }
  });

  it('closes without an answer with Esc or R', () => {
    for (const code of ['Escape', 'KeyR']) {
      const question: RestartConfirm = openQuestion();
      expect(question.pressKey(code)).toEqual({
        isHandled: true,
        isConfirmed: false,
      });
      expect(question.isOpen).toBe(false);
    }
  });

  it('neither answers nor closes with a key held down', () => {
    for (const code of ['Enter', 'Escape', 'KeyR']) {
      const question: RestartConfirm = openQuestion();
      expect(question.pressKey(code, true)).toEqual({
        isHandled: true,
        isConfirmed: false,
      });
      expect(question.isOpen).toBe(true);
    }
  });

  it('takes every other key of the game, and stays open', () => {
    const question: RestartConfirm = openQuestion();
    for (const code of OTHER_GAME_KEYS) {
      expect(question.pressKey(code)).toEqual({
        isHandled: true,
        isConfirmed: false,
      });
      expect(question.isOpen).toBe(true);
    }
  });

  it('leaves the keys of the browser to it, and stays open', () => {
    const question: RestartConfirm = openQuestion();
    for (const code of BROWSER_KEYS) {
      expect(question.pressKey(code)).toEqual({
        isHandled: false,
        isConfirmed: false,
      });
      expect(question.isOpen).toBe(true);
    }
  });

  it('answers yes only while it is open', () => {
    const question = new RestartConfirm();
    expect(question.confirm()).toBe(false);
    question.open();
    expect(question.confirm()).toBe(true);
    expect(question.isOpen).toBe(false);
    expect(question.confirm()).toBe(false);
  });
});

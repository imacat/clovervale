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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/input/input-mode Tests for telling whether the person at
 *   the page plays with a gamepad.
 */

import { describe, expect, it } from 'vitest';

import { InputMode } from '../../src/input/input-mode.ts';

describe('InputMode', () => {
  it('starts off the gamepad', () => {
    expect(new InputMode().isPad).toBe(false);
  });

  it('turns to the gamepad on an input from it, telling the change', () => {
    const mode = new InputMode();
    expect(mode.notice('gamepad')).toBe(true);
    expect(mode.isPad).toBe(true);
  });

  it('tells no change on another input from the same kind', () => {
    const mode = new InputMode();
    mode.notice('gamepad');
    expect(mode.notice('gamepad')).toBe(false);
    expect(mode.isPad).toBe(true);
    expect(new InputMode().notice('keyboard')).toBe(false);
  });

  it('turns back on an input from the keyboard', () => {
    const mode = new InputMode();
    mode.notice('gamepad');
    expect(mode.notice('keyboard')).toBe(true);
    expect(mode.isPad).toBe(false);
  });

  it('turns back on an input from a pointer', () => {
    const mode = new InputMode();
    mode.notice('gamepad');
    expect(mode.notice('pointer')).toBe(true);
    expect(mode.isPad).toBe(false);
  });
});

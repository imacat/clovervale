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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/17
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/figures/clip-choice Tests for choosing the clip to play.
 */

import { describe, expect, it } from 'vitest';

import {
  chooseClip,
  chooseStandingClip,
} from '../../src/figures/clip-choice.ts';

/** The names of the clips of a character. */
const CHARACTER_CLIPS: readonly string[] = ['Idle', 'Walk', 'Slash', 'Die'];

describe('chooseClip', () => {
  it('loops the clips of idling and of walking', () => {
    expect(chooseClip('Idle', CHARACTER_CLIPS)).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
    expect(chooseClip('Walk', CHARACTER_CLIPS)).toEqual({
      name: 'Walk',
      playback: 'loop',
    });
  });

  it('plays the clip of a slash once and holds its last pose', () => {
    expect(chooseClip('Slash', CHARACTER_CLIPS)).toEqual({
      name: 'Slash',
      playback: 'hold',
    });
  });

  it('plays the clips of an attack and of a death once and holds them', () => {
    const monsterClips: readonly string[] = ['Idle', 'Walk', 'Attack', 'Die'];
    expect(chooseClip('Attack', monsterClips)).toEqual({
      name: 'Attack',
      playback: 'hold',
    });
    expect(chooseClip('Die', monsterClips)).toEqual({
      name: 'Die',
      playback: 'hold',
    });
  });

  it('loops the clip of a drink, which the characters lack', () => {
    expect(chooseClip('Drink', [...CHARACTER_CLIPS, 'Drink'])).toEqual({
      name: 'Drink',
      playback: 'loop',
    });
    expect(chooseClip('Drink', CHARACTER_CLIPS)).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
  });

  it('loops the clip of a talk, which the characters lack', () => {
    expect(chooseClip('Talk', [...CHARACTER_CLIPS, 'Talk'])).toEqual({
      name: 'Talk',
      playback: 'loop',
    });
    expect(chooseClip('Talk', CHARACTER_CLIPS)).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
  });

  it('idles when the model lacks the clip', () => {
    expect(chooseClip('Slash', ['Idle', 'Talk'])).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
  });

  it('plays nothing when the model cannot even idle', () => {
    expect(chooseClip('Walk', [])).toBeNull();
    expect(chooseClip('Idle', ['Spin'])).toBeNull();
  });
});

describe('chooseClip for a model that holds a weapon', () => {
  /** The clips of Martha, who stands and walks on her guard when armed. */
  const MARTHA_CLIPS: readonly string[] = [
    'Idle',
    'IdleArmed',
    'Walk',
    'WalkArmed',
    'Attack',
    'Sit',
  ];

  it('plays the armed clip of an action, as the action is played', () => {
    expect(chooseClip('Walk', MARTHA_CLIPS, true)).toEqual({
      name: 'WalkArmed',
      playback: 'loop',
    });
  });

  it('plays the clip of an action without an armed one', () => {
    expect(chooseClip('Attack', MARTHA_CLIPS, true)).toEqual({
      name: 'Attack',
      playback: 'hold',
    });
    expect(chooseClip('Sit', MARTHA_CLIPS, true)).toEqual({
      name: 'Sit',
      playback: 'hold',
    });
  });

  it('plays the unarmed clip of an unarmed model', () => {
    expect(chooseClip('Idle', MARTHA_CLIPS)).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
  });

  it('idles armed for an action it has no clip for', () => {
    expect(chooseClip('Die', MARTHA_CLIPS, true)).toEqual({
      name: 'IdleArmed',
      playback: 'loop',
    });
  });
});

describe('chooseStandingClip', () => {
  it('loops the work of a model that has a clip for it', () => {
    expect(chooseStandingClip(['Idle', 'Work'])).toEqual({
      name: 'Work',
      playback: 'loop',
    });
  });

  it('loops idling for a model without work', () => {
    expect(chooseStandingClip(CHARACTER_CLIPS)).toEqual({
      name: 'Idle',
      playback: 'loop',
    });
  });

  it('plays nothing for a model that can neither work nor idle', () => {
    expect(chooseStandingClip([])).toBeNull();
  });
});

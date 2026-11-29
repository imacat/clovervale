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
 * @module models/tests/model-files Tests for knowing the model files.
 */

import { describe, expect, it } from 'vitest';

import { isModelUsed } from '../src/model-files.ts';

describe('isModelUsed', () => {
  it('knows the required models', () => {
    expect(isModelUsed('character-01.glb')).toBe(true);
    expect(isModelUsed('character-08.glb')).toBe(true);
    expect(isModelUsed('npc-nancy.glb')).toBe(true);
    expect(isModelUsed('wild-dog.glb')).toBe(true);
    expect(isModelUsed('weapon-shop.glb')).toBe(true);
    expect(isModelUsed('fountain.glb')).toBe(true);
  });

  it('takes any properly named NPC', () => {
    expect(isModelUsed('npc-ada.glb')).toBe(true);
    expect(isModelUsed('npc-old-tom.glb')).toBe(true);
  });

  it('takes any properly named prop', () => {
    expect(isModelUsed('prop-rock.glb')).toBe(true);
    expect(isModelUsed('prop-great-tree.glb')).toBe(true);
  });

  it('rejects the files the game does not use', () => {
    expect(isModelUsed('character-09.glb')).toBe(false);
    expect(isModelUsed('npc-.glb')).toBe(false);
    expect(isModelUsed('npc-Nancy.glb')).toBe(false);
    expect(isModelUsed('prop-.glb')).toBe(false);
    expect(isModelUsed('prop-Rock.glb')).toBe(false);
    expect(isModelUsed('prop-rock.gltf')).toBe(false);
    expect(isModelUsed('index.json')).toBe(false);
  });
});

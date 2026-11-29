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
 * @module client/tests/figures/figure-copies Tests for making the figures of
 *   the players, the villagers and the monsters.
 */

import { Camera, Group, Layers, Mesh } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { CHARACTER_FILES, MODEL_FILES } from '@clovervale/models';

import {
  createMonsterFigure,
  createPlayerFigure,
  createVillagerFigure,
} from '../../src/figures/figure-copies.ts';
import type { Figure } from '../../src/figures/player-figures.ts';
import { MONSTER_MODELS } from '../../src/models/model-catalog.ts';
import type { LoadedModel } from '../../src/models/model-loader.ts';
import { FAR_SHADOW_LAYER } from '../../src/scenery/shadow-layers.ts';

/**
 * Creates a model of a single mesh.
 *
 * @param {string} file - The file name of the model.
 * @returns {LoadedModel} The model, with no animation clips.
 */
function createModel(file: string): LoadedModel {
  const root = new Group();
  root.add(new Mesh());
  return { file, root, clips: [] };
}

describe('figure copies', () => {
  it('casts the far shadows of every character, and the near ones', () => {
    const player: string = CHARACTER_FILES[0] ?? '';
    const models: LoadedModel[] = [
      player,
      MODEL_FILES.toby,
      MONSTER_MODELS['village-dog'].file,
      MONSTER_MODELS.martha.file,
    ].map(createModel);
    const figures: (Figure | null)[] = [
      createPlayerFigure(models, 1),
      createVillagerFigure(models, MODEL_FILES.toby),
      createMonsterFigure(models, 'village-dog'),
      createMonsterFigure(models, 'martha'),
    ];
    const far = new Layers();
    far.set(FAR_SHADOW_LAYER);
    const near: Layers = new Camera().layers;
    for (const figure of figures) {
      if (figure === null) {
        throw new Error('A figure is missing.');
      }
      figure.root.traverse((node: Object3D) => {
        expect(node.layers.test(far)).toBe(true);
        expect(node.layers.test(near)).toBe(true);
        expect(node.castShadow).toBe(true);
      });
    }
  });
});

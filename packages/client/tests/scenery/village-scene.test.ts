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
 * @module client/tests/scenery/village-scene Tests for building the village.
 */

import { DirectionalLight, Group, Mesh } from 'three';
import type { Layers, Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { MODEL_FILES } from '@clovervale/models';
import { CAVE_CONTAINERS } from '@clovervale/shared';
import type { ModelId } from '@clovervale/shared';

import type { LoadedModel } from '../../src/models/model-loader.ts';
import { createVillageScene } from '../../src/scenery/village-scene.ts';

/**
 * Creates a model of a single mesh.
 *
 * @param {ModelId} model - The identifier of the model.
 * @returns {LoadedModel} The model, with no animation clips.
 */
function createModel(model: ModelId): LoadedModel {
  const root = new Group();
  root.add(new Mesh());
  return { file: MODEL_FILES[model], root, clips: [] };
}

describe('createVillageScene', () => {
  it('casts the far shadows of the large models and villagers alone', () => {
    const { scene, populate } = createVillageScene();
    const lights: DirectionalLight[] = scene.children.filter(
      (child: Object3D): child is DirectionalLight =>
        child instanceof DirectionalLight,
    );
    const far: Layers | undefined = lights.toSorted(
      (a: DirectionalLight, b: DirectionalLight) =>
        b.shadow.camera.right - a.shadow.camera.right,
    )[0]?.shadow.camera.layers;
    if (far === undefined) {
      throw new Error('The village has no far shadows.');
    }
    const farCasters: ModelId[] = [
      'great-tree',
      'chief-house',
      'palisade-gate',
      'nancy',
      'guard',
    ];
    const nearCasters: ModelId[] = ['barrel', 'herb-crate', 'fence'];
    const models: LoadedModel[] = [...farCasters, ...nearCasters].map(
      createModel,
    );
    populate(models);
    models.forEach((model: LoadedModel, index: number) => {
      const isFarCaster: boolean = index < farCasters.length;
      model.root.traverse((node: Object3D) => {
        expect([model.file, node.layers.test(far)]).toEqual([
          model.file,
          isFarCaster,
        ]);
      });
    });
  });

  it('shows nothing different for the containers looted', () => {
    const { scene, populate, showLooted } = createVillageScene();
    const models: ModelId[] = ['barrel', 'herb-crate', 'fence'];
    populate(models.map(createModel));
    const listNodes = (): [string, boolean][] => {
      const nodes: [string, boolean][] = [];
      scene.traverse((node: Object3D) => {
        nodes.push([node.uuid, node.visible]);
      });
      return nodes;
    };
    const before: [string, boolean][] = listNodes();
    showLooted(CAVE_CONTAINERS.map((_, id: number) => id));
    expect(listNodes()).toEqual(before);
  });
});

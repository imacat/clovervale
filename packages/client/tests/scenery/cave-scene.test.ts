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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/20
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/scenery/cave-scene Tests for the light of the cave and
 *   its looted containers.
 */

import { Group, Mesh } from 'three';
import { describe, expect, it } from 'vitest';

import { MODEL_FILES } from '@clovervale/models';
import {
  CAVE_CONTAINERS,
  CAVE_CONTAINER_MODELS,
  NOON,
  findPhaseTime,
} from '@clovervale/shared';
import type { ModelId } from '@clovervale/shared';

import type { MapScene } from '../../src/maps/map-scene.ts';
import type { LoadedModel } from '../../src/models/model-loader.ts';
import {
  createCaveScene,
  findMouthLight,
} from '../../src/scenery/cave-scene.ts';
import type { CaveScene, MouthLight } from '../../src/scenery/cave-scene.ts';

/** Midnight, as a time of day. */
const MIDNIGHT = 0;

/**
 * Finds the brightest channel of the color of the mouth of the burrow.
 *
 * @param {MouthLight} light - The light at the mouth.
 * @returns {number} The brightest channel, from 0.
 */
function findBrightest(light: MouthLight): number {
  const { r, g, b } = light.color;
  return Math.max(r, g, b);
}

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

describe('findMouthLight', () => {
  it('shows white daylight at noon, at full strength', () => {
    const light: MouthLight = findMouthLight(NOON);
    const { r, g, b } = light.color;
    expect(Math.min(r, g, b)).toBeGreaterThan(0.8 * findBrightest(light));
    expect(light.strength).toBe(1);
  });

  it('shows warmer, dimmer light at dusk and at dawn', () => {
    const noon: MouthLight = findMouthLight(NOON);
    for (const phase of ['dusk', 'dawn'] as const) {
      const light: MouthLight = findMouthLight(findPhaseTime(phase, 0.5));
      expect(light.color.r).toBeGreaterThan(light.color.b * 1.2);
      expect(findBrightest(light)).toBeLessThan(findBrightest(noon));
      expect(light.strength).toBeLessThan(noon.strength);
    }
  });

  it('shows dim blue moonlight at night, dimmer than at dusk', () => {
    const night: MouthLight = findMouthLight(MIDNIGHT);
    const dusk: MouthLight = findMouthLight(findPhaseTime('dusk', 0.5));
    expect(night.color.b).toBeGreaterThan(night.color.r);
    expect(findBrightest(night)).toBeGreaterThan(0);
    expect(findBrightest(night)).toBeLessThan(findBrightest(dusk));
    expect(night.strength).toBeLessThan(dusk.strength);
  });
});

describe('createCaveScene', () => {
  it('shows the containers looted open and the others shut', () => {
    const cave: CaveScene = createCaveScene();
    const id: number = CAVE_CONTAINERS.findIndex(
      (container) => container.kind === 'chest',
    );
    const { closed, open } = CAVE_CONTAINER_MODELS.chest;
    const shut: LoadedModel = createModel(closed);
    const opened: LoadedModel = createModel(open);
    cave.populate([shut, opened]);
    const map: MapScene = cave;
    map.showLooted([id]);
    expect([shut.root.visible, opened.root.visible]).toEqual([false, true]);
    expect(cave.describeContainers()[id]).toBe(true);
    map.showLooted([]);
    expect([shut.root.visible, opened.root.visible]).toEqual([true, false]);
    expect(cave.describeContainers()[id]).toBe(false);
  });
});

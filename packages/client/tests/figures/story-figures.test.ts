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
 * @module client/tests/figures/story-figures Tests for showing the villagers as
 *   the story has them shown.
 */

import { Scene } from 'three';
import { describe, expect, it } from 'vitest';

import { VILLAGERS, getVillager } from '@clovervale/shared';
import type { MapId, Villager, VillagerId } from '@clovervale/shared';

import type { Viewport } from '../../src/camera/viewport.ts';
import type { RadarMark } from '../../src/figures/figure-set.ts';
import { StoryFigures } from '../../src/figures/story-figures.ts';
import type {
  FigureContext,
  VillagerFigure,
} from '../../src/figures/villager-figure.ts';
import { ModelLibrary } from '../../src/models/model-library.ts';
import { PlayerRecord } from '../../src/netcode/player-record.ts';
import { Translator } from '../../src/words/translator.ts';

/** The figure of a villager that remembers the scene it is given. */
class SceneTakingFigure implements VillagerFigure {
  /** The villager. */
  readonly villager: Villager;
  /** Whether the villager moves around its map, which it does not. */
  readonly movesAround = false;
  /** The scene the figure was given, or `null` before it is given one. */
  scene: Scene | null = null;

  /**
   * Makes the figure of a villager.
   *
   * @param {Villager} villager - The villager.
   */
  constructor(villager: Villager) {
    this.villager = villager;
  }

  /**
   * Remembers the scene.
   *
   * @param {Scene} scene - The scene of the map of the villager.
   */
  useModels(scene: Scene): void {
    this.scene = scene;
  }

  /**
   * Finds no head.
   *
   * @returns {null} No head.
   */
  findHeadTop(): null {
    return null;
  }

  /**
   * Says no line.
   *
   * @returns {boolean} That it does not.
   */
  canSay(): boolean {
    return false;
  }

  /** Shows nothing. */
  show(): void {
    // Nothing is shown.
  }

  /** Does nothing over time. */
  update(): void {
    // Nothing goes on.
  }

  /** Forgets nothing. */
  clear(): void {
    // Nothing was shown.
  }

  /**
   * Marks nothing on the radar.
   *
   * @returns {readonly RadarMark[]} No marks.
   */
  listRadarMarks(): readonly RadarMark[] {
    return [];
  }
}

/** What the figures are shown with, none of which the tests use. */
const CONTEXT: FigureContext = {
  models: new ModelLibrary(),
  speech: {
    say: () => {
      // Nothing is said.
    },
    follow: () => {
      // Nothing is followed.
    },
    describe: () => null,
  },
  record: new PlayerRecord([]),
  readViewport: (): Viewport => {
    throw new Error('No view is shown.');
  },
  isInDialogue: () => false,
};

describe('StoryFigures', () => {
  it('gives each figure the scene of the map of its villager', () => {
    const maps: Record<MapId, { readonly scene: Scene }> = {
      village: { scene: new Scene() },
      cave: { scene: new Scene() },
    };
    const take = (id: VillagerId): SceneTakingFigure =>
      new SceneTakingFigure(getVillager(id));
    const figures: Record<VillagerId, SceneTakingFigure> = {
      nancy: take('nancy'),
      emma: take('emma'),
      martha: take('martha'),
      toby: take('toby'),
      basil: take('basil'),
      guard: take('guard'),
      edwin: take('edwin'),
    };
    const story = new StoryFigures(CONTEXT, new Translator(), figures);
    story.useModels(maps);
    expect(getVillager('edwin').map).toBe('cave');
    for (const villager of VILLAGERS) {
      expect(figures[villager.id].scene).toBe(maps[villager.map].scene);
    }
  });
});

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/figures/monster-figures Tests for showing the monsters.
 */

import { AnimationClip, NumberKeyframeTrack, Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { PITCHFORK_BONE } from '@clovervale/models';
import { MONSTER_KINDS } from '@clovervale/shared';
import type { MonsterAttitude, MonsterState } from '@clovervale/shared';

import type { FigureFrame } from '../../src/figures/figure-set.ts';
import { MonsterFigures } from '../../src/figures/monster-figures.ts';
import type { MonsterView } from '../../src/figures/monster-figures.ts';
import type { Figure } from '../../src/figures/player-figures.ts';

/** A monster to show. */
const MONSTER: MonsterState = {
  id: 1,
  kind: 'village-dog',
  x: 10,
  z: 8,
  yaw: -90,
  action: 'Idle',
  actionCount: 0,
  health: MONSTER_KINDS['village-dog'].health,
  mode: 'idle',
};

/**
 * Creates a model of the monster, with the clips the monster has.
 *
 * @returns {Figure} The model.
 */
function createFigure(): Figure {
  const root = new Object3D();
  const jaw = new Object3D();
  jaw.name = 'jaw';
  root.add(jaw);
  const clips: AnimationClip[] = ['Idle', 'Attack', 'Die'].map(
    (name: string) =>
      new AnimationClip(name, -1, [
        new NumberKeyframeTrack('jaw.position[y]', [0, 0.6], [0, 1]),
      ]),
  );
  return { root, clips };
}

/**
 * Makes a frame that shows the monsters.
 *
 * @param {readonly MonsterState[]} monsters - The monsters.
 * @param {ReadonlyMap<number, MonsterAttitude>} attitudes - How each
 *   monster stands toward the player of the page, by its identifier.
 * @returns {FigureFrame} The frame.
 */
function makeMonsterFrame(
  monsters: readonly MonsterState[],
  attitudes: ReadonlyMap<number, MonsterAttitude> = new Map(),
): FigureFrame {
  return {
    map: 'village',
    ownId: null,
    view: { players: [], monsters, attitudes, lag: 0, time: null },
    latestMonsters: null,
    shownStep: null,
    items: null,
    ownMotion: null,
    ownStep: 0,
    areMonstersPaused: false,
  };
}

/**
 * Finds the only monster that is shown.
 *
 * @param {MonsterFigures} figures - The monsters that are shown.
 * @returns {MonsterView} The monster.
 * @throws {Error} If there is not exactly one.
 */
function findOnly(figures: MonsterFigures): MonsterView {
  const views: MonsterView[] = figures.describeMonsters();
  const [only] = views;
  if (only === undefined || views.length !== 1) {
    throw new Error(`${String(views.length)} monsters are shown.`);
  }
  return only;
}

describe('MonsterFigures', () => {
  it('marks each monster on the radar as it stands toward the player', () => {
    const figures = new MonsterFigures(new Object3D(), createFigure);
    const martha: MonsterState = {
      ...MONSTER,
      id: 2,
      kind: 'martha',
      x: -4,
      z: 3,
      health: MONSTER_KINDS.martha.health,
    };
    const unknown: MonsterState = { ...MONSTER, id: 3 };
    const frame: FigureFrame = makeMonsterFrame(
      [MONSTER, martha, unknown],
      new Map<number, MonsterAttitude>([
        [1, 'defeated'],
        [2, 'friendly'],
      ]),
    );
    figures.show(frame);
    expect(figures.listRadarMarks(frame)).toEqual([
      { id: 'monster:1', x: 10, z: 8, type: 'beast', status: 'defeated' },
      { id: 'monster:2', x: -4, z: 3, type: 'villager', status: 'friendly' },
    ]);
  });

  it('shows a monster where it is told, as it is told', () => {
    const scene = new Object3D();
    const figures = new MonsterFigures(scene, createFigure);
    figures.show(makeMonsterFrame([MONSTER]));
    const view: MonsterView = findOnly(figures);
    expect(view).toMatchObject({ id: 1, x: 10, z: 8, clip: 'Idle' });
    expect(view.yaw).toBeCloseTo(-90);
    expect(view.health).toBe(1);
    expect(scene.children).toHaveLength(1);
  });

  it('plays the clip of a new action, and shows its health', () => {
    const scene = new Object3D();
    const figures = new MonsterFigures(scene, createFigure);
    figures.show(makeMonsterFrame([MONSTER]));
    figures.show(makeMonsterFrame([
      { ...MONSTER, action: 'Attack', actionCount: 1, health: 30 },
    ]));
    expect(findOnly(figures)).toMatchObject({ clip: 'Attack', health: 0.5 });
    figures.show(makeMonsterFrame([
      { ...MONSTER, action: 'Die', actionCount: 2, health: 0, mode: 'dead' },
    ]));
    expect(findOnly(figures)).toMatchObject({ clip: 'Die', health: 0 });
  });

  it('shows several monsters, each against the full health of its kind', () => {
    const scene = new Object3D();
    const figures = new MonsterFigures(scene, createFigure);
    const caveHealth: number = MONSTER_KINDS['cave-dog'].health;
    figures.show(makeMonsterFrame([
      { ...MONSTER, kind: 'cave-dog', health: caveHealth / 2 },
      { ...MONSTER, id: 2, kind: 'cave-dog', x: 4, health: caveHealth },
    ]));
    expect(figures.describeMonsters()).toMatchObject([
      { id: 1, x: 10, health: 0.5 },
      { id: 2, x: 4, health: 1 },
    ]);
    expect(scene.children).toHaveLength(2);
  });

  it('takes a monster away once it is gone', () => {
    const scene = new Object3D();
    const figures = new MonsterFigures(scene, createFigure);
    figures.show(makeMonsterFrame([MONSTER]));
    figures.show(makeMonsterFrame([]));
    expect(figures.describeMonsters()).toEqual([]);
    expect(scene.children).toEqual([]);
  });

  it('leaves out a monster while there is no model to show it with', () => {
    const scene = new Object3D();
    let figure: Figure | null = null;
    const figures = new MonsterFigures(scene, () => figure);
    figures.show(makeMonsterFrame([MONSTER]));
    expect(figures.describeMonsters()).toEqual([]);
    figure = createFigure();
    figures.show(makeMonsterFrame([MONSTER]));
    expect(findOnly(figures).clip).toBe('Idle');
  });

  it('shows Martha with her pitchfork as told, and her health as she fights', () => {
    const scene = new Object3D();
    const figures = new MonsterFigures(scene, () => {
      const figure: Figure = createFigure();
      const pitchfork = new Object3D();
      pitchfork.name = PITCHFORK_BONE;
      figure.root.add(pitchfork);
      return figure;
    });
    const martha: MonsterState = {
      ...MONSTER,
      kind: 'martha',
      health: MONSTER_KINDS.martha.health,
    };
    figures.show(makeMonsterFrame([{ ...martha, mode: 'idle', isArmed: false }]));
    expect(findOnly(figures)).toMatchObject({
      isBarShown: false,
      isWeaponShown: false,
    });
    figures.show(makeMonsterFrame([{ ...martha, mode: 'talk', isArmed: true }]));
    expect(findOnly(figures)).toMatchObject({
      isBarShown: false,
      isWeaponShown: true,
    });
    figures.show(makeMonsterFrame([{ ...martha, mode: 'chase', isArmed: true }]));
    expect(findOnly(figures)).toMatchObject({
      isBarShown: true,
      isWeaponShown: true,
    });
    figures.show(makeMonsterFrame([
      { ...martha, mode: 'sit', health: 0, isArmed: true },
    ]));
    expect(findOnly(figures)).toMatchObject({ isBarShown: false });
    figures.show(makeMonsterFrame([{ ...martha, mode: 'return', isArmed: false }]));
    expect(findOnly(figures)).toMatchObject({ isWeaponShown: false });
  });
});

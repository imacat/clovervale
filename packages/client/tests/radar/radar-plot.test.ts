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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/3
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/radar/radar-plot Tests for where things fall on the
 *   radar, and how its marks are drawn from frame to frame.
 */

import { describe, expect, it } from 'vitest';

import type { GroundVector } from '@clovervale/shared';

import type {
  RadarMark,
  RadarMarkStatus,
} from '../../src/figures/figure-set.ts';
import {
  RadarMarks,
  findArrowTurn,
  findMarkLook,
  findNorth,
  isOnRadar,
  plotOnRadar,
} from '../../src/radar/radar-plot.ts';
import type { PlottedMark, RadarPoint } from '../../src/radar/radar-plot.ts';

/** Where the player of the page stands. */
const MIDDLE: GroundVector = { x: 3, z: -2 };

/** The time of a frame, in seconds. */
const FRAME = 0.1;

/**
 * Checks that a point on the radar is where it is expected.
 *
 * @param {RadarPoint} point - The point.
 * @param {number} x - How far to the right it is expected.
 * @param {number} y - How far down it is expected.
 */
function expectPoint(point: RadarPoint, x: number, y: number): void {
  expect(point.x).toBeCloseTo(x);
  expect(point.y).toBeCloseTo(y);
}

describe('where things fall on the radar', () => {
  it('puts the way the camera looks up, and its right to the right', () => {
    // Looking toward +Z, the right of the camera is toward -X.
    expectPoint(plotOnRadar({ x: 3, z: 8 }, MIDDLE, 0), 0, -0.5);
    expectPoint(plotOnRadar({ x: -2, z: -2 }, MIDDLE, 0), 0.25, 0);
    // Looking toward +X, the right of the camera is toward +Z.
    expectPoint(plotOnRadar({ x: 13, z: -2 }, MIDDLE, 90), 0, -0.5);
    expectPoint(plotOnRadar({ x: 3, z: 3 }, MIDDLE, 90), 0.25, 0);
  });

  it('shows what lies within its reach, and nothing beyond', () => {
    expect(isOnRadar(plotOnRadar({ x: 3, z: 17.9 }, MIDDLE, 30))).toBe(true);
    expect(isOnRadar(plotOnRadar({ x: 3, z: 18.1 }, MIDDLE, 30))).toBe(false);
  });

  it('puts north on the rim, turning with the camera', () => {
    expectPoint(findNorth(180), 0, -1);
    expectPoint(findNorth(0), 0, 1);
    expectPoint(findNorth(90), -1, 0);
  });

  it('turns the arrow from the way the camera looks', () => {
    expect(findArrowTurn(40, 40)).toBe(0);
    expect(findArrowTurn(0, 90)).toBe(90);
  });
});

/**
 * Makes the mark of a beast.
 *
 * @param {string} id - Who the beast is.
 * @param {number} z - Where it is shown along the Z axis, in meters.
 * @param {RadarMarkStatus} status - How it stands toward the player.
 * @returns {RadarMark} The mark.
 */
function markBeast(id: string, z: number, status: RadarMarkStatus): RadarMark {
  return { id, x: 3, z, type: 'beast', status };
}

describe('how a mark is drawn', () => {
  it('draws another player as a white square', () => {
    expect(findMarkLook('player', 'friendly')).toEqual({
      shape: 'square',
      color: 'white',
    });
  });

  it('draws a villager as a circle, but as a triangle while hostile', () => {
    expect(findMarkLook('villager', 'friendly')).toEqual({
      shape: 'circle',
      color: 'blue',
    });
    expect(findMarkLook('villager', 'hostile')).toEqual({
      shape: 'triangle',
      color: 'red',
    });
    expect(findMarkLook('villager', 'defeated')).toEqual({
      shape: 'circle',
      color: 'gray',
    });
  });

  it('draws a beast as a triangle, red while alive and gray once dead', () => {
    expect(findMarkLook('beast', 'hostile')).toEqual({
      shape: 'triangle',
      color: 'red',
    });
    expect(findMarkLook('beast', 'defeated')).toEqual({
      shape: 'triangle',
      color: 'gray',
    });
  });
});

describe('RadarMarks', () => {
  /**
   * Plots marks around the middle, the camera looking toward +Z.
   *
   * @param {RadarMarks} marks - The marks drawn from frame to frame.
   * @param {readonly RadarMark[]} shown - The marks of the figures.
   * @returns {(number | null)[]} How far each mark drawn has flashed.
   */
  function readFlashes(
    marks: RadarMarks,
    shown: readonly RadarMark[],
  ): (number | null)[] {
    return marks
      .plot(shown, MIDDLE, 0, FRAME)
      .map((mark: PlottedMark) => mark.flash);
  }

  /**
   * Plots the mark of a single dog around the middle, the camera looking
   * toward +Z.
   *
   * @param {RadarMarks} marks - The marks drawn from frame to frame.
   * @param {number} z - Where the dog is shown along the Z axis, in meters.
   * @param {RadarMarkStatus} status - How it stands toward the player.
   * @returns {(number | null)[]} How far its mark has flashed, if drawn.
   */
  function flashDog(
    marks: RadarMarks,
    z: number,
    status: RadarMarkStatus,
  ): (number | null)[] {
    return readFlashes(marks, [markBeast('monster:1', z, status)]);
  }

  it('draws only the marks within its reach', () => {
    const plotted: PlottedMark[] = new RadarMarks().plot(
      [
        markBeast('monster:1', 5, 'hostile'),
        markBeast('monster:2', 40, 'hostile'),
      ],
      MIDDLE,
      0,
      FRAME,
    );
    expect(plotted.map((mark: PlottedMark) => mark.id)).toEqual([
      'monster:1',
    ]);
  });

  it('flashes a hostile mark once as it comes within reach', () => {
    const marks = new RadarMarks();
    expect(flashDog(marks, 30, 'hostile')).toEqual([]);
    expect(flashDog(marks, 17, 'hostile')).toEqual([0]);
    const [next] = flashDog(marks, 16, 'hostile');
    expect(next).toBeGreaterThan(0);
    for (let frame = 0; frame < 10; frame++) {
      flashDog(marks, 16, 'hostile');
    }
    expect(flashDog(marks, 16, 'hostile')).toEqual([null]);
  });

  it('tells a hostile figure coming on from one already there', () => {
    const marks = new RadarMarks();
    for (let frame = 0; frame < 10; frame++) {
      flashDog(marks, 5, 'hostile');
    }
    // The newcomer comes on right where the first one stands.
    expect(
      readFlashes(marks, [
        markBeast('monster:1', 5, 'hostile'),
        markBeast('monster:2', 5, 'hostile'),
      ]),
    ).toEqual([null, 0]);
  });

  it('flashes a mark that turns hostile within reach', () => {
    const marks = new RadarMarks();
    expect(flashDog(marks, 5, 'friendly')).toEqual([null]);
    expect(flashDog(marks, 5, 'hostile')).toEqual([0]);
  });

  it('comes on afresh once it forgets', () => {
    const marks = new RadarMarks();
    flashDog(marks, 5, 'hostile');
    flashDog(marks, 5, 'hostile');
    marks.forget();
    expect(flashDog(marks, 5, 'hostile')).toEqual([0]);
  });
});

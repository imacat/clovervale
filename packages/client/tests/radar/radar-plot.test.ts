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

import type { RadarMark } from '../../src/figures/figure-set.ts';
import {
  RadarMarks,
  findArrowTurn,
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

describe('RadarMarks', () => {
  /**
   * Plots a single mark around the middle, the camera looking toward +Z.
   *
   * @param {RadarMarks} marks - The marks drawn from frame to frame.
   * @param {RadarMark} mark - The mark.
   * @returns {PlottedMark | undefined} The mark drawn, if any.
   */
  function plotOne(
    marks: RadarMarks,
    mark: RadarMark,
  ): PlottedMark | undefined {
    return marks.plot([mark], MIDDLE, 0, FRAME)[0];
  }

  it('draws each kind of mark in its own shape', () => {
    const plotted: PlottedMark[] = new RadarMarks().plot(
      [
        { x: 3, z: 0, kind: 'player' },
        { x: 6, z: 0, kind: 'friendly' },
        { x: 9, z: 0, kind: 'hostile' },
        { x: 3, z: 40, kind: 'hostile' },
      ],
      MIDDLE,
      0,
      FRAME,
    );
    expect(plotted.map((mark: PlottedMark) => mark.shape)).toEqual([
      'square',
      'circle',
      'triangle',
    ]);
  });

  it('flashes a hostile mark once as it comes within reach', () => {
    const marks = new RadarMarks();
    expect(plotOne(marks, { x: 3, z: 30, kind: 'hostile' })).toBeUndefined();
    expect(plotOne(marks, { x: 3, z: 17.5, kind: 'hostile' })?.flash).toBe(0);
    expect(
      plotOne(marks, { x: 3, z: 17.3, kind: 'hostile' })?.flash,
    ).toBeGreaterThan(0);
    for (let frame = 0; frame < 10; frame++) {
      plotOne(marks, { x: 3, z: 17.3, kind: 'hostile' });
    }
    expect(plotOne(marks, { x: 3, z: 17.3, kind: 'hostile' })?.flash).toBe(
      null,
    );
  });

  it('flashes a mark that turns hostile within reach', () => {
    const marks = new RadarMarks();
    expect(plotOne(marks, { x: 3, z: 5, kind: 'friendly' })?.flash).toBe(null);
    expect(plotOne(marks, { x: 3, z: 5, kind: 'hostile' })?.flash).toBe(0);
  });

  it('keeps the shape of a mark once it is defeated', () => {
    const marks = new RadarMarks();
    plotOne(marks, { x: 3, z: 5, kind: 'friendly' });
    expect(plotOne(marks, { x: 3, z: 5, kind: 'defeated' })).toMatchObject({
      kind: 'defeated',
      shape: 'circle',
    });
  });

  it('draws a defeated mark new to it as a hostile one', () => {
    expect(
      plotOne(new RadarMarks(), { x: 3, z: 5, kind: 'defeated' })?.shape,
    ).toBe('triangle');
  });

  it('comes on afresh once it forgets', () => {
    const marks = new RadarMarks();
    plotOne(marks, { x: 3, z: 5, kind: 'hostile' });
    plotOne(marks, { x: 3, z: 5, kind: 'hostile' });
    marks.forget();
    expect(plotOne(marks, { x: 3, z: 5, kind: 'hostile' })?.flash).toBe(0);
  });
});

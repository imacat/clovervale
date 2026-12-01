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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/camera/close-up Tests for the camera that comes close
 *   in front of the player of the page, and goes back.
 */

import { describe, expect, it } from 'vitest';

import {
  CLOSE_UP_DISTANCE,
  CLOSE_UP_DURATION,
  CLOSE_UP_ELEVATION,
  CloseUp,
  findCloseUpOrbit,
} from '../../src/camera/close-up.ts';
import type { Orbit } from '../../src/camera/close-up.ts';

/** Where the camera stands before it comes close. */
const HOME: Orbit = { distance: 15, heading: 10, elevation: 30 };

/** Where the camera stands close, in front of a player facing +X. */
const CLOSE: Orbit = findCloseUpOrbit(90, 2);

/**
 * Expects an orbit to be another, nearly.
 *
 * @param {Orbit | null} orbit - The orbit.
 * @param {Orbit} expected - The orbit expected.
 */
function expectOrbit(orbit: Orbit | null, expected: Orbit): void {
  expect(orbit).not.toBeNull();
  expect(orbit?.distance).toBeCloseTo(expected.distance);
  expect(orbit?.heading).toBeCloseTo(expected.heading);
  expect(orbit?.elevation).toBeCloseTo(expected.elevation);
}

/**
 * Makes a close-up that has come all the way close.
 *
 * @returns {CloseUp} The close-up.
 */
function comeClose(): CloseUp {
  const closeUp = new CloseUp();
  closeUp.steer(CLOSE_UP_DURATION, HOME, CLOSE);
  return closeUp;
}

describe('the close-up of the camera', () => {
  it('stands close in front of a player, looking back at it', () => {
    expect(findCloseUpOrbit(90, 2)).toEqual({
      distance: CLOSE_UP_DISTANCE,
      heading: -90,
      elevation: CLOSE_UP_ELEVATION,
    });
    expect(findCloseUpOrbit(-150, 2).heading).toBeCloseTo(30);
  });

  it('looks down no less steeply than the map allows', () => {
    expect(findCloseUpOrbit(0, 40).elevation).toBe(40);
  });

  it('leaves the camera alone while it has not come close', () => {
    const closeUp = new CloseUp();
    expect(closeUp.steer(0.1, HOME, null)).toBeNull();
    expect(closeUp.isActive).toBe(false);
  });

  it('comes close smoothly over its duration, and stays there', () => {
    const closeUp = new CloseUp();
    expectOrbit(closeUp.steer(0, HOME, CLOSE), HOME);
    expect(closeUp.isActive).toBe(true);
    const half: Orbit | null = closeUp.steer(
      CLOSE_UP_DURATION / 2,
      HOME,
      CLOSE,
    );
    expectOrbit(half, {
      distance: (HOME.distance + CLOSE.distance) / 2,
      heading: (HOME.heading + CLOSE.heading) / 2,
      elevation: (HOME.elevation + CLOSE.elevation) / 2,
    });
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION / 2, HOME, CLOSE), CLOSE);
    expectOrbit(closeUp.steer(1, HOME, CLOSE), CLOSE);
  });

  it('eases in, moving least at first', () => {
    const closeUp = new CloseUp();
    const step: number = CLOSE_UP_DURATION / 10;
    const first: Orbit | null = closeUp.steer(step, HOME, CLOSE);
    const second: Orbit | null = closeUp.steer(step, HOME, CLOSE);
    const firstMove: number = HOME.distance - (first?.distance ?? 0);
    const secondMove: number =
      (first?.distance ?? 0) - (second?.distance ?? 0);
    expect(firstMove).toBeGreaterThan(0);
    expect(secondMove).toBeGreaterThan(firstMove);
  });

  it('turns the short way round', () => {
    const closeUp = new CloseUp();
    const behind: Orbit = { ...HOME, heading: 170 };
    const front: Orbit = { ...CLOSE, heading: -170 };
    const half: Orbit | null = closeUp.steer(
      CLOSE_UP_DURATION / 2,
      behind,
      front,
    );
    expect(Math.abs(half?.heading ?? 0)).toBeCloseTo(180);
  });

  it('keeps where the camera stood as it started to come close', () => {
    const closeUp = new CloseUp();
    closeUp.steer(CLOSE_UP_DURATION / 2, HOME, CLOSE);
    const moved: Orbit = { distance: 7, heading: 50, elevation: 20 };
    closeUp.steer(CLOSE_UP_DURATION / 2, moved, CLOSE);
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION, moved, null), HOME);
  });

  it('goes back smoothly to where the camera stood, then lets go', () => {
    const closeUp: CloseUp = comeClose();
    const half: Orbit | null = closeUp.steer(
      CLOSE_UP_DURATION / 2,
      CLOSE,
      null,
    );
    expect(half?.distance).toBeCloseTo(
      (HOME.distance + CLOSE.distance) / 2,
    );
    expect(closeUp.isActive).toBe(true);
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION / 2, CLOSE, null), HOME);
    expect(closeUp.isActive).toBe(false);
    expect(closeUp.steer(0.1, CLOSE, null)).toBeNull();
  });

  it('goes back from partway as quickly as it came', () => {
    const closeUp = new CloseUp();
    closeUp.steer(CLOSE_UP_DURATION / 4, HOME, CLOSE);
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION / 4, CLOSE, null), HOME);
    expect(closeUp.isActive).toBe(false);
  });

  it('comes close again from wherever it was going back from', () => {
    const closeUp: CloseUp = comeClose();
    closeUp.steer(CLOSE_UP_DURATION / 2, CLOSE, null);
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION / 2, HOME, CLOSE), CLOSE);
    expectOrbit(closeUp.steer(CLOSE_UP_DURATION, CLOSE, null), HOME);
  });

  it('forgets everything once stopped', () => {
    const closeUp: CloseUp = comeClose();
    closeUp.stop();
    expect(closeUp.isActive).toBe(false);
    expect(closeUp.steer(0.1, HOME, null)).toBeNull();
  });
});

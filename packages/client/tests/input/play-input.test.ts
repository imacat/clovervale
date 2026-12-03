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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/30
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/input/play-input Tests for telling the server which
 *   way the devices walk the player.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SIMULATION_RATE } from '@clovervale/shared';
import type { GroundVector, PlayerInput } from '@clovervale/shared';

import type { CameraTurn } from '../../src/input/camera-keys.ts';
import type { InputDevice } from '../../src/input/input-device.ts';
import { PlayInput } from '../../src/input/play-input.ts';
import { MoveKeys } from '../../src/input/player-input.ts';

/** How fast the camera turns while the player walks, in degrees a second. */
const TURN_SPEED = 45;

/** How long the player walks while the camera turns, in seconds. */
const WALK_SECONDS = 5;

/**
 * A keyboard that holds W and D down, walking the player diagonally ahead
 * and to the right of the way the camera looks.
 */
class DiagonalKeys implements InputDevice {
  /** The keys held down. */
  readonly #keys = new MoveKeys();
  /** Whether it holds the camera, which it never does. */
  readonly isHeld = false;

  /** Holds W and D down. */
  constructor() {
    this.#keys.pressKey('KeyW');
    this.#keys.pressKey('KeyD');
  }

  /**
   * Resolves no turn of the camera.
   *
   * @returns {CameraTurn} No turn.
   */
  resolveTurn(): CameraTurn {
    return { orbit: 0, tilt: 0 };
  }

  /** Listens to nothing. */
  listen(): void {
    // The keys are held down from the start.
  }

  /**
   * Reads nothing at a frame.
   *
   * @returns {number} 1, as it does not zoom.
   */
  read(): number {
    return 1;
  }

  /**
   * Resolves the direction W and D walk the player in.
   *
   * @param {number} heading - The way the camera looks, in degrees.
   * @returns {GroundVector} The direction.
   */
  resolveDirection(heading: number): GroundVector {
    return this.#keys.resolveDirection(heading);
  }

  /** Lets go of nothing. */
  holdPlay(): void {
    // The keys stay held down.
  }

  /** Lets go of nothing. */
  releaseAll(): void {
    // The keys stay held down.
  }
}

describe('PlayInput while the camera turns as the player walks', () => {
  /** The heading of the camera, in degrees. */
  let heading: number;
  /** The moves the server was told. */
  let moves: GroundVector[];
  /** The input of play, with W and D held down. */
  let input: PlayInput;

  /**
   * Runs frames as the page does, the camera turning at each.
   *
   * @param {number} rate - The frames a second.
   * @param {number} seconds - How long to run them, in seconds.
   * @param {number} speed - How fast the camera turns, in degrees a second.
   */
  function runFrames(rate: number, seconds: number, speed: number): void {
    const frames: number = Math.round(seconds * rate);
    for (let frame = 0; frame < frames; frame++) {
      vi.advanceTimersByTime(1000 / rate);
      heading += speed / rate;
      input.update(1 / rate);
      input.sendMove();
    }
  }

  beforeEach(() => {
    vi.useFakeTimers();
    heading = 0;
    moves = [];
    input = new PlayInput(
      [new DiagonalKeys()],
      {
        // Nothing is open over play.
        pressKey: () => null,
        findScreen: () => 'play',
        isAnyOpen: () => false,
      },
      {
        sendInput: (sent: PlayerInput): boolean => {
          if (sent.type === 'move') {
            moves.push(sent.direction);
          }
          return true;
        },
        findSpaceInput: () => null,
        readHeading: () => heading,
        zoom: () => {
          // The camera does not zoom.
        },
        isTyping: () => false,
        canChat: () => false,
        openChat: () => {
          // The box of the chat does not open.
        },
        toggleRadar: () => {
          // The radar is not shown.
        },
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  for (const rate of [60, 144]) {
    const name = `${String(rate)} frames a second`;

    it(`tells at most one move a step at ${name}`, () => {
      runFrames(rate, WALK_SECONDS, TURN_SPEED);
      expect(moves.length).toBeGreaterThan(0);
      expect(moves.length).toBeLessThanOrEqual(
        Math.ceil(WALK_SECONDS * SIMULATION_RATE) + 1,
      );
    });

    it(`tells the latest way at ${name}`, () => {
      runFrames(rate, WALK_SECONDS, TURN_SPEED);
      // The camera stops turning, and a step later the server knows the
      // way the player walks under it.
      runFrames(rate, 2 / SIMULATION_RATE, 0);
      const expected: GroundVector = new DiagonalKeys().resolveDirection(
        heading,
      );
      expect(moves.at(-1)).toEqual(expected);
    });
  }
});

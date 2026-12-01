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
 * @module client/camera/close-up Bringing the camera close in front of the
 *   player it looks at, and back to where it stood.
 */

import { wrapAngle } from './trailing-camera.ts';

/** Where the camera stands around what it looks at. */
export interface Orbit {
  /** How far it is from what it looks at, in meters. */
  readonly distance: number;
  /**
   * The way it looks along the ground, as the turn around the Y axis from
   * +Z toward +X, in degrees.
   */
  readonly heading: number;
  /** The angle it looks down at what it looks at, in degrees. */
  readonly elevation: number;
}

/** How far the camera is from the player it comes close to, in meters. */
export const CLOSE_UP_DISTANCE = 3.2;
/** The angle the camera looks down at the player close by, in degrees. */
export const CLOSE_UP_ELEVATION = 10;
/** How long the camera takes to come close, and to go back, in seconds. */
export const CLOSE_UP_DURATION = 0.8;

/**
 * Finds where the camera stands close in front of a player, looking back
 * at it.
 *
 * @param {number} yaw - The way the player faces, as the turn around the Y
 *   axis from +Z toward +X, in degrees.
 * @param {number} leastElevation - The least angle the camera may look
 *   down at the player in its map, in degrees.
 * @returns {Orbit} Where the camera stands: {@link CLOSE_UP_DISTANCE}
 *   meters away, looking down at {@link CLOSE_UP_ELEVATION} degrees, or at
 *   the least angle if that is steeper.
 */
export function findCloseUpOrbit(yaw: number, leastElevation: number): Orbit {
  return {
    distance: CLOSE_UP_DISTANCE,
    heading: wrapAngle(yaw + 180),
    elevation: Math.max(CLOSE_UP_ELEVATION, leastElevation),
  };
}

/**
 * The camera as it comes close to the player it looks at, and goes back.
 *
 * As it is first told where to come close to, it keeps where the camera
 * stands then, and over {@link CLOSE_UP_DURATION} seconds it moves the
 * camera from there to where it is told, easing in and out, the short way
 * round.  Once it is told to go back, it moves the camera back the same
 * way, from wherever it has gotten to, as quickly as it came, to exactly
 * where the camera stood, and then lets go of the camera.  Told to come
 * close again before it is back, it turns round from wherever it has
 * gotten to.
 */
export class CloseUp {
  /** Where the camera stood before it came close, while it is held. */
  #home: Orbit | null = null;
  /** Where the camera was last told to come close to. */
  #target: Orbit | null = null;
  /** How far the camera has come, from 0 where it stood to 1 close. */
  #progress = 0;

  /**
   * Whether the close-up holds the camera, as it comes close, stays close,
   * or goes back.
   *
   * @returns {boolean} Whether it does.
   */
  get isActive(): boolean {
    return this.#home !== null;
  }

  /**
   * Moves the camera on for one frame.
   *
   * @param {number} seconds - The time since the last frame, in seconds.
   * @param {Orbit} current - Where the camera stands now.
   * @param {Orbit | null} target - Where the camera is to come close to,
   *   or `null` for it to go back.
   * @returns {Orbit | null} Where the camera is to stand after the frame,
   *   or `null` while the close-up leaves the camera alone.
   */
  steer(
    seconds: number,
    current: Orbit,
    target: Orbit | null,
  ): Orbit | null {
    const step: number = Math.max(seconds, 0) / CLOSE_UP_DURATION;
    if (target === null) {
      const home: Orbit | null = this.#home;
      if (home === null) {
        return null;
      }
      this.#progress = Math.max(this.#progress - step, 0);
      if (this.#progress === 0) {
        this.stop();
        return home;
      }
      return blendOrbits(home, this.#target ?? home, this.#progress);
    }
    const home: Orbit = this.#home ?? current;
    this.#home = home;
    this.#target = target;
    this.#progress = Math.min(this.#progress + step, 1);
    return blendOrbits(home, target, this.#progress);
  }

  /** Lets go of the camera at once, wherever it stands. */
  stop(): void {
    this.#home = null;
    this.#target = null;
    this.#progress = 0;
  }
}

/**
 * Finds where the camera stands partway between two orbits, easing in and
 * out, the short way round.
 *
 * @param {Orbit} from - The orbit it starts from.
 * @param {Orbit} to - The orbit it ends at.
 * @param {number} progress - How far along it is, from 0 to 1.
 * @returns {Orbit} Where it stands.
 */
function blendOrbits(from: Orbit, to: Orbit, progress: number): Orbit {
  const share: number = progress * progress * (3 - 2 * progress);
  const turn: number = wrapAngle(to.heading - from.heading);
  return {
    distance: from.distance + (to.distance - from.distance) * share,
    heading: wrapAngle(from.heading + turn * share),
    elevation: from.elevation + (to.elevation - from.elevation) * share,
  };
}

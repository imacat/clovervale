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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/4
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/maps/map-switch Tests for the change of the scene and
 *   the camera as the player of the page goes from map to map.
 */

import { Object3D, Scene } from 'three';
import { describe, expect, it } from 'vitest';

import { CAVE_LANDING, createMotion } from '@clovervale/shared';
import type { MapId } from '@clovervale/shared';

import type { Viewport } from '../../src/camera/viewport.ts';
import { MapSwitch } from '../../src/maps/map-switch.ts';
import type { MapScene } from '../../src/maps/map-scene.ts';

/**
 * Creates a map scene with nothing in it.
 *
 * @returns {MapScene} The map scene.
 */
function createEmptyMapScene(): MapScene {
  return {
    scene: new Scene(),
    populate: () => {
      // Nothing stands in the map.
    },
    update: () => {
      // Nothing moves on.
    },
    showTimeOfDay: () => {
      // Nothing changes with the time of day.
    },
    readLightLevel: () => 1,
    centerShadows: () => {
      // Nothing casts shadows.
    },
    showLooted: () => {
      // Nothing can be looted.
    },
  };
}

describe('MapSwitch', () => {
  it('turns the camera up the passage on entering the cave', () => {
    const headings: number[] = [];
    const viewport = {
      switchScene: (_scene: Scene, _focus: unknown, heading: number) => {
        headings.push(heading);
      },
    } as unknown as Viewport;
    const scenes: Record<MapId, MapScene> = {
      village: createEmptyMapScene(),
      cave: createEmptyMapScene(),
    };
    const mapSwitch = new MapSwitch(
      scenes,
      new Object3D(),
      {
        darken: () => {
          // Nothing darkens.
        },
      },
      () => viewport,
    );
    // The player has turned already, walking on as it arrived.
    const turned: number = CAVE_LANDING.yaw + 90;
    mapSwitch.enter('cave', {
      sequence: 1,
      steps: 1,
      motion: createMotion(CAVE_LANDING, turned),
    });
    expect(headings).toEqual([CAVE_LANDING.yaw]);
  });
});

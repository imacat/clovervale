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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/23
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/maps/map-views How the page shows each map a player can be in.
 */

import { CAVE_LANDING } from '@clovervale/shared';
import type { MapId } from '@clovervale/shared';

import { VILLAGE_LEAST_ELEVATION } from '../camera/viewport.ts';

/** How the page shows a map. */
export interface MapView {
  /**
   * The least angle the camera looks down at the player of the page there,
   * in degrees.
   */
  readonly leastElevation: number;
  /**
   * The way the camera looks along the ground as the player of the page
   * comes into the map, in degrees, as the turn around the Y axis from +Z
   * toward +X.  It is `null` for the camera to look the way the player
   * faces.
   */
  readonly arrivalHeading: number | null;
}

/**
 * How the page shows each map: the village, with the camera low behind the
 * player, looking the way it faces as it comes in, beside the old well or
 * at a spawn point; and the cave, with the camera looking down steeply
 * enough to look over the walls of the passage, and up the passage as the
 * player comes in, whichever way it has turned since.
 */
export const MAP_VIEWS: Readonly<Record<MapId, MapView>> = {
  village: { leastElevation: VILLAGE_LEAST_ELEVATION, arrivalHeading: null },
  cave: { leastElevation: 40, arrivalHeading: CAVE_LANDING.yaw },
};

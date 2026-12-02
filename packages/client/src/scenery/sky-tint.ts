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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/sky-tint Having distant scenery take on the color
 *   of the sky.
 */

import type {
  Color,
  ColorRepresentation,
  MeshStandardMaterial,
  Object3D,
} from 'three';

/**
 * Scenery far out around the village, such as the mountains or the hills,
 * which takes on the color of the sky instead of its own as the light
 * fades.
 */
export interface SkyTinted {
  /** The scenery, as it stands in the scene. */
  readonly object: Object3D;

  /**
   * Has the scenery take on the color of the sky instead of its own, as
   * far as told.
   *
   * @param {Color} sky - The color of the sky.
   * @param {number} share - How far it takes on the color of the sky, from
   *   0 for its own colors to 1 for the color of the sky alone.
   */
  tint(sky: Color, share: number): void;
}

/**
 * Has a material take on the color of the sky instead of its own, as far
 * as told: its own color fades by the share, and it glows in the color of
 * the sky as bright as told.
 *
 * @param {MeshStandardMaterial} material - The material.
 * @param {ColorRepresentation} color - The material's own color.
 * @param {Color} sky - The color of the sky.
 * @param {number} share - How far it takes on the color of the sky, from 0
 *   for its own color to 1 for the color of the sky alone.
 * @param {number | null} glow - How bright it glows in the color of the
 *   sky, or null to leave its glow as it is.
 */
export function tintTowardSky(
  material: MeshStandardMaterial,
  color: ColorRepresentation,
  sky: Color,
  share: number,
  glow: number | null,
): void {
  material.color.set(color).multiplyScalar(1 - share);
  if (glow !== null) {
    material.emissive.copy(sky).multiplyScalar(glow);
  }
}

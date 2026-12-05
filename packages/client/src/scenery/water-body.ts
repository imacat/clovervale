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
 * @module client/scenery/water-body What a body of water looks like, by day
 *   and as it darkens at night.
 */

import { MeshPhysicalMaterial } from 'three';
import type { Color } from 'three';

import { tintTowardSky } from './sky-tint.ts';

/** How the surface of a body of water looks, by day and at night. */
export interface WaterBody {
  /** The color of the water. */
  readonly color: string;
  /** How rough the surface of the water is. */
  readonly roughness: number;
  /**
   * How bright the surface of the water is when it takes on the color of
   * the sky, as a share of the brightness of the sky.
   */
  readonly skyShade: number;
  /**
   * How strongly the surface of the water still reflects the light at
   * night, as a share of how strongly it reflects the sun, so that the moon
   * leaves only a faint glint on it instead of a glare.
   */
  readonly nightSpecular: number;
}

/**
 * The water of the mountain lake and of the stream that runs into it: as
 * dark at night as the slopes of the surrounding hills, so that it darkens
 * with them.
 */
export const MOUNTAIN_WATER: WaterBody = {
  color: '#4f93b0',
  roughness: 0.35,
  skyShade: 0.5,
  nightSpecular: 0.1,
};

/**
 * Creates the material of the surface of a body of water, in its own
 * color.
 *
 * @param {WaterBody} water - The body of water.
 * @returns {MeshPhysicalMaterial} The material.
 */
export function createWaterMaterial(water: WaterBody): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: water.color,
    roughness: water.roughness,
    flatShading: true,
  });
}

/**
 * Has the surface of a body of water take on the color of the sky instead
 * of its own, as far as told, so that it darkens at night, and reflect the
 * light less as it does, so that the moon does not glare on it.
 *
 * @param {MeshPhysicalMaterial} material - The material of the surface.
 * @param {WaterBody} water - The body of water.
 * @param {Color} sky - The color of the sky.
 * @param {number} share - How far the surface takes on the color of the
 *   sky, from 0 for its own color to 1 for the color of the sky alone.
 */
export function tintWater(
  material: MeshPhysicalMaterial,
  water: WaterBody,
  sky: Color,
  share: number,
): void {
  tintTowardSky(material, water.color, sky, share, water.skyShade * share);
  material.specularIntensity = 1 - (1 - water.nightSpecular) * share;
}

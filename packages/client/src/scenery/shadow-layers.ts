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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/shadow-layers The near and the far shadows of the sun
 *   and of the moon: sharp ones of everything on a small square of ground
 *   around the player, and coarser ones of the large things only on a large
 *   square around it, which takes over beyond the small one.
 */

import { MathUtils, Matrix4, Object3D, ShaderChunk, Vector3 } from 'three';

import type { GroundVector } from '@clovervale/shared';

/** A square of ground around the player that receives shadows. */
export interface ShadowLayer {
  /** Half the width of the square, in meters. */
  readonly reach: number;
  /** How many texels its shadow map is across and up. */
  readonly mapSize: number;
  /** How wide a texel of its shadow map is, in meters. */
  readonly texel: number;
  /**
   * How far toward the light, and away from it, its shadows reach from
   * the middle of the square, in meters: far enough for all the ground
   * the square covers across the light, and what stands on it, even at
   * the lowest elevation the shadows are cast from.
   */
  readonly depth: number;
  /**
   * How far its shadows are moved away from the light, against shadow
   * acne, as a share of the depth they reach over from end to end.
   */
  readonly bias: number;
  /**
   * How far what receives its shadows is moved out along its normal
   * against shadow acne, in meters.
   */
  readonly normalBias: number;
}

/** The lowest elevation the shadows are cast from, in degrees. */
export const LOWEST_LIGHT = 8;

/**
 * How high above the ground, or below it, anything that casts or receives
 * shadows stands at most, in meters.
 */
const HEADROOM = 30;
/**
 * How far the shadows are moved away from the light against shadow acne,
 * in texels of the shadow map.
 */
const BIAS_TEXELS = 3;
/**
 * How far what receives the shadows is moved out along its normal against
 * shadow acne, in texels of the shadow map.
 */
const NORMAL_BIAS_TEXELS = 1.8;

/**
 * Defines a square of ground around the player that receives shadows.
 *
 * @param {number} reach - Half the width of the square, in meters.
 * @param {number} mapSize - How many texels its shadow map is across and
 *   up.
 * @returns {ShadowLayer} The square.
 */
function defineLayer(reach: number, mapSize: number): ShadowLayer {
  const texel: number = (2 * reach) / mapSize;
  const depth: number =
    reach / Math.tan(MathUtils.degToRad(LOWEST_LIGHT)) + HEADROOM;
  return {
    reach,
    mapSize,
    texel,
    depth,
    bias: (BIAS_TEXELS * texel) / (2 * depth),
    normalBias: NORMAL_BIAS_TEXELS * texel,
  };
}

/** The small square around the player, with the shadows of everything. */
export const NEAR_SHADOWS: ShadowLayer = defineLayer(20, 4096);
/**
 * The large square around the player, over the whole valley wherever the
 * player stands, with the shadows of the large things alone.
 */
export const FAR_SHADOWS: ShadowLayer = defineLayer(120, 2048);

/** The layer of what casts the far shadows, besides the near ones. */
export const FAR_SHADOW_LAYER = 1;

/**
 * How far across the light from the middle of the near square the near
 * shadows start to blend into the far ones, in meters.
 */
const BLEND_START = 16;
/**
 * How far across the light from the middle of the near square the far
 * shadows take over in full, in meters, short of its edge.
 */
const BLEND_END = 19;

/**
 * Finds the directions across and up the shadow map of a light, and along
 * the light, away from it.
 *
 * @param {Vector3} direction - The direction toward the light, of unit
 *   length.
 * @returns {[Vector3, Vector3, Vector3]} The directions across, up and
 *   along, of unit length.
 */
function findLightAxes(direction: Vector3): [Vector3, Vector3, Vector3] {
  const across = new Vector3();
  const up = new Vector3();
  const along = new Vector3();
  new Matrix4()
    .lookAt(direction, new Vector3(), Object3D.DEFAULT_UP)
    .extractBasis(across, up, along);
  return [across, up, along];
}

/**
 * Finds what a light of the sun or of the moon is to be aimed at for a
 * square of ground that receives shadows to stand around a point: the
 * point itself, moved by less than a texel of the shadow map of the square
 * across the light, so that the texels of the map fall on the same places
 * of the ground wherever the square stands while the light keeps its
 * direction.
 *
 * @param {GroundVector} focus - The point on the ground.
 * @param {Vector3} direction - The direction toward the body, of unit
 *   length.
 * @param {ShadowLayer} layer - The square.
 * @returns {Vector3} What the light is to be aimed at.
 */
export function findShadowCenter(
  focus: GroundVector,
  direction: Vector3,
  layer: ShadowLayer,
): Vector3 {
  const [across, up, along] = findLightAxes(direction);
  const point = new Vector3(focus.x, 0, focus.z);
  const snap = (axis: Vector3): number =>
    Math.round(point.dot(axis) / layer.texel) * layer.texel;
  const acrossShare: number = snap(across);
  const upShare: number = snap(up);
  return along
    .multiplyScalar(point.dot(along))
    .addScaledVector(across, acrossShare)
    .addScaledVector(up, upShare);
}

/**
 * Finds how far a point takes the near shadows rather than the far ones:
 * the near ones alone well inside the near square, the far ones alone
 * beyond it, and a smooth blend of the two short of its edge.
 *
 * @param {Vector3} point - The point.
 * @param {Vector3} center - What the light of the near shadows is aimed
 *   at, as {@link findShadowCenter} finds it.
 * @param {Vector3} direction - The direction toward the light, of unit
 *   length.
 * @returns {number} The share of the near shadows, from 0 for the far
 *   shadows alone to 1 for the near shadows alone.
 */
export function findNearShare(
  point: Vector3,
  center: Vector3,
  direction: Vector3,
): number {
  const [across, up] = findLightAxes(direction);
  const offset: Vector3 = point.clone().sub(center);
  const distance: number = Math.max(
    Math.abs(offset.dot(across)),
    Math.abs(offset.dot(up)),
  );
  return 1 - MathUtils.smoothstep(distance, BLEND_START, BLEND_END);
}

/**
 * Makes an object, and everything in it, cast the far shadows, besides the
 * near ones it casts if it casts shadows at all.
 *
 * @param {Object3D} root - The object.
 */
export function castFarShadows(root: Object3D): void {
  root.traverse((node: Object3D) => {
    node.layers.enable(FAR_SHADOW_LAYER);
  });
}

/**
 * Writes a number as a floating-point literal of GLSL.
 *
 * @param {number} value - The number.
 * @returns {string} The literal.
 */
function writeFloat(value: number): string {
  return value.toFixed(6);
}

/** Where the directional lights start in the lights of a material. */
const DIRECTIONAL_START = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
/** What follows the directional lights in the lights of a material. */
const DIRECTIONAL_END =
  '#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )';
/** What tells that the lights of the materials take the layered shadows. */
const LAYERED_MARK = '// The near and the far shadows of Clovervale.';

/**
 * How the materials take the light of the sun or of the moon where it has
 * near and far shadows: as the light of the first directional light alone,
 * shadowed by its own map near the player and by the map of the second,
 * which gives no light, out beyond, blending the two, softening the near
 * shadows to the far ones in meters as they do.
 */
const LAYERED_LIGHT = `${LAYERED_MARK}
#if defined( USE_SHADOWMAP ) && defined( RE_Direct )
#if ( NUM_DIR_LIGHTS == 2 ) && ( NUM_DIR_LIGHT_SHADOWS == 2 )
#define LAYERED_SHADOWS
#endif
#endif

#ifdef LAYERED_SHADOWS

	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	DirectionalLightShadow nearLayer = directionalLightShadows[ 0 ];
	DirectionalLightShadow farLayer = directionalLightShadows[ 1 ];
	vec4 nearCoord = vDirectionalShadowCoord[ 0 ];
	vec4 farCoord = vDirectionalShadowCoord[ 1 ];
	vec2 nearOffset = abs( nearCoord.xy / nearCoord.w - 0.5 )
		* ${writeFloat(2 * NEAR_SHADOWS.reach)};
	float nearShare = 1.0 - smoothstep(
		${writeFloat(BLEND_START)}, ${writeFloat(BLEND_END)},
		max( nearOffset.x, nearOffset.y ) );
	float nearRadius = mix(
		farLayer.shadowRadius
			* ${writeFloat(FAR_SHADOWS.texel / NEAR_SHADOWS.texel)},
		nearLayer.shadowRadius, nearShare );
	float nearLit = getShadow( directionalShadowMap[ 0 ],
		nearLayer.shadowMapSize, nearLayer.shadowIntensity,
		nearLayer.shadowBias, nearRadius, nearCoord );
	float farLit = getShadow( directionalShadowMap[ 1 ],
		farLayer.shadowMapSize, farLayer.shadowIntensity,
		farLayer.shadowBias, farLayer.shadowRadius, farCoord );
	directLight.color *= ( directLight.visible && receiveShadow )
		? mix( farLit, nearLit, nearShare ) : 1.0;
	RE_Direct( directLight, geometryPosition, geometryNormal,
		geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

#else

`;

/**
 * Has every built-in material that takes light take the light of the sun
 * or of the moon with its near and far shadows, wherever a scene has just
 * two directional lights, both casting shadows: the one that gives the
 * light and casts the near shadows first, and the one that casts the far
 * shadows alone, giving no light, second.  Scenes with other
 * directional lights, or none, are lit as before.  It is to be done before
 * anything is drawn, and doing it again changes nothing.
 *
 * @throws {Error} If the lights of the materials are not as expected.
 */
export function installLayeredShadows(): void {
  const lights: string = ShaderChunk.lights_fragment_begin;
  if (lights.includes(LAYERED_MARK)) {
    return;
  }
  const start: number = lights.indexOf(DIRECTIONAL_START);
  const end: number = lights.indexOf(DIRECTIONAL_END, start);
  if (start < 0 || end < 0) {
    throw new Error('The lights of the materials are not as expected.');
  }
  ShaderChunk.lights_fragment_begin = [
    lights.slice(0, start),
    LAYERED_LIGHT,
    lights.slice(start, end),
    '#endif\n\n',
    lights.slice(end),
  ].join('');
}

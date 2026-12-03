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
 * @module client/radar/radar-base The base of the radar: a map of what
 *   stands still in a map, drawn once from straight above.
 */

import {
  Color,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  SRGBColorSpace,
  WebGLRenderTarget,
} from 'three';
import type {
  Fog,
  FogExp2,
  Object3D,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';

import { VILLAGERS } from '@clovervale/shared';
import type {
  Boundary,
  GroundVector,
  ModelId,
  Terrain,
  Villager,
} from '@clovervale/shared';

import { RADAR_RANGE } from './radar-plot.ts';

/**
 * The layer of what is drawn on the base of the radar: what stands still
 * in a map, the ground, the buildings, the roads and the fences, and none
 * of the players, the villagers, the monsters and the items.
 */
export const RADAR_LAYER = 2;

/** How many pixels of the base a meter of the ground takes at most. */
const PIXELS_PER_METER = 8;

/** How many pixels the base is across or down at most. */
const MOST_PIXELS = 2048;

/**
 * How high above the ground the camera the base is drawn with stands, in
 * meters: above everything that stands within the map.
 */
const CAMERA_HEIGHT = 300;

/** The color of the base where nothing is drawn. */
const BACKGROUND_COLOR = '#1b231b';

/** The color of the light from the sky the base is drawn in. */
const SKY_LIGHT = '#ffffff';

/** The color of the light from the ground the base is drawn in. */
const GROUND_LIGHT = '#8a8a7a';

/** How strong the light from the sky and the ground is. */
const AMBIENT_INTENSITY = 1.6;

/** How strong the light from above that shades the slopes is. */
const SHADE_INTENSITY = 1.4;

/**
 * Where the light that shades the slopes comes from, from the north-west,
 * high above, as on a map.
 */
const SHADE_DIRECTION: readonly [number, number, number] = [-0.4, 1, -0.3];

/** The models of the villagers, which the radar marks rather than draws. */
const VILLAGER_MODELS: ReadonlySet<ModelId> = new Set<ModelId>(
  VILLAGERS.map((villager: Villager) => villager.id),
);

/** The ground a base covers, in meters. */
export interface BaseArea {
  /** The west edge, the least along the X axis. */
  readonly west: number;
  /** The north edge, the least along the Z axis. */
  readonly north: number;
  /** The east edge, the greatest along the X axis. */
  readonly east: number;
  /** The south edge, the greatest along the Z axis. */
  readonly south: number;
}

/** The base of the radar of a map, drawn. */
export interface RadarBase {
  /**
   * The picture, north up and west to the left, its top left corner on the
   * north-west corner of the area.
   */
  readonly picture: HTMLCanvasElement;
  /** The ground the picture covers. */
  readonly area: BaseArea;
  /** How many pixels of the picture a meter of the ground takes. */
  readonly pixelsPerMeter: number;
}

/**
 * Has an object, and everything in it, drawn on the base of the radar.
 *
 * @param {Object3D} root - The object.
 */
export function showOnRadar(root: Object3D): void {
  root.traverse((node: Object3D) => {
    node.layers.enable(RADAR_LAYER);
  });
}

/**
 * Has a model that stands in a map drawn on the base of the radar, unless
 * it is that of a villager, which the radar marks instead.
 *
 * @param {ModelId} model - The model.
 * @param {Object3D} root - The root of the model as it stands.
 */
export function showModelOnRadar(model: ModelId, root: Object3D): void {
  if (!VILLAGER_MODELS.has(model)) {
    showOnRadar(root);
  }
}

/**
 * Finds the ground the base of the radar of a map covers: everywhere the
 * players can walk within its boundary, and as far as the radar reaches
 * around it.
 *
 * @param {Boundary} boundary - The boundary of the map.
 * @returns {BaseArea} The ground.
 */
export function findBaseArea(boundary: Boundary): BaseArea {
  const { x, z, radius, corridor, annex } = boundary;
  const corners: GroundVector[] = [
    { x: x - radius, z: z - radius },
    { x: x + radius, z: z + radius },
    ...(annex ?? []),
  ];
  if (corridor !== undefined) {
    corners.push(
      { x: x - corridor.halfWidth, z: z + corridor.length },
      { x: x + corridor.halfWidth, z: z + corridor.length },
    );
  }
  const xs: number[] = corners.map((corner: GroundVector) => corner.x);
  const zs: number[] = corners.map((corner: GroundVector) => corner.z);
  return {
    west: Math.min(...xs) - RADAR_RANGE,
    north: Math.min(...zs) - RADAR_RANGE,
    east: Math.max(...xs) + RADAR_RANGE,
    south: Math.max(...zs) + RADAR_RANGE,
  };
}

/**
 * Draws the base of the radar of a map: what is drawn on it in the scene
 * of the map, as {@link showOnRadar} has it, from straight above, in a
 * light of its own that stays the same at every time of day, without
 * shadows or fog.  The scene is left as it was.
 *
 * @param {WebGLRenderer} renderer - What draws the scene.
 * @param {Scene} scene - The scene of the map.
 * @param {Terrain} terrain - The ground of the map.
 * @returns {RadarBase} The base.
 */
export function drawRadarBase(
  renderer: WebGLRenderer,
  scene: Scene,
  terrain: Terrain,
): RadarBase {
  const area: BaseArea = findBaseArea(terrain.boundary);
  const across: number = area.east - area.west;
  const down: number = area.south - area.north;
  const pixelsPerMeter: number = Math.min(
    PIXELS_PER_METER,
    MOST_PIXELS / Math.max(across, down),
  );
  const width: number = Math.round(across * pixelsPerMeter);
  const height: number = Math.round(down * pixelsPerMeter);
  const camera = new OrthographicCamera(
    -across / 2,
    across / 2,
    down / 2,
    -down / 2,
    0,
    2 * CAMERA_HEIGHT,
  );
  const middleX: number = (area.west + area.east) / 2;
  const middleZ: number = (area.north + area.south) / 2;
  camera.position.set(middleX, CAMERA_HEIGHT, middleZ);
  // North, toward -Z, is up.
  camera.up.set(0, 0, -1);
  camera.lookAt(middleX, 0, middleZ);
  camera.layers.set(RADAR_LAYER);
  const ambient = new HemisphereLight(
    SKY_LIGHT,
    GROUND_LIGHT,
    AMBIENT_INTENSITY,
  );
  const shade = new DirectionalLight(SKY_LIGHT, SHADE_INTENSITY);
  shade.position.set(...SHADE_DIRECTION);
  for (const light of [ambient, shade]) {
    light.layers.set(RADAR_LAYER);
  }
  const target = new WebGLRenderTarget(width, height, {
    colorSpace: SRGBColorSpace,
  });
  const fog: Fog | FogExp2 | null = scene.fog;
  const background: Color | Texture | null = scene.background;
  scene.fog = null;
  scene.background = new Color(BACKGROUND_COLOR);
  scene.add(ambient, shade);
  const pixels = new Uint8Array(width * height * 4);
  const shown: WebGLRenderTarget | null = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  } finally {
    renderer.setRenderTarget(shown);
    scene.remove(ambient, shade);
    scene.fog = fog;
    scene.background = background;
    target.dispose();
    ambient.dispose();
    shade.dispose();
  }
  return { picture: paintPixels(pixels, width, height), area, pixelsPerMeter };
}

/**
 * Paints the pixels read from a target drawn into a picture.
 *
 * @param {Uint8Array} pixels - The pixels, row by row from the bottom up,
 *   four bytes each.
 * @param {number} width - How many pixels each row has.
 * @param {number} height - How many rows there are.
 * @returns {HTMLCanvasElement} The picture, its top row the last read.
 */
function paintPixels(
  pixels: Uint8Array,
  width: number,
  height: number,
): HTMLCanvasElement {
  const picture: HTMLCanvasElement = document.createElement('canvas');
  picture.width = width;
  picture.height = height;
  const context: CanvasRenderingContext2D | null = picture.getContext('2d');
  if (context === null) {
    return picture;
  }
  const image: ImageData = context.createImageData(width, height);
  const rowLength: number = width * 4;
  for (let row = 0; row < height; row++) {
    const start: number = (height - 1 - row) * rowLength;
    image.data.set(pixels.subarray(start, start + rowLength), row * rowLength);
  }
  context.putImageData(image, 0, 0);
  return picture;
}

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/19
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/scenery/daylight Tests for the light and the colors of
 *   the village through the day.
 */

import {
  Camera,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  Object3D,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';

import { NOON, VILLAGE_PLACEMENTS, findPhaseTime } from '@clovervale/shared';
import type { Placement } from '@clovervale/shared';

import { findDaylight } from '../../src/scenery/daylight.ts';
import type { DaylightLook } from '../../src/scenery/daylight.ts';
import { castFarShadows } from '../../src/scenery/shadow-layers.ts';
import { createVillageScene } from '../../src/scenery/village-scene.ts';

/** The number of moments of the day to sample. */
const SAMPLES = 20_000;

/** The time of day at midnight. */
const MIDNIGHT = 0;

/**
 * Lists everything a look holds as numbers, so that looks can be compared.
 *
 * @param {DaylightLook} look - The look.
 * @returns {number[]} The numbers: the colors of the sky and of the
 *   light of the sky and of the ground, as they light the village, the
 *   light of the sun or the moon, along its direction, and how strongly
 *   the stars, the windows and the mountains show.
 */
function listNumbers(look: DaylightLook): number[] {
  const light: Vector3 = look.lightDirection
    .clone()
    .multiplyScalar(look.lightIntensity);
  return [
    ...look.sky.toArray(),
    ...look.skyLight.clone().multiplyScalar(look.ambient).toArray(),
    ...look.groundLight.clone().multiplyScalar(look.ambient).toArray(),
    ...look.lightColor
      .toArray()
      .flatMap((channel: number) =>
        light.toArray().map((part: number) => channel * part),
      ),
    look.stars,
    look.windows,
    look.mountainTint,
  ];
}

/**
 * Measures how much light falls on level ground, from the sky, the ground
 * and the sun or the moon together.
 *
 * @param {DaylightLook} look - The look.
 * @returns {number} The light, as the brightness of white ground.
 */
function measureLight(look: DaylightLook): number {
  const measureLuminance = (color: Color): number =>
    0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  const ambient: number =
    (look.ambient *
      (measureLuminance(look.skyLight) +
        measureLuminance(look.groundLight))) /
    2;
  const direct: number =
    look.lightIntensity *
    look.lightDirection.y *
    measureLuminance(look.lightColor);
  return ambient + direct;
}

/**
 * Finds the color level ground of a color takes in the light of a look,
 * from the sky and the sun or the moon together.
 *
 * @param {DaylightLook} look - The look.
 * @param {string} hex - The color of the ground, as `#rrggbb`.
 * @returns {Color} The color it takes, before it is shaded for the screen.
 */
function lightGround(look: DaylightLook, hex: string): Color {
  const light: Color = look.skyLight
    .clone()
    .multiplyScalar(look.ambient)
    .add(
      look.lightColor
        .clone()
        .multiplyScalar(look.lightIntensity * look.lightDirection.y),
    );
  return new Color(hex).multiply(light);
}

/**
 * Finds how high a body stands above the horizon.
 *
 * @param {Vector3} direction - The direction toward the body.
 * @returns {number} Its elevation, in degrees.
 */
function findElevation(direction: Vector3): number {
  return (Math.asin(direction.y) * 180) / Math.PI;
}

/**
 * Finds the direction along the ground toward a body.
 *
 * @param {Vector3} direction - The direction toward the body.
 * @returns {Vector3} The direction along the ground, of unit length.
 */
function findBearing(direction: Vector3): Vector3 {
  return new Vector3(direction.x, 0, direction.z).normalize();
}

/**
 * Tells how warm a color is: how much redder it is than blue.
 *
 * @param {Color} color - The color.
 * @returns {number} The red of the color over its blue.
 */
function measureWarmth(color: Color): number {
  return color.r / color.b;
}

describe('findDaylight', () => {
  it('changes every light and color smoothly through the day', () => {
    let previous: number[] = listNumbers(findDaylight(MIDNIGHT));
    // The last moment is midnight again, where the day comes around.
    for (let sample = 1; sample <= SAMPLES; sample++) {
      const numbers: number[] = listNumbers(
        findDaylight((sample / SAMPLES) % 1),
      );
      const jump: number = Math.max(
        ...numbers.map((value: number, index: number) =>
          Math.abs(value - (previous[index] ?? Number.NaN)),
        ),
      );
      expect([sample / SAMPLES, jump]).toEqual([
        sample / SAMPLES,
        expect.closeTo(0, 2),
      ]);
      previous = numbers;
    }
  });

  it('turns the light sharply only while it barely shines', () => {
    let previous: DaylightLook = findDaylight(MIDNIGHT);
    for (let sample = 1; sample <= SAMPLES; sample++) {
      const look: DaylightLook = findDaylight((sample / SAMPLES) % 1);
      const turn: number = look.lightDirection.angleTo(
        previous.lightDirection,
      );
      if (turn > 0.01) {
        // The light swaps the sun for the moon only while neither shines.
        expect(
          Math.max(look.lightIntensity, previous.lightIntensity),
        ).toBeLessThan(1e-3);
      }
      previous = look;
    }
  });

  it('brightens the village by day and keeps it lit at night', () => {
    const noon: number = measureLight(findDaylight(NOON));
    const lights: number[] = Array.from({ length: SAMPLES }, (_, sample) =>
      measureLight(findDaylight(sample / SAMPLES)),
    );
    expect(Math.max(...lights)).toBeCloseTo(noon, 6);
    expect(measureLight(findDaylight(MIDNIGHT))).toBeLessThan(noon / 2);
    // Even at its darkest, the village is far from black.
    expect(Math.min(...lights)).toBeGreaterThan(noon / 6);
  });

  it('sends the sun up on one side and down on the other', () => {
    const risen: DaylightLook = findDaylight(findPhaseTime('dawn', 0.55));
    const setting: DaylightLook = findDaylight(findPhaseTime('dusk', 0.45));
    expect(risen.body).toBe('sun');
    expect(setting.body).toBe('sun');
    expect(findBearing(risen.sun).dot(findBearing(setting.sun))).toBeLessThan(
      -0.95,
    );
    expect(findElevation(risen.sun)).toBeGreaterThan(0);
    expect(findElevation(risen.sun)).toBeLessThan(5);
  });

  it('keeps the sun low and warm at dawn and dusk, and pale at noon', () => {
    const noon: DaylightLook = findDaylight(NOON);
    for (let sample = 0; sample < SAMPLES; sample += 7) {
      expect(findElevation(findDaylight(sample / SAMPLES).sun)).toBeLessThan(
        findElevation(noon.sun) + 1e-9,
      );
    }
    expect(findElevation(noon.sun)).toBeGreaterThan(45);
    const { r, g, b } = noon.lightColor;
    expect(Math.min(r, g, b)).toBeGreaterThan(0.6);
    // The sun rises halfway through the dawn and sets halfway through the
    // dusk.
    for (const [phase, progress] of [
      ['dawn', 0.75],
      ['dusk', 0.25],
    ] as const) {
      const lowSun: DaylightLook = findDaylight(findPhaseTime(phase, progress));
      expect(lowSun.body).toBe('sun');
      expect(findElevation(lowSun.sun)).toBeLessThan(15);
      expect(measureWarmth(lowSun.lightColor)).toBeGreaterThan(
        1.5 * measureWarmth(noon.lightColor),
      );
      // The shadows fall long, from the sun low in the sky.
      expect(findElevation(lowSun.lightDirection)).toBeLessThan(20);
    }
  });

  it('lights the night with a dim bluish moon that crosses the sky', () => {
    const midnight: DaylightLook = findDaylight(MIDNIGHT);
    const noon: DaylightLook = findDaylight(NOON);
    expect(midnight.body).toBe('moon');
    expect(midnight.lightIntensity).toBeGreaterThan(0);
    expect(midnight.lightIntensity).toBeLessThan(noon.lightIntensity / 2);
    expect(midnight.lightColor.b).toBeGreaterThan(midnight.lightColor.r);
    expect(findElevation(midnight.moon)).toBeGreaterThan(20);
    const rising: DaylightLook = findDaylight(findPhaseTime('night', 0.05));
    const setting: DaylightLook = findDaylight(findPhaseTime('night', 0.95));
    expect(
      findBearing(rising.moon).dot(findBearing(setting.moon)),
    ).toBeLessThan(-0.5);
  });

  it('turns green grass blue-green in the blue light of the night', () => {
    const grass = '#8cc65c';
    const noon: Color = lightGround(findDaylight(NOON), grass);
    const midnight: Color = lightGround(findDaylight(MIDNIGHT), grass);
    // Green under the sun, the grass takes on much of the blue of the
    // night, while its green stays well lit.
    expect(noon.b).toBeLessThan(noon.g / 3);
    expect(midnight.b).toBeGreaterThan(0.6 * midnight.g);
    expect(midnight.r).toBeLessThan(midnight.b);
    expect(midnight.g).toBeGreaterThan(noon.g / 6);
  });

  it('colors the sky through the day as the light changes', () => {
    const dawn: Color = findDaylight(findPhaseTime('dawn', 0.6)).sky;
    const noon: Color = findDaylight(NOON).sky;
    const dusk: Color = findDaylight(findPhaseTime('dusk', 0.5)).sky;
    const night: Color = findDaylight(MIDNIGHT).sky;
    const findLightness = (color: Color): number =>
      color.getHSL({ h: 0, s: 0, l: 0 }).l;
    // Pale at dawn, clear blue by day, orange-red at dusk, and deep blue at
    // night.
    expect(findLightness(dawn)).toBeGreaterThan(0.6);
    expect(noon.b).toBeGreaterThan(noon.r);
    expect(dusk.r).toBeGreaterThan(2 * dusk.g);
    expect(dusk.g).toBeGreaterThan(dusk.b);
    expect(night.b).toBeGreaterThan(night.r);
    expect(night.b).toBeGreaterThan(night.g);
    expect(findLightness(night)).toBeLessThan(0.2);
  });

  it(
    'shows no stars or lit windows at noon, and both in full at midnight',
    () => {
      const noon: DaylightLook = findDaylight(NOON);
      const midnight: DaylightLook = findDaylight(MIDNIGHT);
      expect(noon.stars).toBe(0);
      expect(noon.windows).toBe(0);
      expect(midnight.stars).toBe(1);
      expect(midnight.windows).toBe(1);
    },
  );

  it(
    'leaves the mountains untinted at noon and tints them deeply at midnight',
    () => {
      expect(findDaylight(NOON).mountainTint).toBe(0);
      expect(findDaylight(MIDNIGHT).mountainTint).toBeGreaterThan(0.5);
    },
  );
});

describe('Daylight', () => {
  /**
   * Finds the lights of a kind in a scene.
   *
   * @param {Object3D} scene - The scene.
   * @param {new (...args: never[]) => T} kind - The kind of light.
   * @returns {T[]} The lights of that kind.
   * @template T
   */
  function findLights<T extends Object3D>(
    scene: Object3D,
    kind: new (...args: never[]) => T,
  ): T[] {
    return scene.children.filter(
      (child: Object3D): child is T => child instanceof kind,
    );
  }

  it('gives the sky and the fog the colors of the hour', () => {
    const { scene, daylight } = createVillageScene();
    for (let hour = 0; hour < 24; hour += 0.75) {
      const look: DaylightLook = daylight.show(hour / 24);
      const sky: Color = scene.background as Color;
      expect(sky.getHex()).toBe(look.sky.getHex());
      expect((scene.fog as Fog).color.getHex()).toBe(sky.getHex());
    }
  });

  /**
   * Finds the lights of the sun and of the moon in a scene, which cast its
   * shadows, the one that casts them over the smaller square first.
   *
   * @param {Object3D} scene - The scene.
   * @returns {[DirectionalLight, DirectionalLight]} The light that casts the
   *   near shadows, and the one that casts the far shadows.
   */
  function findShadowLights(
    scene: Object3D,
  ): [DirectionalLight, DirectionalLight] {
    const measureWidth = (light: DirectionalLight): number =>
      light.shadow.camera.right - light.shadow.camera.left;
    const [near, far, ...others] = findLights(scene, DirectionalLight).sort(
      (a: DirectionalLight, b: DirectionalLight) =>
        measureWidth(a) - measureWidth(b),
    );
    if (near === undefined || far === undefined || others.length > 0) {
      throw new Error('The village has no near and far shadows.');
    }
    return [near, far];
  }

  it('lights the village for the hour from the sky and the sun or moon', () => {
    const { scene, daylight } = createVillageScene();
    const [ambient, ...otherAmbients] = findLights(scene, HemisphereLight);
    const lights: DirectionalLight[] = findLights(scene, DirectionalLight);
    expect(otherAmbients).toEqual([]);
    expect(lights).toHaveLength(2);
    for (let hour = 0; hour < 24; hour += 0.75) {
      const look: DaylightLook = daylight.show(hour / 24);
      expect(ambient?.intensity).toBe(look.ambient);
      expect(ambient?.color.getHex()).toBe(look.skyLight.getHex());
      expect(ambient?.groundColor.getHex()).toBe(look.groundLight.getHex());
      for (const light of lights) {
        expect(light.castShadow).toBe(true);
        const toward: Vector3 = light.position
          .clone()
          .sub(light.target.position)
          .normalize();
        expect(toward.angleTo(look.lightDirection)).toBeLessThan(1e-6);
      }
      // The sun or the moon lights the village once, through one of the
      // lights alone, whose shadows are near and far.
      const shining: DirectionalLight[] = lights.filter(
        (light: DirectionalLight) => light.intensity !== 0,
      );
      expect(shining.length).toBeLessThanOrEqual(1);
      const [light] = shining;
      if (light !== undefined) {
        expect(light.intensity).toBe(look.lightIntensity);
        expect(light.color.getHex()).toBe(look.lightColor.getHex());
      } else {
        expect(look.lightIntensity).toBe(0);
      }
    }
  });

  /**
   * Finds where a point falls on the shadow map of a light.
   *
   * @param {DirectionalLight} light - The light.
   * @param {Vector3} point - The point.
   * @returns {Vector3} Where it falls across and up the map, in texels.
   */
  function findTexel(light: DirectionalLight, point: Vector3): Vector3 {
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    // The renderer fits the shadow camera to its bounds as it draws.
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.updateMatrices(light);
    const { x, y } = light.shadow.mapSize;
    return point
      .clone()
      .applyMatrix4(light.shadow.matrix)
      .multiply(new Vector3(x, y, 1));
  }

  /**
   * Finds how far apart two places within a texel are, around its edges.
   *
   * @param {number} a - One place, in texels.
   * @param {number} b - The other place, in texels.
   * @returns {number} How far apart they are within a texel, from 0 to 0.5.
   */
  function measureSubtexel(a: number, b: number): number {
    const apart: number = (((a - b) % 1) + 1) % 1;
    return Math.min(apart, 1 - apart);
  }

  it('casts the shadows around the player wherever the player walks', () => {
    const { scene, daylight } = createVillageScene();
    for (const light of findShadowLights(scene)) {
      const { x: width, y: height } = light.shadow.mapSize;
      for (const focus of [
        { x: 0, z: -5 },
        { x: 0, z: 80 },
        { x: -40, z: 120 },
        { x: 30.37, z: 20.81 },
      ]) {
        for (let hour = 0; hour < 24; hour += 1.5) {
          daylight.centerShadows(focus);
          const look: DaylightLook = daylight.show(hour / 24);
          const texel: Vector3 = findTexel(
            light,
            new Vector3(focus.x, 0, focus.z),
          );
          expect(Math.abs(texel.x - width / 2)).toBeLessThanOrEqual(1);
          expect(Math.abs(texel.y - height / 2)).toBeLessThanOrEqual(1);
          const toward: Vector3 = light.position
            .clone()
            .sub(light.target.position)
            .normalize();
          expect(toward.angleTo(look.lightDirection)).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('keeps the shadows on the same texels as the player walks', () => {
    const { scene, daylight } = createVillageScene();
    const post = new Vector3(3.3, 0.8, 7.7);
    for (const light of findShadowLights(scene)) {
      for (const hour of [7, 12, 16.5, 0]) {
        daylight.show(hour / 24);
        daylight.centerShadows({ x: 0, z: 0 });
        const start: Vector3 = findTexel(light, post);
        for (let step = 1; step <= 300; step++) {
          daylight.centerShadows({ x: step * 0.071, z: step * 0.37 });
          const texel: Vector3 = findTexel(light, post);
          expect(measureSubtexel(texel.x, start.x)).toBeLessThan(1e-3);
          expect(measureSubtexel(texel.y, start.y)).toBeLessThan(1e-3);
        }
      }
    }
  });

  /**
   * Tells whether a point falls on the shadow map of a light, within its
   * depth too.
   *
   * @param {DirectionalLight} light - The light.
   * @param {Vector3} point - The point.
   * @returns {boolean} True if it does, or false otherwise.
   */
  function isOnMap(light: DirectionalLight, point: Vector3): boolean {
    const { x: width, y: height } = light.shadow.mapSize;
    const texel: Vector3 = findTexel(light, point);
    return (
      texel.x >= 0 &&
      texel.x <= width &&
      texel.y >= 0 &&
      texel.y <= height &&
      texel.z >= 0 &&
      texel.z <= 1
    );
  }

  it('casts sharper shadows around the player than far out', () => {
    const { scene } = createVillageScene();
    const [near, far] = findShadowLights(scene);
    const measureTexel = (light: DirectionalLight): number =>
      (light.shadow.camera.right - light.shadow.camera.left) /
      light.shadow.mapSize.x;
    // Sharper than the single square of 68 m across, of 4096 texels, cast
    // before.
    expect(measureTexel(near)).toBeLessThan(68 / 4096);
    expect(near.shadow.camera.right).toBeGreaterThanOrEqual(18);
    expect(far.shadow.camera.right).toBeGreaterThanOrEqual(100);
    expect(far.shadow.mapSize.x).toBeLessThan(near.shadow.mapSize.x);
  });

  it('casts the far shadows over the whole valley wherever one stands', () => {
    const { scene, daylight } = createVillageScene();
    const [, far] = findShadowLights(scene);
    for (const focus of VILLAGE_PLACEMENTS) {
      for (const hour of [6.2, 9, 12, 17.8, 19.5, 0, 4]) {
        daylight.centerShadows(focus);
        daylight.show(hour / 24);
        for (const placement of VILLAGE_PLACEMENTS) {
          for (const height of [0, 12]) {
            const point = new Vector3(placement.x, height, placement.z);
            expect([focus, hour, placement, isOnMap(far, point)]).toEqual([
              focus,
              hour,
              placement,
              true,
            ]);
          }
        }
      }
    }
  });

  it('keeps the near shadows on all the ground around the player', () => {
    const { scene, daylight } = createVillageScene();
    const [near] = findShadowLights(scene);
    const focus: Placement = VILLAGE_PLACEMENTS[0] ?? {
      model: 'fountain',
      x: 0,
      z: 0,
      yaw: 0,
    };
    for (const hour of [6.2, 9, 12, 17.8, 19.5, 0, 4]) {
      daylight.centerShadows(focus);
      daylight.show(hour / 24);
      for (let turn = 0; turn < 360; turn += 15) {
        const angle: number = (turn * Math.PI) / 180;
        for (const height of [0, 12]) {
          const point = new Vector3(
            focus.x + 15 * Math.sin(angle),
            height,
            focus.z + 15 * Math.cos(angle),
          );
          expect([hour, turn, height, isOnMap(near, point)]).toEqual([
            hour,
            turn,
            height,
            true,
          ]);
        }
      }
    }
  });

  it('casts the far shadows of only what is told to cast them', () => {
    const { scene } = createVillageScene();
    const [near, far] = findShadowLights(scene);
    const large = new Object3D();
    const part = new Mesh();
    large.add(part);
    castFarShadows(large);
    const small = new Mesh();
    for (const node of [large, part]) {
      expect(node.layers.test(far.shadow.camera.layers)).toBe(true);
      // It still shows, and casts the near shadows, as before.
      expect(node.layers.test(new Camera().layers)).toBe(true);
    }
    expect(small.layers.test(far.shadow.camera.layers)).toBe(false);
    expect(small.layers.test(near.shadow.camera.layers)).toBe(true);
  });

  it('shows the village at noon until told the time', () => {
    const { scene } = createVillageScene();
    expect((scene.background as Color).getHex()).toBe(
      findDaylight(NOON).sky.getHex(),
    );
  });
});

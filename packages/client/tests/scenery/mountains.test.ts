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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/scenery/mountains Tests for the mountains around the
 *   valley.
 */

import {
  Color,
  Group,
  Fog,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from 'three';
import type { BufferAttribute, Object3D, Scene } from 'three';
import { describe, expect, it } from 'vitest';

import { VILLAGE_TERRAIN, measureBoundaryReach } from '@clovervale/shared';
import type { Boundary, GroundVector } from '@clovervale/shared';

import {
  CAMERA_FAR,
  CAMERA_MAX_DISTANCE,
  VILLAGE_LEAST_ELEVATION,
} from '../../src/camera/viewport.ts';
import { tintMountains } from '../../src/scenery/mountains.ts';
import { createVillageScene } from '../../src/scenery/village-scene.ts';

/** The boundary the players cannot leave. */
const BOUNDARY: Boundary = VILLAGE_TERRAIN.boundary;
/**
 * How far out along the valley, along Z, the floor reaches that the
 * mountains are kept below the camera from, in meters: short of the last
 * stretch of the valley before the palisade gate, which is left out, as the
 * road beyond the gate is.
 */
const CAMERA_FLOOR_END = 40;
/**
 * The outline of the floor of the valley that the mountains are kept below
 * the camera from, up to {@link CAMERA_FLOOR_END}.
 */
const CAMERA_FLOOR: GroundVector[] = clipFloor(
  BOUNDARY.outline ?? [],
  CAMERA_FLOOR_END,
);
/**
 * How far from the middle of the boundary that floor reaches, at most, in
 * meters.
 */
const CAMERA_FLOOR_REACH: number = Math.max(
  ...CAMERA_FLOOR.map((point: GroundVector) =>
    Math.hypot(point.x - BOUNDARY.x, point.z - BOUNDARY.z),
  ),
);
/**
 * How far from the ground what the camera looks at can be, at most, in
 * meters.
 */
const FOCUS_SLACK = 2;
/**
 * The least room between the floor of the valley that the mountains are
 * kept below the camera from and the mountains, in meters.
 */
const CLEARANCE = 3;
/**
 * The least room between the mountains and the lowest the camera can go
 * above them, in meters.
 */
const CAMERA_HEADROOM = 0.3;
/** The number of directions the ground is measured in. */
const GROUND_DIRECTIONS = 120;
/**
 * How far from the way out through the gate the land rises from the back
 * of the hills to the nearest ridge, at least, in degrees: beyond the
 * mountain lake and its bank, which lie between them toward the gate.
 */
const CLOSED_BEYOND = 65;
/**
 * The longest stretch of flat ground left between the hills and the
 * nearest ridge, in meters.
 */
const LONGEST_FLAT = 5;
/**
 * How far out from the middle of the boundary the ground is followed up
 * the nearest ridge, in meters: short of its crest.
 */
const SLOPE_REACH = 220;
/** The most fog any part of a mountain may be drawn in, from 0 to 1. */
const MOST_FOG = 0.9;
/** The number of directions the skyline is measured in. */
const SKYLINE_DIRECTIONS = 360;
/** The number of directions every ridge is looked for in. */
const GAP_DIRECTIONS = 1440;
/** The height above the ground the gaps are looked for at, in meters. */
const GAP_HEIGHT = 3;
/** The least number of peaks a ridge has. */
const LEAST_PEAKS = 5;
/** How far around a peak stands above its neighbors, in degrees. */
const PEAK_WINDOW = 8;

/**
 * Finds the mountains of a scene: the group of the village without its
 * models named `mountains`.
 *
 * @param {Scene} scene - The scene.
 * @returns {Object3D} The mountains.
 * @throws {Error} If the scene has no group for its mountains.
 */
function findMountains(scene: Scene): Object3D {
  const mountains: Object3D | undefined = scene.getObjectByName('mountains');
  if (!(mountains instanceof Group)) {
    throw new Error('The scene has no group for its mountains.');
  }
  return mountains;
}

/**
 * Finds the ridges of the mountains of a scene, nearest first.
 *
 * @param {Scene} scene - The scene.
 * @returns {Mesh[]} The ridges.
 */
function findRidges(scene: Scene): Mesh[] {
  const mountains: Object3D = findMountains(scene);
  scene.updateMatrixWorld(true);
  const ridges: Mesh[] = mountains.children.filter(
    (child: Object3D): child is Mesh => child instanceof Mesh,
  );
  expect(ridges.length).toBeGreaterThanOrEqual(2);
  return ridges.toSorted(
    (a: Mesh, b: Mesh) => measureMeanReach(a) - measureMeanReach(b),
  );
}

/**
 * Lists the corners of a ridge, in world space.
 *
 * @param {Mesh} ridge - The ridge.
 * @returns {Vector3[]} The corners.
 */
function listCorners(ridge: Mesh): Vector3[] {
  const position = ridge.geometry.getAttribute('position') as BufferAttribute;
  return Array.from({ length: position.count }, (_, index: number) =>
    new Vector3().fromBufferAttribute(position, index).applyMatrix4(
      ridge.matrixWorld,
    ),
  );
}

/**
 * Measures how far a point is from the middle of the boundary along the
 * ground.
 *
 * @param {Vector3} point - The point.
 * @returns {number} The distance, in meters.
 */
function measureReach(point: Vector3): number {
  return Math.hypot(point.x - BOUNDARY.x, point.z - BOUNDARY.z);
}

/**
 * Cuts the outline of the floor of the valley off along a line square with
 * the Z axis.
 *
 * @param {readonly GroundVector[]} outline - The corners of the outline,
 *   in order around it.
 * @param {number} end - Where the line crosses the Z axis, in meters.
 * @returns {GroundVector[]} The corners of the outline up to the line, and
 *   where it crosses the line, in order around it.
 */
function clipFloor(
  outline: readonly GroundVector[],
  end: number,
): GroundVector[] {
  return outline.flatMap((start: GroundVector, index: number) => {
    const next: GroundVector = outline[(index + 1) % outline.length] ?? start;
    const kept: GroundVector[] = start.z <= end ? [start] : [];
    if (start.z <= end !== next.z <= end) {
      const share: number = (end - start.z) / (next.z - start.z);
      kept.push({ x: start.x + (next.x - start.x) * share, z: end });
    }
    return kept;
  });
}

/**
 * Measures how far a point on the ground is from the floor of the valley
 * that the mountains are kept below the camera from.
 *
 * @param {GroundVector} point - The point.
 * @returns {number} The distance, in meters, 0 on the floor.
 */
function measureFromFloor(point: GroundVector): number {
  let isInside = false;
  let nearest = Infinity;
  for (const [index, start] of CAMERA_FLOOR.entries()) {
    const end: GroundVector =
      CAMERA_FLOOR[(index + 1) % CAMERA_FLOOR.length] ?? start;
    const dx: number = end.x - start.x;
    const dz: number = end.z - start.z;
    const length: number = dx * dx + dz * dz;
    const along: number =
      length === 0
        ? 0
        : Math.min(
            Math.max(
              ((point.x - start.x) * dx + (point.z - start.z) * dz) / length,
              0,
            ),
            1,
          );
    nearest = Math.min(
      nearest,
      Math.hypot(
        point.x - start.x - along * dx,
        point.z - start.z - along * dz,
      ),
    );
    if (
      start.z > point.z !== end.z > point.z &&
      point.x < start.x + (dx * (point.z - start.z)) / dz
    ) {
      isInside = !isInside;
    }
  }
  return isInside ? 0 : nearest;
}

/**
 * Measures how far the corners of a ridge are from the middle of the
 * boundary along the ground, on average.
 *
 * @param {Mesh} ridge - The ridge.
 * @returns {number} The mean distance, in meters.
 */
function measureMeanReach(ridge: Mesh): number {
  const corners: Vector3[] = listCorners(ridge);
  const sum: number = corners.reduce(
    (total: number, corner: Vector3) => total + measureReach(corner),
    0,
  );
  return sum / corners.length;
}

/**
 * Measures the farthest a point can be from the camera, wherever the
 * players and the camera go.
 *
 * @param {Vector3} point - The point.
 * @returns {number} The distance, in meters.
 */
function measureFarthestView(point: Vector3): number {
  const focus: number = Math.hypot(
    measureReach(point) + CAMERA_FLOOR_REACH,
    Math.abs(point.y) + FOCUS_SLACK,
  );
  return focus + CAMERA_MAX_DISTANCE;
}

/**
 * Tells how much fog a point at a depth is drawn in, as three.js draws it.
 *
 * @param {Fog} fog - The fog.
 * @param {number} depth - The depth of the point from the camera, in meters.
 * @returns {number} The amount of fog, from 0 to 1.
 */
function measureFog(fog: Fog, depth: number): number {
  const t: number = Math.min(
    Math.max((depth - fog.near) / (fog.far - fog.near), 0),
    1,
  );
  return t * t * (3 - 2 * t);
}

/**
 * Measures how high a ridge rises in a direction, seen from the middle of
 * the boundary on the ground.
 *
 * @param {Mesh} ridge - The ridge.
 * @param {number} degrees - The direction along the ground, in degrees.
 * @returns {number} The angle of the top of the ridge above the horizon, in
 *   degrees.
 */
function measureSkyline(ridge: Mesh, degrees: number): number {
  const origin = new Vector3(BOUNDARY.x, 0, BOUNDARY.z);
  const turn: number = (degrees * Math.PI) / 180;
  let low = 0;
  let high = 60;
  for (let step = 0; step < 16; step++) {
    const middle: number = (low + high) / 2;
    const rise: number = (middle * Math.PI) / 180;
    const direction = new Vector3(
      Math.sin(turn) * Math.cos(rise),
      Math.sin(rise),
      Math.cos(turn) * Math.cos(rise),
    );
    const hits = new Raycaster(origin, direction).intersectObject(ridge);
    if (hits.length > 0) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

/**
 * Measures how high some land rises at a point along the ground, out from
 * the middle of the boundary.
 *
 * @param {readonly Object3D[]} land - The land.
 * @param {number} turn - The direction along the ground, as the turn around
 *   the Y axis from +Z toward +X, in radians.
 * @param {number} reach - How far out from the middle of the boundary, in
 *   meters.
 * @returns {number} The height of the top of the land there, in meters, or
 *   -Infinity where there is none.
 */
function measureLand(
  land: readonly Object3D[],
  turn: number,
  reach: number,
): number {
  const above = new Vector3(
    BOUNDARY.x + Math.sin(turn) * reach,
    500,
    BOUNDARY.z + Math.cos(turn) * reach,
  );
  const down = new Vector3(0, -1, 0);
  const [top] = new Raycaster(above, down).intersectObjects([...land]);
  return top?.point.y ?? -Infinity;
}

/**
 * Finds the peaks of a skyline: the points that stand above every other
 * point near them.
 *
 * @param {readonly number[]} skyline - The heights of the skyline, one a
 *   degree around.
 * @returns {number[]} The heights of the peaks.
 */
function findPeaks(skyline: readonly number[]): number[] {
  const count: number = skyline.length;
  return skyline.filter((height: number, index: number) => {
    for (let offset = -PEAK_WINDOW; offset <= PEAK_WINDOW; offset++) {
      const other: number = skyline[(index + offset + count) % count] ?? 0;
      if (offset !== 0 && other >= height) {
        return false;
      }
    }
    return true;
  });
}

describe('the mountains around the valley', () => {
  const scene: Scene = createVillageScene().scene;

  it('stand beyond the reach of the players', () => {
    const ridges: Mesh[] = findRidges(scene);
    for (const ridge of ridges) {
      for (const corner of listCorners(ridge)) {
        expect(measureFromFloor(corner)).toBeGreaterThan(CLEARANCE);
      }
    }
  });

  it('stay below wherever the camera can go', () => {
    const ridges: Mesh[] = findRidges(scene);
    const slope: number = Math.tan(
      (VILLAGE_LEAST_ELEVATION * Math.PI) / 180,
    );
    for (let index = 0; index < GROUND_DIRECTIONS; index++) {
      const turn: number = (index * 2 * Math.PI) / GROUND_DIRECTIONS;
      for (
        let reach = 0;
        reach <= CAMERA_FLOOR_REACH + CAMERA_MAX_DISTANCE;
        reach++
      ) {
        const distance: number = measureFromFloor({
          x: BOUNDARY.x + Math.sin(turn) * reach,
          z: BOUNDARY.z + Math.cos(turn) * reach,
        });
        if (distance > CAMERA_MAX_DISTANCE) {
          continue;
        }
        expect(measureLand(ridges, turn, reach)).toBeLessThan(
          distance * slope - CAMERA_HEADROOM,
        );
      }
    }
  });

  it('rise from the back of the hills with no flat ring between', () => {
    const [nearest] = findRidges(scene);
    const hills: Object3D | undefined = scene.getObjectByName('hills');
    const slopes: Object3D | undefined = hills?.children.find(
      (child: Object3D) =>
        child instanceof Mesh && !(child instanceof InstancedMesh),
    );
    if (nearest === undefined || slopes === undefined) {
      throw new Error('The scene has no hills or no mountains.');
    }
    for (let index = 0; index < GROUND_DIRECTIONS; index++) {
      const degrees: number = (index * 360) / GROUND_DIRECTIONS;
      if (Math.min(degrees, 360 - degrees) < CLOSED_BEYOND) {
        continue;
      }
      const turn: number = (degrees * Math.PI) / 180;
      const edge: number = measureBoundaryReach(BOUNDARY, {
        x: Math.sin(turn),
        z: Math.cos(turn),
      });
      let risen = false;
      let flat = 0;
      let longest = 0;
      for (let reach: number = edge; reach <= SLOPE_REACH; reach++) {
        if (measureLand([slopes, nearest], turn, reach) > 0) {
          risen = true;
          flat = 0;
        } else if (risen) {
          flat++;
          longest = Math.max(longest, flat);
        }
      }
      expect(longest, String(degrees)).toBeLessThanOrEqual(LONGEST_FLAT);
    }
  });

  it('stay within the far plane and clear of the fog', () => {
    const ridges: Mesh[] = findRidges(scene);
    expect(scene.fog).toBeInstanceOf(Fog);
    const fog = scene.fog as Fog;
    for (const ridge of ridges) {
      for (const corner of listCorners(ridge)) {
        const farthest: number = measureFarthestView(corner);
        expect(farthest).toBeLessThan(CAMERA_FAR);
        expect(measureFog(fog, farthest)).toBeLessThan(MOST_FOG);
      }
    }
  });

  it('grow paler and nearer the sky the farther they are', () => {
    const ridges: Mesh[] = findRidges(scene);
    const sky: Color = scene.background as Color;
    const distances: number[] = ridges.map((ridge: Mesh) => {
      expect(ridge.material).toBeInstanceOf(MeshStandardMaterial);
      const color: Color = (ridge.material as MeshStandardMaterial).color;
      return Math.hypot(color.r - sky.r, color.g - sky.g, color.b - sky.b);
    });
    for (let index = 1; index < distances.length; index++) {
      expect(distances[index]).toBeLessThan(distances[index - 1] ?? 0);
    }
  });

  it('ring the valley without a gap, each facing it', () => {
    const ridges: Mesh[] = findRidges(scene);
    const origin = new Vector3(BOUNDARY.x, GAP_HEIGHT, BOUNDARY.z);
    for (const ridge of ridges) {
      for (let index = 0; index < GAP_DIRECTIONS; index++) {
        const turn: number = (index * 2 * Math.PI) / GAP_DIRECTIONS;
        const direction = new Vector3(Math.sin(turn), 0, Math.cos(turn));
        const hits = new Raycaster(origin, direction).intersectObject(ridge);
        expect(hits.length).toBeGreaterThan(0);
      }
    }
  });

  it('rise into peaks and saddles of different heights', () => {
    const ridges: Mesh[] = findRidges(scene);
    for (const ridge of ridges) {
      const skyline: number[] = Array.from(
        { length: SKYLINE_DIRECTIONS },
        (_, index: number) =>
          measureSkyline(ridge, (index * 360) / SKYLINE_DIRECTIONS),
      );
      const peaks: number[] = findPeaks(skyline);
      expect(peaks.length).toBeGreaterThanOrEqual(LEAST_PEAKS);
      expect(Math.max(...peaks)).toBeGreaterThan(Math.min(...peaks) * 1.3);
      expect(Math.min(...skyline)).toBeLessThan(Math.max(...skyline) * 0.6);
    }
  });

  it('come out the same every time', () => {
    const ridges: Mesh[] = findRidges(scene);
    const again: Mesh[] = findRidges(createVillageScene().scene);
    expect(again.map(listCorners)).toEqual(ridges.map(listCorners));
  });

  it('stand on the ground, reaching down into it', () => {
    const ridges: Mesh[] = findRidges(scene);
    const mountains: Object3D = findMountains(scene);
    const ground: Object3D[] = scene.children.filter(
      (child: Object3D) => child !== mountains,
    );
    for (const ridge of ridges) {
      const corners: Vector3[] = listCorners(ridge);
      const lowest: number = Math.min(
        ...corners.map((corner: Vector3) => corner.y),
      );
      expect(lowest).toBeLessThanOrEqual(0);
      for (const corner of corners) {
        if (corner.y > 0) {
          continue;
        }
        const above = new Vector3(corner.x, 1, corner.z);
        const down = new Vector3(0, -1, 0);
        const hits = new Raycaster(above, down).intersectObjects(ground);
        expect(hits.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('tintMountains', () => {
  /**
   * Lists the colors of the ridges of fresh mountains, and their glow.
   *
   * @param {Color} sky - The color of the sky to tint them with.
   * @param {number} share - How far to tint them.
   * @returns {[Color[], Color[], Color[]]} The colors of the ridges as
   *   created and as tinted, and the light they give off by themselves,
   *   nearest first.
   */
  function tint(sky: Color, share: number): [Color[], Color[], Color[]] {
    const scene: Scene = createVillageScene().scene;
    const ridges: Mesh[] = findRidges(scene);
    const materials: MeshStandardMaterial[] = ridges.map(
      (ridge: Mesh) => ridge.material as MeshStandardMaterial,
    );
    const own: Color[] = materials.map((material) => material.color.clone());
    tintMountains(findMountains(scene), sky, share);
    return [
      own,
      materials.map((material) => material.color.clone()),
      materials.map((material) =>
        material.emissive.clone().multiplyScalar(material.emissiveIntensity),
      ),
    ];
  }

  it('leaves the mountains in their own colors when untinted', () => {
    const [own, tinted, glow] = tint(new Color('#e2643c'), 0);
    expect(tinted).toEqual(own);
    for (const color of glow) {
      expect(color.equals(new Color(0, 0, 0))).toBe(true);
    }
  });

  it('gives them the color of the sky, nearer ones a little darker', () => {
    const sky = new Color('#0e1a3c');
    const [, tinted, glow] = tint(sky, 1);
    for (const color of tinted) {
      expect(color.equals(new Color(0, 0, 0))).toBe(true);
    }
    const shades: number[] = glow.map((color: Color) => {
      const shade: number = color.b / sky.b;
      expect(color.r).toBeCloseTo(sky.r * shade, 9);
      expect(color.g).toBeCloseTo(sky.g * shade, 9);
      return shade;
    });
    for (let index = 0; index < shades.length; index++) {
      expect(shades[index]).toBeGreaterThan(0.4);
      expect(shades[index]).toBeLessThan(1);
      expect(shades[index]).toBeGreaterThan(shades[index - 1] ?? 0);
    }
  });
});

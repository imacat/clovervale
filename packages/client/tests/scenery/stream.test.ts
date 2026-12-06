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
 * @module client/tests/scenery/stream Tests for the stream laid on the
 *   ground of the village.
 */

import { Color, Mesh, Raycaster, Vector3 } from 'three';
import type { MeshPhysicalMaterial, Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import { MAIN_STREAM, ROAD_BRIDGE } from '@clovervale/shared';
import type { BandPoint } from '@clovervale/shared';

import {
  MOUNTAIN_LAKE,
  TintedMountainLake,
  createMountainLake,
} from '../../src/scenery/mountain-lake.ts';
import type { MountainLake } from '../../src/scenery/mountain-lake.ts';
import { TintedStream, createStream } from '../../src/scenery/stream.ts';
import type { Stream } from '../../src/scenery/stream.ts';

/**
 * Finds the material of a part of the stream or the lake.
 *
 * @param {Object3D | undefined} part - The part.
 * @returns {MeshPhysicalMaterial} Its material.
 */
function findMaterial(part: Object3D | undefined): MeshPhysicalMaterial {
  if (!(part instanceof Mesh)) {
    throw new Error('The part is not a mesh.');
  }
  return part.material as MeshPhysicalMaterial;
}

describe('the stream', () => {
  const stream: Object3D = createStream().group;
  stream.updateMatrixWorld(true);

  it('runs into the mountain lake', () => {
    const mouth: BandPoint | undefined = MAIN_STREAM.at(-1);
    expect(mouth).toBeDefined();
    expect(MOUNTAIN_LAKE.isInside(mouth ?? { x: 0, z: 0 })).toBe(true);
  });

  it('lays the deck of the road bridge flush with the ground', () => {
    const down = new Vector3(0, -1, 0);
    const [hit] = new Raycaster(
      new Vector3(ROAD_BRIDGE.x, 10, ROAD_BRIDGE.z),
      down,
    ).intersectObject(stream, true);
    expect(hit?.point.y).toBeGreaterThan(0);
    expect(hit?.point.y).toBeLessThan(0.15);
  });
});

describe('TintedStream', () => {
  it('keeps the water and the pools in their own colors when untinted', () => {
    const stream: Stream = createStream();
    const [, water, pools] = stream.group.children;
    const materials: MeshPhysicalMaterial[] = [water, pools].map(
      findMaterial,
    );
    const own: Color[] = materials.map((material) => material.color.clone());
    new TintedStream(stream).tint(new Color('#bfe4f2'), 0);
    expect(materials.map((material) => material.color)).toEqual(own);
    for (const material of materials) {
      expect(material.emissive.equals(new Color(0, 0, 0))).toBe(true);
      expect(material.specularIntensity).toBe(1);
    }
  });

  it('darkens the water and the pools at night as the lake water', () => {
    const sky = new Color('#0e1a3c');
    const stream: Stream = createStream();
    new TintedStream(stream).tint(sky, 1);
    const lake: MountainLake = createMountainLake();
    new TintedMountainLake(lake).tint(sky, 1);
    const [lakeWater] = lake.group.children;
    const expected: MeshPhysicalMaterial = findMaterial(lakeWater);
    const [, water, pools] = stream.group.children;
    for (const material of [water, pools].map(findMaterial)) {
      expect(material.color.equals(expected.color)).toBe(true);
      expect(material.emissive.equals(expected.emissive)).toBe(true);
      expect(material.specularIntensity).toBe(expected.specularIntensity);
    }
  });

  it('dims the glint of the light on the water and the pools at night', () => {
    const stream: Stream = createStream();
    const [, water, pools] = stream.group.children;
    const materials: MeshPhysicalMaterial[] = [water, pools].map(
      findMaterial,
    );
    const tinted = new TintedStream(stream);
    tinted.tint(new Color('#0e1a3c'), 0.5);
    const dusk: number[] = materials.map(
      (material) => material.specularIntensity,
    );
    tinted.tint(new Color('#0e1a3c'), 1);
    materials.forEach((material, index) => {
      expect(dusk[index]).toBeLessThan(1);
      expect(material.specularIntensity).toBeLessThan(dusk[index] ?? 0);
      expect(material.specularIntensity).toBeGreaterThan(0);
    });
  });
});

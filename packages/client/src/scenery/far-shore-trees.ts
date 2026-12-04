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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/30
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/far-shore-trees Standing pine trees beyond the far
 *   shore of the mountain lake, on the lakeside meadow and low on the foot
 *   of the mountains.
 */

import { Matrix4, Quaternion, Raycaster, Vector3 } from 'three';
import type { InstancedMesh, Object3D } from 'three';

import { TREE_GIRTH, TREE_HEIGHT, createPineTrees } from './pine-trees.ts';
import { pickInRange } from './ranges.ts';
import { createRandom } from './seeded-random.ts';

/** Where a pine tree stands, across and along the ground, in meters. */
type TreeSpot = readonly [x: number, z: number];

/**
 * Where the pine trees stand, on the lakeside meadow and on the foot of
 * the mountains beyond the lake up to 14 meters high: in loose clumps, at
 * least 6.5 meters apart, beyond where the camera can go, at least 3
 * meters from the water, 5.5 meters from the mountain road on toward the
 * pass, and 10 meters from the far landing of the ferry.
 */
const TREE_SPOTS: readonly TreeSpot[] = [
  [23, 161],
  [115.5, 104],
  [-3.5, 130.5],
  [-41, 133.5],
  [-42, 147],
  [-78.5, 103.5],
  [-98, 127],
  [92, 117.5],
  [-81, 120.5],
  [86, 127.5],
  [129.5, 98.5],
  [100, 127.5],
  [-24, 142],
  [-4.5, 151.5],
  [-13.5, 135.5],
  [29.5, 157],
  [34.5, 141.5],
  [45, 143.5],
  [107, 112.5],
  [105.5, 123],
  [107, 105.5],
  [72, 123],
  [19.5, 131.5],
  [122.5, 102.5],
  [65, 130.5],
  [55.5, 153.5],
  [-23, 129],
  [-57, 133],
  [16, 143.5],
  [-9, 164.5],
  [64, 138.5],
  [112.5, 116.5],
  [85, 118.5],
  [-21, 148.5],
  [44.5, 151],
  [-64, 135],
  [-6, 137.5],
  [39.5, 156.5],
  [-33, 132.5],
  [74, 134],
  [80.5, 112],
  [-46, 139],
  [-71, 135.5],
  [-37.5, 141],
  [-12.5, 145],
  [20, 152.5],
  [40, 137],
  [27.5, 134.5],
  [8, 159],
  [-35, 149],
  [-86.5, 134.5],
  [131.5, 90],
  [-86.5, 126],
  [-71, 123],
  [74, 114],
  [60.5, 125.5],
  [123.5, 96],
  [56.5, 138.5],
  [70, 142.5],
  [37, 148],
  [23, 140.5],
  [-51, 153],
  [28, 149],
  [-52.5, 146],
  [52, 144],
  [100, 117],
  [10, 146],
  [-15.5, 155],
  [93, 130],
  [67, 148.5],
];
/** How deep a pine tree sinks into the ground, in meters. */
const TREE_SINK = 0.3;
/**
 * How high above the mountains the ground under a pine tree is looked for
 * from, in meters.
 */
const LOOK_HEIGHT = 500;
/** The seed of how the pine trees look, the same every time. */
const SEED = 0xfa7e;

/**
 * Creates the pine trees beyond the far shore of the mountain lake, on the
 * lakeside meadow and low on the foot of the mountains there, as the hills
 * have them.  They are the same every time.
 *
 * @param {Object3D} mountains - The mountains, as they stand in the scene,
 *   which the trees stand on where they rise above the ground.
 * @returns {InstancedMesh} The trees, named `far-shore-trees`, drawn all
 *   at once.
 */
export function createFarShoreTrees(mountains: Object3D): InstancedMesh {
  mountains.updateMatrixWorld(true);
  const random: () => number = createRandom(SEED);
  const raycaster = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const up = new Vector3(0, 1, 0);
  const places: Matrix4[] = TREE_SPOTS.map(([x, z]: TreeSpot): Matrix4 => {
    const height: number = pickInRange(TREE_HEIGHT, random());
    const girth: number = pickInRange(TREE_GIRTH, random());
    const yaw: number = random() * 2 * Math.PI;
    raycaster.set(new Vector3(x, LOOK_HEIGHT, z), down);
    const [slope] = raycaster.intersectObject(mountains, true);
    const ground: number = Math.max(0, slope?.point.y ?? 0);
    return new Matrix4().compose(
      new Vector3(x, ground - TREE_SINK, z),
      new Quaternion().setFromAxisAngle(up, yaw),
      new Vector3(height * girth, height, height * girth),
    );
  });
  const trees: InstancedMesh = createPineTrees(places, random);
  trees.name = 'far-shore-trees';
  return trees;
}

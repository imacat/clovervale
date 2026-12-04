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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/25
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/scenery/pine-trees Shaping the pine trees that stand on
 *   the hills and beyond the mountain lake, drawn all at once.
 */

import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  InstancedMesh,
  MeshStandardMaterial,
} from 'three';
import type { Matrix4, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { pickInRange } from './ranges.ts';
import type { Range } from './ranges.ts';
import { tintTowardSky } from './sky-tint.ts';
import type { SkyTinted } from './sky-tint.ts';

/**
 * A tier of the branches of a pine tree: its radius at the bottom and at
 * the top, and the height of its bottom and of its top, each as a share
 * of the height of the tree.
 */
type Tier = readonly [bottom: number, top: number, low: number, high: number];

/** How the pine trees look, and how they melt into the sky. */
export interface TreeLook {
  /** Their color. */
  readonly color: string;
  /**
   * How bright they are when they take on the color of the sky, as a share
   * of the brightness of the sky.
   */
  readonly skyShade: number;
}

/** How the pine trees look: darker still than the slopes of the hills. */
export const TREE_LOOK: TreeLook = { color: '#3f7d4f', skyShade: 0.42 };
/** How tall a pine tree is, in meters. */
export const TREE_HEIGHT: Range = [4, 7];
/** How much wider or narrower a pine tree is, as a share of its width. */
export const TREE_GIRTH: Range = [0.85, 1.15];
/** How bright a pine tree is, as a share of the color of the trees. */
const TREE_SHADE: Range = [0.8, 1.1];
/** The number of sides of a tier of a pine tree. */
const TREE_SIDES = 6;
/** The tiers of a pine tree, as a share of its height, bottom first. */
const TIERS: readonly Tier[] = [
  [0.3, 0.085, 0, 0.5],
  [0.23, 0.056, 0.42, 0.75],
  [0.16, 0, 0.66, 1],
];

/**
 * Creates the shape of a pine tree.
 *
 * @returns {BufferGeometry} The tree, one meter tall, standing on the
 *   origin.
 */
function createTreeShape(): BufferGeometry {
  const tiers: BufferGeometry[] = TIERS.map(
    ([bottom, top, low, high]: Tier) => {
      const tier = new CylinderGeometry(top, bottom, high - low, TREE_SIDES);
      tier.translate(0, (low + high) / 2, 0);
      return tier;
    },
  );
  return mergeGeometries(tiers);
}

/**
 * Creates pine trees as the hills have them, drawn all at once, each a
 * little brighter or darker than the next.
 *
 * @param {readonly Matrix4[]} places - How each tree stands, from one
 *   meter tall on the origin.
 * @param {() => number} random - The source of numbers that seem random.
 * @returns {InstancedMesh} The trees.
 */
export function createPineTrees(
  places: readonly Matrix4[],
  random: () => number,
): InstancedMesh {
  const material = new MeshStandardMaterial({
    color: TREE_LOOK.color,
    roughness: 1,
    flatShading: true,
  });
  const trees = new InstancedMesh(createTreeShape(), material, places.length);
  places.forEach((place: Matrix4, index: number) => {
    trees.setMatrixAt(index, place);
    trees.setColorAt(
      index,
      new Color().setScalar(pickInRange(TREE_SHADE, random())),
    );
  });
  trees.computeBoundingSphere();
  return trees;
}

/**
 * Pine trees, as {@link createPineTrees} creates them, which take on the
 * color of the sky instead of their own, as far as told, as the trees on
 * the hills do.
 */
export class TintedPineTrees implements SkyTinted {
  /** The trees. */
  readonly object: Mesh;

  /**
   * Has pine trees take on the color of the sky when told.
   *
   * @param {Mesh} trees - The trees.
   */
  constructor(trees: Mesh) {
    this.object = trees;
  }

  /**
   * Has the trees take on the color of the sky instead of their own, as
   * far as told.
   *
   * @param {Color} sky - The color of the sky.
   * @param {number} share - How far they take on the color of the sky,
   *   from 0 for their own color to 1 for the color of the sky alone.
   */
  tint(sky: Color, share: number): void {
    const material = this.object.material as MeshStandardMaterial;
    tintTowardSky(
      material,
      TREE_LOOK.color,
      sky,
      share,
      TREE_LOOK.skyShade * share,
    );
  }
}

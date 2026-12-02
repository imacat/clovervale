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
 * @module client/scenery/flat-pieces Flat, level pieces lying on the
 *   ground: sheets in a shape and strips between two edges, and the
 *   outlines they are laid in.
 */

import {
  BufferGeometry,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from 'three';

import type { GroundVector } from '@clovervale/shared';

/**
 * Widens an outline once round an area by a margin all the way round.
 *
 * @param {readonly GroundVector[]} outline - The outline.
 * @param {number} margin - How far out to widen it, in meters.
 * @returns {GroundVector[]} The widened outline.
 */
export function widenOutline(
  outline: readonly GroundVector[],
  margin: number,
): GroundVector[] {
  const count: number = outline.length;
  let area = 0;
  outline.forEach((point: GroundVector, index: number) => {
    const next: GroundVector = outline[(index + 1) % count] ?? point;
    area += point.x * next.z - next.x * point.z;
  });
  const outward: number = area > 0 ? 1 : -1;
  return outline.map((point: GroundVector, index: number): GroundVector => {
    const before: GroundVector = outline[(index + count - 1) % count] ?? point;
    const after: GroundVector = outline[(index + 1) % count] ?? point;
    const [x, z] = [after.x - before.x, after.z - before.z];
    const length: number = Math.hypot(x, z);
    return {
      x: point.x + (outward * margin * z) / length,
      z: point.z - (outward * margin * x) / length,
    };
  });
}

/**
 * Creates a flat, level strip between two edges.
 *
 * @param {readonly GroundVector[]} left - The points of one edge, row by
 *   row.
 * @param {readonly GroundVector[]} right - The points of the other edge,
 *   row by row, across from those of the first.
 * @param {number} height - How high it lies, in meters.
 * @returns {BufferGeometry} The strip, facing up.
 */
export function createStrip(
  left: readonly GroundVector[],
  right: readonly GroundVector[],
  height: number,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  left.forEach((leftPoint: GroundVector, row: number) => {
    const rightPoint: GroundVector = right[row] ?? leftPoint;
    positions.push(
      leftPoint.x,
      height,
      leftPoint.z,
      rightPoint.x,
      height,
      rightPoint.z,
    );
    if (row > 0) {
      const [lastLeft, lastRight, nextLeft, nextRight] = [
        2 * row - 2,
        2 * row - 1,
        2 * row,
        2 * row + 1,
      ];
      indices.push(
        lastLeft,
        lastRight,
        nextLeft,
        nextLeft,
        lastRight,
        nextRight,
      );
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return orientUp(geometry);
}

/**
 * Creates a flat, level sheet in a shape.
 *
 * @param {readonly GroundVector[]} outline - The edge of the sheet, once
 *   round it, in the world.
 * @param {number} height - How high it lies, in meters.
 * @returns {BufferGeometry} The sheet, facing up.
 */
export function createSheet(
  outline: readonly GroundVector[],
  height: number,
): BufferGeometry {
  const corners: Vector2[] = outline.map(
    ({ x, z }: GroundVector) => new Vector2(x, z),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      outline.flatMap(({ x, z }: GroundVector) => [x, height, z]),
      3,
    ),
  );
  geometry.setIndex(ShapeUtils.triangulateShape(corners, []).flat());
  return orientUp(geometry);
}

/**
 * Turns every triangle of a flat, level geometry to face up, and gives it
 * the normals of a flat face.
 *
 * @param {BufferGeometry} geometry - The geometry, indexed.
 * @returns {BufferGeometry} The geometry, without an index.
 */
export function orientUp(geometry: BufferGeometry): BufferGeometry {
  const index: number[] = Array.from(geometry.getIndex()?.array ?? []);
  const position = geometry.getAttribute('position');
  for (let corner = 0; corner + 2 < index.length; corner += 3) {
    const [a = 0, b = 0, c = 0] = index.slice(corner, corner + 3);
    const turn: number =
      (position.getX(b) - position.getX(a)) *
        (position.getZ(c) - position.getZ(a)) -
      (position.getZ(b) - position.getZ(a)) *
        (position.getX(c) - position.getX(a));
    // The corners of a face that faces down turn this way; two of them
    // swapped, it faces up.
    if (turn > 0) {
      index[corner + 1] = c;
      index[corner + 2] = b;
    }
  }
  geometry.setIndex(index);
  const flat: BufferGeometry = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

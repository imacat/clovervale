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
 * @module client/scenery/land-rings Low-poly rings of land around a
 *   middle.
 */

import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
} from 'three';

/**
 * A point on a ridge or on a ring of hills: its direction around the
 * middle, as the turn around the Y axis from +Z toward +X, in radians,
 * and its distance out from the middle and its height, in meters.
 */
export type RidgePoint = readonly [
  turn: number,
  distance: number,
  height: number,
];

/**
 * Puts the corners of a triangle of a ring of land into a list of
 * positions.
 *
 * @param {number[]} positions - The positions, three numbers a corner.
 * @param {readonly RidgePoint[]} corners - The corners.
 */
function addTriangle(
  positions: number[],
  corners: readonly RidgePoint[],
): void {
  for (const [turn, distance, height] of corners) {
    positions.push(
      Math.sin(turn) * distance,
      height,
      Math.cos(turn) * distance,
    );
  }
}

/**
 * Creates a low-poly ring of land around the middle, from rows of points
 * that each go once around it, the first row its inner edge, each next
 * row farther out, its top side facing up and toward the middle where it
 * rises outward.  A ring left open has a gap between the last point of
 * each row and the first.
 *
 * @param {readonly (readonly RidgePoint[])[]} rows - The rows, each with
 *   as many points, one a column, in order around the middle.
 * @param {string} color - The color of the land.
 * @param {boolean} [isClosed] - Whether the ring closes, as by default, or
 *   is left open.
 * @returns {Mesh} The ring, with flat facets in the color, around the
 *   origin.
 */
export function createRing(
  rows: readonly (readonly RidgePoint[])[],
  color: string,
  isClosed = true,
): Mesh {
  const columns: number = rows[0]?.length ?? 0;
  const spans: number = isClosed ? columns : columns - 1;
  const positions: number[] = [];
  for (let band = 0; band + 1 < rows.length; band++) {
    const lower: readonly RidgePoint[] = rows[band] ?? [];
    const upper: readonly RidgePoint[] = rows[band + 1] ?? [];
    for (let column = 0; column < spans; column++) {
      // In a closed ring, the last column joins the first.
      const next: number = (column + 1) % columns;
      const a: RidgePoint | undefined = lower[column];
      const b: RidgePoint | undefined = lower[next];
      const c: RidgePoint | undefined = upper[column];
      const d: RidgePoint | undefined = upper[next];
      if (
        a === undefined ||
        b === undefined ||
        c === undefined ||
        d === undefined
      ) {
        continue;
      }
      // The facets lean one way and the other in turn.
      if ((column + band) % 2 === 0) {
        addTriangle(positions, [a, c, b]);
        addTriangle(positions, [b, c, d]);
      } else {
        addTriangle(positions, [a, d, b]);
        addTriangle(positions, [a, c, d]);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color,
    roughness: 1,
    flatShading: true,
  });
  return new Mesh(geometry, material);
}

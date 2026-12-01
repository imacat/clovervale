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
 * @module client/tests/scenery/obstacle-outlines Tests for drawing on the
 *   ground what stands in the way of the players.
 */

import { BufferAttribute, LineLoop, LineSegments } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

import {
  PLAYER_RADIUS,
  Terrain,
  measureBoundaryReach,
} from '@clovervale/shared';
import type { Boundary, GroundVector } from '@clovervale/shared';

import { createObstacleOutlines } from '../../src/scenery/obstacle-outlines.ts';

/** Some ground with a turned box, a circle and a boundary. */
const TERRAIN = new Terrain(
  [
    { shape: 'box', x: 4, z: 1, halfWidth: 2, halfDepth: 0.5, yaw: 90 },
    { shape: 'circle', x: -3, z: 2, radius: 1.5 },
  ],
  { x: 0, z: 0, radius: 10 },
);

/**
 * Lists the corners of an outline.
 *
 * @param {Object3D | undefined} outline - The outline.
 * @returns {[number, number, number][]} The corners, as X, Y and Z.
 */
function listCorners(
  outline: Object3D | undefined,
): [number, number, number][] {
  expect(outline).toBeInstanceOf(LineLoop);
  const position = (outline as LineLoop).geometry.getAttribute(
    'position',
  ) as BufferAttribute;
  return Array.from({ length: position.count }, (_, index: number) => [
    position.getX(index),
    position.getY(index),
    position.getZ(index),
  ]);
}

/**
 * Measures how far a point lies from a line segment.
 *
 * @param {GroundVector} point - The point.
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @returns {number} The distance, in meters.
 */
function measureFromPiece(
  point: GroundVector,
  start: GroundVector,
  end: GroundVector,
): number {
  const ex: number = end.x - start.x;
  const ez: number = end.z - start.z;
  const square: number = ex * ex + ez * ez;
  const share: number =
    square === 0
      ? 0
      : Math.min(
          Math.max(
            ((point.x - start.x) * ex + (point.z - start.z) * ez) / square,
            0,
          ),
          1,
        );
  return Math.hypot(
    point.x - start.x - ex * share,
    point.z - start.z - ez * share,
  );
}

describe('createObstacleOutlines', () => {
  const outlines = createObstacleOutlines(TERRAIN);
  const [box, circle, boundary] = outlines.children;

  it('draws a closed outline for every obstacle, and the boundary last', () => {
    expect(outlines.children).toHaveLength(3);
  });

  it('draws a box by its corners, turned as it is', () => {
    const corners = listCorners(box).map(([x, , z]) => [x, z]);
    const expected: [number, number][] = [
      [3.5, 3],
      [3.5, -1],
      [4.5, -1],
      [4.5, 3],
    ];
    expect(corners).toHaveLength(4);
    for (const [x, z] of expected) {
      expect(
        corners.some(
          ([cx = Number.NaN, cz = Number.NaN]) =>
            Math.abs(cx - x) < 1e-6 && Math.abs(cz - z) < 1e-6,
        ),
      ).toBe(true);
    }
  });

  it('draws a circle and the boundary round, just above the ground', () => {
    for (const [outline, x, z, radius] of [
      [circle, -3, 2, 1.5],
      [boundary, 0, 0, 10],
    ] as const) {
      for (const [cx, cy, cz] of listCorners(outline)) {
        expect(Math.hypot(cx - x, cz - z)).toBeCloseTo(radius, 5);
        expect(cy).toBeGreaterThan(0);
        expect(cy).toBeLessThan(0.05);
      }
    }
  });

  it('draws a boundary along its outline, and around its road', () => {
    const outlined: Boundary = {
      x: 1,
      z: -2,
      radius: 9,
      outline: [
        { x: 3, z: 6 },
        { x: 7, z: -1 },
        { x: 1, z: -9 },
        { x: -5, z: -2 },
        { x: -1, z: 6 },
      ],
      corridor: { halfWidth: 1, length: 15 },
    };
    const [edge] = createObstacleOutlines(new Terrain([], outlined)).children;
    const corners: [number, number][] = listCorners(edge).map(
      ([x, , z]: [number, number, number]): [number, number] => [x, z],
    );
    const expected: [number, number][] = [
      [3, 6],
      [7, -1],
      [1, -9],
      [-5, -2],
      [-1, 6],
      [0, 6],
      [0, 13],
      [2, 13],
      [2, 6],
    ];
    expect(corners).toHaveLength(expected.length);
    corners.forEach(([x, z]: [number, number], index: number) => {
      const [ex = Number.NaN, ez = Number.NaN] = expected[index] ?? [];
      expect(x).toBeCloseTo(ex, 9);
      expect(z).toBeCloseTo(ez, 9);
    });
  });

  it('draws a boundary with a road around the corners of the road', () => {
    const roaded: Boundary = {
      x: 1,
      z: -2,
      radius: 10,
      corridor: { halfWidth: 1.5, length: 20 },
    };
    const [edge] = createObstacleOutlines(new Terrain([], roaded)).children;
    const corners: GroundVector[] = listCorners(edge).map(
      ([cx, , cz]: [number, number, number]): GroundVector => ({
        x: cx - roaded.x,
        z: cz - roaded.z,
      }),
    );
    for (const offset of corners) {
      expect(Math.hypot(offset.x, offset.z)).toBeCloseTo(
        measureBoundaryReach(roaded, offset),
        4,
      );
    }
    const mouth: number = Math.sqrt(10 * 10 - 1.5 * 1.5);
    const expected: [number, number][] = [
      [1.5, 20],
      [-1.5, 20],
      [1.5, mouth],
      [-1.5, mouth],
    ];
    for (const [x, z] of expected) {
      expect(
        corners.some(
          (corner: GroundVector) =>
            Math.hypot(corner.x - x, corner.z - z) < 1e-4,
        ),
      ).toBe(true);
    }
  });

  it('draws only the edge of all the ground walked on, beside the road', () => {
    const annexed: Boundary = {
      x: 0,
      z: 0,
      radius: 8,
      outline: [
        { x: 5, z: 5 },
        { x: 5, z: -5 },
        { x: -5, z: -5 },
        { x: -5, z: 5 },
      ],
      corridor: { halfWidth: 1, length: 12 },
      annex: [
        { x: -3, z: 8 },
        { x: 3, z: 8 },
        { x: 3, z: 10 },
        { x: -3, z: 10 },
      ],
    };
    const terrain = new Terrain([], annexed);
    const [edge] = createObstacleOutlines(terrain).children;
    expect(edge).toBeInstanceOf(LineSegments);
    const position = (edge as LineSegments).geometry.getAttribute(
      'position',
    ) as BufferAttribute;
    const pieces: [GroundVector, GroundVector][] = Array.from(
      { length: position.count / 2 },
      (_, index: number): [GroundVector, GroundVector] => [
        { x: position.getX(2 * index), z: position.getZ(2 * index) },
        { x: position.getX(2 * index + 1), z: position.getZ(2 * index + 1) },
      ],
    );
    const isWalkable = (point: GroundVector): boolean =>
      terrain.isClear(point, -PLAYER_RADIUS);
    // Every piece has the ground walked on to one side of it only.
    for (const [start, end] of pieces) {
      const length: number = Math.hypot(end.x - start.x, end.z - start.z);
      const middle: GroundVector = {
        x: (start.x + end.x) / 2,
        z: (start.z + end.z) / 2,
      };
      const side: GroundVector = {
        x: (-(end.z - start.z) / length) * 0.01,
        z: ((end.x - start.x) / length) * 0.01,
      };
      expect(
        isWalkable({ x: middle.x + side.x, z: middle.z + side.z }) !==
          isWalkable({ x: middle.x - side.x, z: middle.z - side.z }),
        JSON.stringify(middle),
      ).toBe(true);
    }
    const isDrawn = (point: GroundVector): boolean =>
      pieces.some(
        ([start, end]: [GroundVector, GroundVector]) =>
          measureFromPiece(point, start, end) < 1e-6,
      );
    // Around the ground beside the road, and the road on beyond it.
    for (const point of [
      { x: 0, z: 12 },
      { x: 1, z: 11 },
      { x: 3, z: 9 },
      { x: 2, z: 10 },
      { x: 2, z: 8 },
      { x: -1, z: 6 },
      { x: 4, z: 5 },
    ]) {
      expect(isDrawn(point), JSON.stringify(point)).toBe(true);
    }
    // Not across where the road runs through that ground.
    for (const point of [
      { x: 1, z: 9 },
      { x: -1, z: 9 },
      { x: 0, z: 8 },
      { x: 0, z: 10 },
      { x: 0, z: 5 },
    ]) {
      expect(isDrawn(point), JSON.stringify(point)).toBe(false);
    }
  });
});

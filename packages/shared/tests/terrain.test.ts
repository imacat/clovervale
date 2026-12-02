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
 * @module shared/tests/terrain Tests for what stands in the way of the
 *   players.
 */

import { describe, expect, it } from 'vitest';

import {
  PLAYER_RADIUS,
  Terrain,
  createBand,
  placePoint,
} from '../src/index.ts';
import type { Boundary, GroundVector, Shape } from '../src/index.ts';
import {
  findCorridorMouth,
  findTurn,
  measureBoundaryReach,
  placeShape,
} from '../src/terrain.ts';

/** A boundary far enough out not to matter. */
const WIDE: Boundary = { x: 0, z: 0, radius: 1000 };

/**
 * A boundary along an outline round its middle, with a notch in its edge
 * toward +X, a straight side toward -X, and a road two meters wide that
 * leads out of it through the straight front of the outline toward +Z, to
 * 13 meters from its middle.
 */
const OUTLINED: Boundary = {
  x: 0,
  z: 1,
  radius: 7.3,
  outline: [
    { x: 2, z: 8 },
    { x: 3, z: 3 },
    { x: 6, z: 0 },
    { x: 4, z: -4 },
    { x: 0, z: -6 },
    { x: -5, z: -3 },
    { x: -5, z: 5 },
    { x: -2, z: 8 },
  ],
  corridor: { halfWidth: 1, length: 13 },
};

/** A wall two meters wide and half a meter deep, at the origin. */
const WALL: Shape = {
  shape: 'box',
  x: 0,
  z: 0,
  halfWidth: 1,
  halfDepth: 0.25,
  yaw: 0,
};

/** A post with a radius of one meter, at the origin. */
const POST: Shape = { shape: 'circle', x: 0, z: 0, radius: 1 };

/**
 * A band like a stream: a meter wide along the X axis from four meters
 * toward -X to the origin, then turning toward +Z, and widening evenly to
 * two meters wide over the next stretch.
 */
const BAND: Shape = createBand([
  { x: -4, z: 0, halfWidth: 0.5 },
  { x: 0, z: 0, halfWidth: 0.5 },
  { x: 4, z: 2, halfWidth: 1 },
]);

/**
 * Walks a player from a point in a direction for a number of steps of a
 * tenth of a meter.
 *
 * @param {Terrain} terrain - The ground.
 * @param {GroundVector} from - Where the player starts.
 * @param {GroundVector} direction - The direction, one meter long.
 * @param {number} steps - The number of steps.
 * @returns {GroundVector} Where the player ends up.
 */
function walk(
  terrain: Terrain,
  from: GroundVector,
  direction: GroundVector,
  steps: number,
): GroundVector {
  let position: GroundVector = from;
  for (let step = 0; step < steps; step++) {
    position = terrain.resolveMove(position, {
      x: position.x + direction.x * 0.1,
      z: position.z + direction.z * 0.1,
    });
  }
  return position;
}

/**
 * Measures how far a point is from the nearest point of the outline of
 * {@link OUTLINED}.
 *
 * @param {GroundVector} point - The point.
 * @returns {number} The distance, in meters.
 */
function measureFromOutline(point: GroundVector): number {
  const corners: readonly GroundVector[] = OUTLINED.outline ?? [];
  return Math.min(
    ...corners.map((start: GroundVector, index: number) => {
      const end: GroundVector = corners[(index + 1) % corners.length] ?? start;
      const dx: number = end.x - start.x;
      const dz: number = end.z - start.z;
      const along: number = Math.min(
        Math.max(
          ((point.x - start.x) * dx + (point.z - start.z) * dz) /
            (dx * dx + dz * dz),
          0,
        ),
        1,
      );
      return Math.hypot(
        point.x - start.x - along * dx,
        point.z - start.z - along * dz,
      );
    }),
  );
}

describe('findTurn', () => {
  it('is exact for every multiple of 90 degrees', () => {
    const turns: [number, number, number][] = [
      [0, 1, 0],
      [90, 0, 1],
      [180, -1, 0],
      [-90, 0, -1],
      [270, 0, -1],
      [450, 0, 1],
    ];
    for (const [yaw, cos, sin] of turns) {
      const turn = findTurn(yaw);
      expect(turn.cos + 0).toBe(cos);
      expect(turn.sin + 0).toBe(sin);
    }
  });

  it('agrees with the cosine and the sine of any other turn', () => {
    for (let yaw = -400; yaw <= 400; yaw += 7.3) {
      const radians: number = (yaw * Math.PI) / 180;
      const turn = findTurn(yaw);
      expect(turn.cos).toBeCloseTo(Math.cos(radians), 14);
      expect(turn.sin).toBeCloseTo(Math.sin(radians), 14);
    }
  });
});

describe('placePoint', () => {
  it('turns a point of a model the way the model turns', () => {
    const point: GroundVector = placePoint(
      { x: 10, z: 5, yaw: 90 },
      { x: 0, z: 2 },
    );
    expect(point).toEqual({ x: 12, z: 5 });
  });
});

describe('placeShape', () => {
  it('turns a box of a model along with the model', () => {
    const box: Shape = placeShape({ x: 3, z: 4, yaw: 90 }, WALL);
    expect(box).toMatchObject({ shape: 'box', x: 3, z: 4, yaw: 90 });
  });
});

describe('measureBoundaryReach', () => {
  it('finds the radius of a round boundary in any direction', () => {
    const round: Boundary = { x: 3, z: 4, radius: 7 };
    expect(measureBoundaryReach(round, { x: 1, z: 2 })).toBe(7);
  });

  it('reaches out to the outline of a boundary that has one', () => {
    const reaches: [GroundVector, number][] = [
      [{ x: 6, z: -1 }, Math.sqrt(37)],
      [{ x: 0, z: -1 }, 7],
      [{ x: -2, z: 0 }, 5],
      [{ x: 3, z: 2 }, Math.sqrt(13)],
      [{ x: 1.5, z: 6 }, Math.hypot(1.75, 7)],
    ];
    for (const [direction, reach] of reaches) {
      expect(
        measureBoundaryReach(OUTLINED, direction),
        JSON.stringify(direction),
      ).toBeCloseTo(reach, 12);
    }
    expect(measureBoundaryReach(OUTLINED, { x: 0, z: 1 })).toBeCloseTo(
      13,
      12,
    );
  });

  it('reaches out to the side or the end of a road beyond the outline', () => {
    expect(measureBoundaryReach(OUTLINED, { x: 0, z: 2 })).toBe(13);
    expect(measureBoundaryReach(OUTLINED, { x: 0.05, z: 1 })).toBeCloseTo(
      13 * Math.hypot(0.05, 1),
      12,
    );
    expect(measureBoundaryReach(OUTLINED, { x: -1, z: 12 })).toBeCloseTo(
      Math.hypot(1, 12),
      12,
    );
    expect(measureBoundaryReach(OUTLINED, { x: 1, z: 4 })).toBeCloseTo(
      Math.hypot(1.75, 7),
      12,
    );
  });
});

describe('findCorridorMouth', () => {
  it('finds where the front of an outline meets each side of the road', () => {
    for (const side of [-1, 1]) {
      const mouth: GroundVector = findCorridorMouth(OUTLINED, side);
      expect(mouth.x).toBe(side);
      expect(mouth.z).toBeCloseTo(7, 12);
    }
  });

  it('fails for a boundary without a road', () => {
    expect(() => findCorridorMouth({ x: 0, z: 0, radius: 5 }, 1)).toThrow();
  });

  it('fails for a boundary with a road but no outline', () => {
    const roaded: Boundary = {
      x: 0,
      z: 0,
      radius: 5,
      corridor: { halfWidth: 1, length: 12 },
    };
    expect(() => findCorridorMouth(roaded, 1)).toThrow();
  });
});

describe('Terrain.resolveMove', () => {
  it('lets a player walk where nothing is in the way', () => {
    const terrain = new Terrain([WALL], WIDE);
    const to: GroundVector = { x: 5, z: 5.1 };
    expect(terrain.resolveMove({ x: 5, z: 5 }, to)).toEqual(to);
  });

  it('stops a player that walks straight into a wall', () => {
    const terrain = new Terrain([WALL], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: 0, z: 3 },
      { x: 0, z: -1 },
      40,
    );
    expect(end.x).toBe(0);
    expect(end.z).toBeCloseTo(0.25 + PLAYER_RADIUS, 12);
  });

  it('slides a player along a wall it walks into at an angle', () => {
    const terrain = new Terrain([WALL], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: 0, z: 1 },
      { x: 0.6, z: -0.8 },
      10,
    );
    expect(end.z).toBeCloseTo(0.25 + PLAYER_RADIUS, 12);
    expect(end.x).toBeCloseTo(0.6, 12);
  });

  it('slides a player along a turned wall', () => {
    const turned: Shape = { ...WALL, yaw: 90 };
    const terrain = new Terrain([turned], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: 1, z: 0 },
      { x: -0.8, z: 0.6 },
      10,
    );
    expect(end.x).toBeCloseTo(0.25 + PLAYER_RADIUS, 12);
    expect(end.z).toBeCloseTo(0.6, 12);
  });

  it('slides a player around a post it walks into off its middle', () => {
    const terrain = new Terrain([POST], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: 0.5, z: 3 },
      { x: 0, z: -1 },
      60,
    );
    expect(end.z).toBeLessThan(-1);
    for (let step = 0; step <= 60; step++) {
      const at: GroundVector = walk(
        terrain,
        { x: 0.5, z: 3 },
        { x: 0, z: -1 },
        step,
      );
      expect(Math.hypot(at.x, at.z)).toBeGreaterThan(
        1 + PLAYER_RADIUS - 1e-9,
      );
    }
  });

  it('keeps a player within the boundary', () => {
    const terrain = new Terrain([], { x: 0, z: 0, radius: 5 });
    const end: GroundVector = walk(terrain, { x: 0, z: 0 }, { x: 1, z: 0 }, 80);
    expect(end.x).toBeCloseTo(5 - PLAYER_RADIUS, 12);
    expect(end.z).toBe(0);
  });

  it('stops a player at the outline of a boundary that has one', () => {
    const terrain = new Terrain([], OUTLINED);
    for (const direction of [
      { x: 1, z: 0 },
      { x: 0.8, z: 0.6 },
      { x: 0.6, z: -0.8 },
      { x: 0, z: -1 },
      { x: -0.6, z: -0.8 },
      { x: -1, z: 0 },
      { x: -0.6, z: 0.8 },
    ]) {
      const end: GroundVector = walk(terrain, OUTLINED, direction, 200);
      expect(terrain.isClear(end), JSON.stringify(direction)).toBe(true);
      expect(
        measureFromOutline(end),
        JSON.stringify(direction),
      ).toBeGreaterThanOrEqual(PLAYER_RADIUS - 1e-9);
      expect(measureFromOutline(end), JSON.stringify(direction)).toBeLessThan(
        1,
      );
    }
  });

  it('slides a player along the outline it walks into at an angle', () => {
    const terrain = new Terrain([], OUTLINED);
    const end: GroundVector = walk(
      terrain,
      { x: -3, z: 0 },
      { x: -0.6, z: 0.8 },
      30,
    );
    expect(end.x).toBeCloseTo(-5 + PLAYER_RADIUS, 9);
    expect(end.z).toBeCloseTo(2.4, 9);
  });

  it('slides a player along a side of a road out of the boundary', () => {
    const terrain = new Terrain([], OUTLINED);
    const end: GroundVector = walk(
      terrain,
      { x: 0, z: 9 },
      { x: 0.6, z: 0.8 },
      40,
    );
    expect(end.x).toBeCloseTo(1 - PLAYER_RADIUS, 12);
    expect(end.z).toBeCloseTo(9 + 3.2, 12);
  });

  it('stops a player at the end of a road out of the boundary', () => {
    const terrain = new Terrain([], OUTLINED);
    const end: GroundVector = walk(
      terrain,
      { x: 0.5, z: 9 },
      { x: 0, z: 1 },
      100,
    );
    expect(end.x).toBe(0.5);
    expect(end.z).toBeCloseTo(1 + 13 - PLAYER_RADIUS, 12);
  });

  it('lets no player off a road out of the boundary', () => {
    const terrain = new Terrain([], OUTLINED);
    for (const direction of [
      { x: 1, z: 0 },
      { x: -0.8, z: 0.6 },
      { x: 0.8, z: -0.6 },
    ]) {
      const end: GroundVector = walk(terrain, { x: 0, z: 12 }, direction, 50);
      expect(terrain.isClear(end)).toBe(true);
      expect(Math.abs(end.x)).toBeLessThanOrEqual(1 - PLAYER_RADIUS + 1e-9);
    }
  });

  it('lets no player through a gap narrower than itself', () => {
    const narrow = new Terrain(
      [
        { ...WALL, x: -0.5, yaw: 90 },
        { ...WALL, x: 0.5, yaw: 90 },
      ],
      WIDE,
    );
    const end: GroundVector = walk(
      narrow,
      { x: 0.01, z: 3 },
      { x: 0, z: -1 },
      60,
    );
    expect(end.z).toBeGreaterThan(1);
    expect(narrow.isClear(end)).toBe(true);
  });
});

describe('Terrain.isClear', () => {
  it('tells whether a player has room at a point', () => {
    const terrain = new Terrain([POST], { x: 0, z: 0, radius: 10 });
    expect(terrain.isClear({ x: 0, z: 1.2 })).toBe(false);
    expect(terrain.isClear({ x: 0, z: 1 + PLAYER_RADIUS })).toBe(true);
    expect(terrain.isClear({ x: 0, z: 1.4 }, 0.2)).toBe(false);
    expect(terrain.isClear({ x: 0, z: 1.6 }, 0.2)).toBe(true);
    expect(terrain.isClear({ x: 9.9, z: 0 })).toBe(false);
  });
});

describe('Terrain.isPathClear', () => {
  it('tells whether a player can walk straight to another point', () => {
    const terrain = new Terrain([WALL], WIDE);
    expect(terrain.isPathClear({ x: 0, z: 2 }, { x: 0, z: -2 })).toBe(false);
    expect(terrain.isPathClear({ x: 1.5, z: 2 }, { x: 1.5, z: -2 })).toBe(
      true,
    );
    expect(terrain.isPathClear({ x: -3, z: 1 }, { x: 3, z: 1 })).toBe(true);
    expect(terrain.isPathClear({ x: -3, z: 1 }, { x: 3, z: 1 }, 0.5)).toBe(
      false,
    );
  });

  it('sees a walk between two points within an outline leave it', () => {
    const terrain = new Terrain([], OUTLINED);
    const ends: [GroundVector, GroundVector, boolean][] = [
      [{ x: -3, z: 0 }, { x: 1.5, z: 6.5 }, true],
      [{ x: 1.5, z: 6.5 }, { x: 4.5, z: 0.5 }, false],
    ];
    for (const [from, to, isClear] of ends) {
      expect(terrain.isClear(from)).toBe(true);
      expect(terrain.isClear(to)).toBe(true);
      expect(terrain.isPathClear(from, to)).toBe(isClear);
    }
  });

  it('sees a walk from an outline onto its road leave the boundary', () => {
    const terrain = new Terrain([], OUTLINED);
    const ends: [GroundVector, GroundVector, boolean][] = [
      [{ x: 0, z: 5 }, { x: 0.5, z: 13 }, true],
      [{ x: 1.8, z: 7 }, { x: 0.5, z: 12 }, false],
    ];
    for (const [from, to, isClear] of ends) {
      expect(terrain.isClear(from)).toBe(true);
      expect(terrain.isClear(to)).toBe(true);
      expect(terrain.isPathClear(from, to)).toBe(isClear);
    }
  });

  it('sees a corner a walk cuts', () => {
    const terrain = new Terrain([WALL], WIDE);
    expect(
      terrain.isPathClear({ x: 0.5, z: 1 }, { x: 2.5, z: -1 }),
    ).toBe(false);
  });
});

describe('a band', () => {
  it('stops a player that walks straight into it', () => {
    const terrain = new Terrain([BAND], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: -2, z: 3 },
      { x: 0, z: -1 },
      40,
    );
    expect(end.x).toBe(-2);
    expect(end.z).toBeCloseTo(0.5 + PLAYER_RADIUS, 12);
  });

  it('slides a player along it when walked into at an angle', () => {
    const terrain = new Terrain([BAND], WIDE);
    const end: GroundVector = walk(
      terrain,
      { x: -3, z: 1 },
      { x: 0.6, z: -0.8 },
      10,
    );
    expect(end.z).toBeCloseTo(0.5 + PLAYER_RADIUS, 12);
    expect(end.x).toBeCloseTo(-2.4, 12);
  });

  it('widens evenly from one point to the next', () => {
    const terrain = new Terrain([BAND], WIDE);
    const length: number = Math.hypot(4, 2);
    const left: GroundVector = { x: -2 / length, z: 4 / length };
    const middle: GroundVector = { x: 2, z: 1 };
    const halfWidth = 0.75;
    for (const [room, isClear] of [
      [0.01, true],
      [-0.01, false],
    ] as const) {
      const reach: number = halfWidth + PLAYER_RADIUS + room;
      for (const side of [-1, 1]) {
        expect(
          terrain.isClear({
            x: middle.x + left.x * reach * side,
            z: middle.z + left.z * reach * side,
          }),
          `${String(side)} ${String(room)}`,
        ).toBe(isClear);
      }
    }
  });

  it('is round at either end', () => {
    const terrain = new Terrain([BAND], WIDE);
    for (const [room, isClear] of [
      [0.01, true],
      [-0.01, false],
    ] as const) {
      const start: number = 0.5 + PLAYER_RADIUS + room;
      const end: number = 1 + PLAYER_RADIUS + room;
      const turn: number = Math.SQRT1_2;
      expect(terrain.isClear({ x: -4 - start, z: 0 })).toBe(isClear);
      expect(
        terrain.isClear({ x: -4 - start * turn, z: start * turn }),
      ).toBe(isClear);
      const length: number = Math.hypot(4, 2);
      const way: GroundVector = { x: 4 / length, z: 2 / length };
      expect(
        terrain.isClear({ x: 4 + way.x * end, z: 2 + way.z * end }),
      ).toBe(isClear);
    }
  });

  it('pushes a player standing in it out to its nearer side', () => {
    const terrain = new Terrain([BAND], WIDE);
    expect(terrain.resolveMove({ x: -2, z: 2 }, { x: -2, z: 0.2 })).toEqual({
      x: -2,
      z: 0.5 + PLAYER_RADIUS,
    });
    expect(terrain.resolveMove({ x: -2, z: -2 }, { x: -2, z: -0.2 })).toEqual(
      { x: -2, z: -0.5 - PLAYER_RADIUS },
    );
  });

  it('sees a walk across it, and none beside it', () => {
    const terrain = new Terrain([BAND], WIDE);
    expect(terrain.isPathClear({ x: -2, z: 2 }, { x: -2, z: -2 })).toBe(false);
    expect(terrain.isPathClear({ x: -4, z: 1 }, { x: -1, z: 1 })).toBe(true);
    expect(terrain.isPathClear({ x: -6, z: 2 }, { x: -6, z: -2 })).toBe(true);
  });

  it('sees a walk beside it clear where it widens, and only there', () => {
    const terrain = new Terrain([BAND], WIDE);
    const length: number = Math.hypot(4, 2);
    const left: GroundVector = { x: -2 / length, z: 4 / length };
    // A quarter of the way along the widening stretch, half a meter wide.
    const middle: GroundVector = { x: 1, z: 0.5 };
    const halfWidth = 0.625;
    for (const [room, isClear] of [
      [0.01, true],
      [-0.01, false],
    ] as const) {
      const reach: number = halfWidth + PLAYER_RADIUS + room;
      const near: GroundVector = {
        x: middle.x + left.x * reach,
        z: middle.z + left.z * reach,
      };
      // A short step straight away from the band.
      const far: GroundVector = {
        x: near.x + left.x * 0.1,
        z: near.z + left.z * 0.1,
      };
      expect(terrain.isPathClear(near, far), String(room)).toBe(isClear);
      expect(terrain.isPathClear(far, near), String(room)).toBe(isClear);
    }
  });
});

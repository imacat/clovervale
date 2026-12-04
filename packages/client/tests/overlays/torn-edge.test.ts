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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/4
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/overlays/torn-edge Tests for the torn edge of a sheet
 *   of parchment: how deep it is torn, and the corners it leaves whole;
 *   and of a scroll, torn only along its sides.
 */

import { describe, expect, it } from 'vitest';

import {
  MAX_FOLD_SIZE,
  MAX_TEAR_DEPTH,
  SIDE_TEAR_SPACING,
  tearEdge,
  tearSides,
} from '../../src/overlays/torn-edge.ts';
import type {
  Corner,
  Length,
  TornEdge,
  TornPoint,
} from '../../src/overlays/torn-edge.ts';

/** The sizes of the sheets torn, from a short strip to a tall sheet. */
const SIZES: readonly (readonly [number, number])[] = [
  [420, 80],
  [420, 100],
  [420, 140],
  [336, 200],
  [720, 640],
];

/** The sizes of the sheets with buttons at their corners. */
const BUTTONED_SIZES: readonly (readonly [number, number])[] = [
  [336, 200],
  [720, 640],
];

/** The tears tried for each set of corners kept. */
const TRIES = 200;

/**
 * Makes a source of random numbers that gives the same numbers each run.
 *
 * @param {number} seed - The seed.
 * @returns {() => number} The source, of numbers from 0 to 1.
 */
function seedRandom(seed: number): () => number {
  let state: number = seed;
  return (): number => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * Finds a point of a torn edge on a sheet of a size.
 *
 * @param {TornPoint} point - The point.
 * @param {number} width - The width of the sheet.
 * @param {number} height - The height of the sheet.
 * @returns {[number, number]} How far the point is from the left and from
 *   the top of the sheet.
 */
function placePoint(
  point: TornPoint,
  width: number,
  height: number,
): [number, number] {
  const measure = (length: Length, side: number): number =>
    (length.percent / 100) * side + length.pixels;
  return [measure(point.x, width), measure(point.y, height)];
}

/**
 * Tears sheets of every size many times, and finds where each point of
 * each tear lies.
 *
 * @param {readonly Corner[]} keptCorners - The corners left whole.
 * @param {readonly (readonly [number, number])[]} sizes - The widths and
 *   heights of the sheets.
 * @returns {{ edge: TornEdge, width: number, height: number,
 *   places: [number, number][] }[]} Each tear, the size of its sheet, and
 *   where its points lie.
 */
function tearMany(
  keptCorners: readonly Corner[],
  sizes: readonly (readonly [number, number])[] = SIZES,
): {
  edge: TornEdge;
  width: number;
  height: number;
  places: [number, number][];
}[] {
  const random: () => number = seedRandom(7);
  const tears: {
    edge: TornEdge;
    width: number;
    height: number;
    places: [number, number][];
  }[] = [];
  for (let index = 0; index < TRIES; index++) {
    for (const [width, height] of sizes) {
      const edge: TornEdge = tearEdge(random, keptCorners, width, height);
      const places: [number, number][] = edge.points.map(
        (point: TornPoint) => placePoint(point, width, height),
      );
      tears.push({ edge, width, height, places });
    }
  }
  return tears;
}

/** A point on a sheet: how far from its left, and from its top. */
type Place = readonly [number, number];

/** A straight cut between two points on a sheet. */
type Segment = readonly [Place, Place];

/**
 * Finds which way a point turns from a line.
 *
 * @param {Segment} line - Two points on the line.
 * @param {Place} point - The point.
 * @returns {number} 1 if the point is to one side of the line, -1 if to the
 *   other, and 0 if on it.
 */
function findTurn(line: Segment, point: Place): number {
  const [from, to]: Segment = line;
  return Math.sign(
    (to[0] - from[0]) * (point[1] - from[1]) -
      (to[1] - from[1]) * (point[0] - from[0]),
  );
}

/**
 * Checks whether a point on the line through a segment lies on the segment.
 *
 * @param {Segment} segment - The segment.
 * @param {Place} point - The point.
 * @returns {boolean} Whether the point lies on the segment.
 */
function isWithin(segment: Segment, point: Place): boolean {
  const [from, to]: Segment = segment;
  return (
    point[0] >= Math.min(from[0], to[0]) &&
    point[0] <= Math.max(from[0], to[0]) &&
    point[1] >= Math.min(from[1], to[1]) &&
    point[1] <= Math.max(from[1], to[1])
  );
}

/**
 * Checks whether two segments cross or touch.
 *
 * @param {Segment} first - The first segment.
 * @param {Segment} second - The second segment.
 * @returns {boolean} Whether they cross or touch.
 */
function doSegmentsMeet(first: Segment, second: Segment): boolean {
  const [a, b]: Segment = first;
  const [c, d]: Segment = second;
  const aTurn: number = findTurn(second, a);
  const bTurn: number = findTurn(second, b);
  const cTurn: number = findTurn(first, c);
  const dTurn: number = findTurn(first, d);
  if (aTurn * bTurn < 0 && cTurn * dTurn < 0) {
    return true;
  }
  return (
    (aTurn === 0 && isWithin(second, a)) ||
    (bTurn === 0 && isWithin(second, b)) ||
    (cTurn === 0 && isWithin(first, c)) ||
    (dTurn === 0 && isWithin(first, d))
  );
}

/**
 * Checks whether an outline crosses or touches itself.
 *
 * @param {readonly Place[]} places - The corners of the outline, in order.
 * @returns {boolean} Whether any two of its sides that do not follow each
 *   other cross or touch.
 */
function doesCrossItself(places: readonly Place[]): boolean {
  const sides: Segment[] = [];
  let previous: Place | undefined = places.at(-1);
  for (const place of places) {
    if (previous !== undefined) {
      sides.push([previous, place]);
    }
    previous = place;
  }
  for (const [first, side] of sides.entries()) {
    for (const [second, other] of sides.entries()) {
      const isApart: boolean =
        second > first + 1 && !(first === 0 && second === sides.length - 1);
      if (isApart && doSegmentsMeet(side, other)) {
        return true;
      }
    }
  }
  return false;
}

describe('tearEdge', () => {
  it('never crosses itself, on a short sheet or a tall one', () => {
    for (const { edge, width, height, places } of tearMany([])) {
      expect(doesCrossItself(places)).toBe(false);
      // A sheet can grow after it opens, as its words change.
      const grown: [number, number][] = edge.points.map((point: TornPoint) =>
        placePoint(point, width * 1.5, height * 2),
      );
      expect(doesCrossItself(grown)).toBe(false);
    }
  });

  it('tears no deeper than its deepest tear, or a corner turned up', () => {
    for (const { width, height, places } of tearMany([])) {
      for (const [x, y] of places) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(height);
        const fromEdge: number = Math.min(x, width - x, y, height - y);
        expect(fromEdge).toBeLessThanOrEqual(MAX_TEAR_DEPTH);
      }
    }
  });

  it('leaves a corner that holds a button whole and clear of tears', () => {
    const kept: Corner[] = ['top-left', 'top-right'];
    // The buttons reach 52 pixels into the sheet from its corners.
    const reach: number = 52 + MAX_TEAR_DEPTH;
    for (const { edge, width, places } of tearMany(kept, BUTTONED_SIZES)) {
      expect(edge.folds['top-left']).toBeUndefined();
      expect(edge.folds['top-right']).toBeUndefined();
      for (const [x, y] of places) {
        const isNearCorner: boolean =
          y < reach && (x < reach || x > width - reach);
        if (isNearCorner) {
          expect(y).toBe(0);
          expect([0, width]).toContain(x);
        }
      }
    }
  });

  it('turns up one or two corners, no larger than the largest fold', () => {
    for (const { edge } of tearMany([])) {
      const sizes: number[] = Object.values(edge.folds);
      expect(sizes.length).toBeGreaterThanOrEqual(1);
      expect(sizes.length).toBeLessThanOrEqual(2);
      for (const size of sizes) {
        expect(size).toBeLessThanOrEqual(MAX_FOLD_SIZE);
      }
    }
  });
});

describe('tearSides', () => {
  it('tears only the sides, never crossing itself, with no fold', () => {
    const random: () => number = seedRandom(7);
    for (let index = 0; index < TRIES; index++) {
      for (const [width, height] of SIZES) {
        const edge: TornEdge = tearSides(random, height);
        expect(edge.folds).toEqual({});
        const places: [number, number][] = edge.points.map(
          (point: TornPoint) => placePoint(point, width, height),
        );
        expect(doesCrossItself(places)).toBe(false);
        for (const [x, y] of places) {
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(height);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(width);
          if (y === 0 || y === height) {
            // The top and the bottom stay straight to the whole corners.
            expect([0, width]).toContain(x);
          } else {
            expect(Math.min(x, width - x)).toBeLessThanOrEqual(
              MAX_TEAR_DEPTH,
            );
          }
        }
        expect(places).toContainEqual([0, 0]);
        expect(places).toContainEqual([width, 0]);
        expect(places).toContainEqual([width, height]);
        expect(places).toContainEqual([0, height]);
      }
    }
  });

  it('keeps the tears along each side apart', () => {
    const random: () => number = seedRandom(7);
    const width = 420;
    for (let index = 0; index < TRIES; index++) {
      for (const [, height] of SIZES) {
        const places: [number, number][] = tearSides(
          random,
          height,
        ).points.map((point: TornPoint) => placePoint(point, width, height));
        for (const spans of findTearSpans(places, width, height)) {
          for (const [at, span] of spans.entries()) {
            const next: readonly [number, number] | undefined =
              spans[at + 1];
            if (next !== undefined) {
              const gap: number = Math.min(
                Math.abs(next[0] - span[1]),
                Math.abs(next[1] - span[0]),
              );
              expect(gap).toBeGreaterThanOrEqual(SIDE_TEAR_SPACING - 1e-6);
            }
          }
        }
      }
    }
  });
});

/**
 * Finds where the notches and rips along each side of a torn scroll start
 * and end, leaving out the shallow dips between them.
 *
 * @param {readonly Place[]} places - The corners of the outline, clockwise.
 * @param {number} width - The width of the scroll.
 * @param {number} height - The height of the scroll.
 * @returns {[number, number][][]} For each side, how far from the top each
 *   of its tears starts and ends, in order along the side.
 */
function findTearSpans(
  places: readonly Place[],
  width: number,
  height: number,
): [number, number][][] {
  const sides: [number, number][][] = [];
  let spans: [number, number][] = [];
  let edgeAt: number | null = null;
  let deepest = 0;
  for (const [x, y] of places) {
    const depth: number = Math.min(x, width - x);
    if (depth > 0) {
      deepest = Math.max(deepest, depth);
      continue;
    }
    // A notch or a rip reaches deeper than a dip.
    if (edgeAt !== null && deepest > 3) {
      spans.push([edgeAt, y]);
    }
    deepest = 0;
    edgeAt = y;
    if (y === 0 || y === height) {
      if (spans.length > 0) {
        sides.push(spans);
      }
      spans = [];
    }
  }
  return sides;
}

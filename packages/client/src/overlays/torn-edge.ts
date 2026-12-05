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
 * @module client/overlays/torn-edge The torn edge of a sheet of parchment,
 *   torn anew each time the sheet opens: small notches and wider jagged
 *   rips along its edges, in straight cuts, and its corners torn off or
 *   turned up, the same size in pixels whatever the size of the sheet, and
 *   fewer of them along an edge too short for them all; or, for a scroll,
 *   only along its left and right edges, as many as each has room for, at
 *   random places well apart.
 */

/** A corner of a sheet. */
export type Corner = 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';

/** An edge of a sheet. */
export type Edge = 'top' | 'right' | 'bottom' | 'left';

/** Every corner of a sheet. */
const CORNERS: readonly Corner[] = [
  'top-left',
  'top-right',
  'bottom-right',
  'bottom-left',
];

/** Every edge of a sheet, clockwise from the top. */
const EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

/** The deepest a notch or a rip reaches into a sheet, in pixels. */
export const MAX_TEAR_DEPTH = 11;

/** The largest a turned-up corner is, in pixels. */
export const MAX_FOLD_SIZE = 17;

/** A length across a sheet: a share of its side, and some pixels more. */
export interface Length {
  /** The share of the side, in percent. */
  readonly percent: number;
  /** The pixels added to it. */
  readonly pixels: number;
}

/** A corner of the outline of a torn sheet. */
export interface TornPoint {
  /** How far it is from the left of the sheet. */
  readonly x: Length;
  /** How far it is from the top of the sheet. */
  readonly y: Length;
}

/** The outline of a torn sheet, and its corners turned up. */
export interface TornEdge {
  /** The corners of the outline, clockwise from the top left. */
  readonly points: readonly TornPoint[];
  /** The size of each corner turned up, in pixels. */
  readonly folds: Readonly<Partial<Record<Corner, number>>>;
}

/** The notches and rips along each edge torn, where the edge has room. */
const TEARS_PER_EDGE = 3;

/** The least room left between two tears, or a tear and a corner, in px. */
const TEAR_SPACING = 1;

/** The widest a notch or a rip runs along its edge, in pixels. */
const MAX_TEAR_WIDTH = 28;

/**
 * The least room left between two tears along a side of a scroll, in
 * pixels.
 */
export const SIDE_TEAR_SPACING = 60;

/** The corner each edge starts from, clockwise. */
const START_CORNERS: Readonly<Record<Edge, Corner>> = {
  top: 'top-left',
  right: 'top-right',
  bottom: 'bottom-right',
  left: 'bottom-left',
};

/** The corner each edge ends at, clockwise. */
const END_CORNERS: Readonly<Record<Edge, Corner>> = {
  top: 'top-right',
  right: 'bottom-right',
  bottom: 'bottom-left',
  left: 'top-left',
};

/**
 * A corner torn off or turned up: how far it reaches along the top or the
 * bottom of the sheet, and down or up its side, in pixels, both 0 for a
 * corner left whole.
 */
interface CornerCut {
  /** How far it reaches along the top or the bottom. */
  readonly across: number;
  /** How far it reaches down or up the side. */
  readonly down: number;
}

/** A point of a tear: how far along its edge, and how deep. */
interface TearPoint {
  /** How far along the edge from where the tear starts, in pixels. */
  readonly along: number;
  /** How deep into the sheet, in pixels. */
  readonly depth: number;
}

/** The room along an edge of a sheet for its tears. */
interface TearRoom {
  /** How long the edge is, in pixels. */
  readonly length: number;
  /** How far the cut of the corner it starts from reaches along it. */
  readonly startReach: number;
  /** How far the cut of the corner it ends at reaches along it. */
  readonly endReach: number;
}

/**
 * Tears the edge of a sheet anew.  Its outline never crosses itself on a
 * sheet of the size given, nor on one wider or taller, as its notches and
 * rips are left out where an edge has no room for them.
 *
 * @param {() => number} random - A source of random numbers from 0 to 1.
 * @param {readonly Corner[]} keptCorners - The corners left whole, such as
 *   those that hold a button, with no notch or rip near them.
 * @param {number} width - The width of the sheet, in pixels.
 * @param {number} height - The height of the sheet, in pixels.
 * @returns {TornEdge} The torn edge.
 */
export function tearEdge(
  random: () => number,
  keptCorners: readonly Corner[],
  width: number,
  height: number,
): TornEdge {
  const between = (low: number, high: number): number =>
    low + (high - low) * random();
  const freeCorners: Corner[] = CORNERS.filter(
    (corner: Corner) => !keptCorners.includes(corner),
  );
  const folds: Partial<Record<Corner, number>> = {};
  const foldCount: number = Math.min(
    freeCorners.length,
    1 + Math.floor(random() * 2),
  );
  const unfolded: Corner[] = [...freeCorners];
  for (let count = 0; count < foldCount; count++) {
    const index: number = Math.floor(random() * unfolded.length);
    const corner: Corner | undefined = unfolded.splice(index, 1)[0];
    if (corner !== undefined) {
      folds[corner] = Math.round(between(13, MAX_FOLD_SIZE));
    }
  }
  const cut = (corner: Corner): CornerCut =>
    cutCorner(corner, folds, keptCorners, between);
  const cuts: Readonly<Record<Corner, CornerCut>> = {
    'top-left': cut('top-left'),
    'top-right': cut('top-right'),
    'bottom-right': cut('bottom-right'),
    'bottom-left': cut('bottom-left'),
  };
  const points: TornPoint[] = [];
  for (const edge of EDGES) {
    const isSide: boolean = edge === 'left' || edge === 'right';
    const reach = (corner: Corner): number =>
      isSide ? cuts[corner].down : cuts[corner].across;
    const room: TearRoom = {
      length: isSide ? height : width,
      startReach: reach(START_CORNERS[edge]),
      endReach: reach(END_CORNERS[edge]),
    };
    points.push(
      ...placeCorner(START_CORNERS[edge], cuts[START_CORNERS[edge]]),
      ...tearAlong(edge, room, keptCorners, between, random),
    );
  }
  return { points, folds };
}

/**
 * Tears only the left and right edges of a sheet anew, such as those of a
 * scroll, whose top and bottom meet its rollers: its top and bottom are
 * left straight and its corners whole, with none turned up.  Each side has
 * its own number of tears at random places, as many as its length has room
 * for, and at least `SIDE_TEAR_SPACING` pixels apart.  Its outline never
 * crosses itself on a sheet of the size given, nor on one wider or taller.
 *
 * @param {() => number} random - A source of random numbers from 0 to 1.
 * @param {number} height - The height of the sheet, in pixels.
 * @returns {TornEdge} The torn edge.
 */
export function tearSides(random: () => number, height: number): TornEdge {
  const between = (low: number, high: number): number =>
    low + (high - low) * random();
  const whole: CornerCut = { across: 0, down: 0 };
  const points: TornPoint[] = [];
  for (const edge of EDGES) {
    points.push(...placeCorner(START_CORNERS[edge], whole));
    if (edge === 'left' || edge === 'right') {
      points.push(...scatterTears(edge, height, between, random));
    }
  }
  return { points, folds: {} };
}

/**
 * Tears a random number of notches and rips at random places along a side
 * of a scroll, as many as its length has room for, at least
 * `SIDE_TEAR_SPACING` pixels apart.  A shallow dip lies somewhere between
 * each two.  The tears are kept clear of the corners and of the top and
 * bottom.
 *
 * @param {Edge} edge - The side.
 * @param {number} length - How long the side is, in pixels.
 * @param {(low: number, high: number) => number} between - Picks a random
 *   number between two.
 * @param {() => number} random - A source of random numbers from 0 to 1.
 * @returns {TornPoint[]} The corners of the outline along it, clockwise.
 */
function scatterTears(
  edge: Edge,
  length: number,
  between: (low: number, high: number) => number,
  random: () => number,
): TornPoint[] {
  const first: number = MAX_TEAR_DEPTH + TEAR_SPACING;
  const room: number = length - 2 * first;
  const most: number = Math.max(
    Math.floor(
      (room + SIDE_TEAR_SPACING) / (MAX_TEAR_WIDTH + SIDE_TEAR_SPACING),
    ),
    0,
  );
  const count: number = Math.min(1 + Math.floor(random() * most), most);
  const tears: TearPoint[][] = [];
  for (let index = 0; index < count; index++) {
    tears.push(
      random() < 0.35 ? drawRip(between) : drawNotch(between, random),
    );
  }
  const widths: number[] = tears.map(
    (tear: TearPoint[]) => tear.at(-1)?.along ?? 0,
  );
  const used: number =
    widths.reduce((sum: number, width: number) => sum + width, 0) +
    SIDE_TEAR_SPACING * Math.max(count - 1, 0);
  const shifts: number[] = tears
    .map(() => between(0, room - used))
    .sort((a: number, b: number) => a - b);
  const points: TornPoint[] = [];
  let from: number = first;
  let previousEnd: number | null = null;
  for (const [index, tear] of tears.entries()) {
    const start: number = from + (shifts[index] ?? 0);
    if (previousEnd !== null) {
      const dip: TearPoint = { along: 0, depth: Math.round(between(2, 3)) };
      const at: number = between(
        previousEnd + SIDE_TEAR_SPACING * 0.3,
        start - SIDE_TEAR_SPACING * 0.3,
      );
      points.push(placeTearPoint(edge, (at / length) * 100, dip));
    }
    points.push(
      ...tear.map((point: TearPoint) =>
        placeTearPoint(edge, (start / length) * 100, point),
      ),
    );
    const width: number = widths[index] ?? 0;
    previousEnd = start + width;
    from += width + SIDE_TEAR_SPACING;
  }
  return points;
}

/**
 * Cuts a corner of a sheet: leaves it whole, turns it up, or tears it off.
 *
 * @param {Corner} corner - The corner.
 * @param {Readonly<Partial<Record<Corner, number>>>} folds - The corners
 *   turned up, and their sizes.
 * @param {readonly Corner[]} keptCorners - The corners left whole.
 * @param {(low: number, high: number) => number} between - Picks a random
 *   number between two.
 * @returns {CornerCut} How far the cut reaches.
 */
function cutCorner(
  corner: Corner,
  folds: Readonly<Partial<Record<Corner, number>>>,
  keptCorners: readonly Corner[],
  between: (low: number, high: number) => number,
): CornerCut {
  if (keptCorners.includes(corner)) {
    return { across: 0, down: 0 };
  }
  const fold: number | undefined = folds[corner];
  return {
    across: fold ?? Math.round(between(4, 12)),
    down: fold ?? Math.round(between(3, 11)),
  };
}

/**
 * Places a corner of a sheet, cut or left whole, on the outline.
 *
 * @param {Corner} corner - The corner.
 * @param {CornerCut} cornerCut - How far its cut reaches.
 * @returns {TornPoint[]} The corners of the outline there, clockwise.
 */
function placeCorner(corner: Corner, cornerCut: CornerCut): TornPoint[] {
  const isRight: boolean = corner === 'top-right' || corner === 'bottom-right';
  const isBottom: boolean =
    corner === 'bottom-right' || corner === 'bottom-left';
  const fromLeft = (pixels: number): Length =>
    isRight ? { percent: 100, pixels: -pixels } : { percent: 0, pixels };
  const fromTop = (pixels: number): Length =>
    isBottom ? { percent: 100, pixels: -pixels } : { percent: 0, pixels };
  const { across, down }: CornerCut = cornerCut;
  if (across === 0 && down === 0) {
    return [{ x: fromLeft(0), y: fromTop(0) }];
  }
  const onSide: TornPoint = { x: fromLeft(0), y: fromTop(down) };
  const onTopOrBottom: TornPoint = { x: fromLeft(across), y: fromTop(0) };
  // Clockwise, the top left and bottom right corners are reached from their
  // sides, and the others from the top or the bottom.
  return corner === 'top-left' || corner === 'bottom-right'
    ? [onSide, onTopOrBottom]
    : [onTopOrBottom, onSide];
}

/**
 * Tears notches and rips along an edge of a sheet, with the edge between
 * them a little uneven, clear of the corners kept.  The tears are kept
 * clear of each other and of the corners, and of the tears along the edges
 * beside, and those that no longer fit are dropped.
 *
 * @param {Edge} edge - The edge.
 * @param {TearRoom} room - The room along the edge.
 * @param {readonly Corner[]} keptCorners - The corners left whole.
 * @param {(low: number, high: number) => number} between - Picks a random
 *   number between two.
 * @param {() => number} random - A source of random numbers from 0 to 1.
 * @returns {TornPoint[]} The corners of the outline along it, clockwise.
 */
function tearAlong(
  edge: Edge,
  room: TearRoom,
  keptCorners: readonly Corner[],
  between: (low: number, high: number) => number,
  random: () => number,
): TornPoint[] {
  // The sides are shorter, and the buttons reach further along them.
  const isSide: boolean = edge === 'left' || edge === 'right';
  const isStartKept: boolean = keptCorners.includes(START_CORNERS[edge]);
  const isEndKept: boolean = keptCorners.includes(END_CORNERS[edge]);
  const keptStart: number = isSide ? 35 : 30;
  const keptEnd: number = isSide ? 50 : 66;
  const start: number = isStartKept ? keptStart : 10;
  const end: number = isEndKept ? keptEnd : 84;
  const slot: number = (end - start) / TEARS_PER_EDGE;
  // The tears along the edges beside reach as deep as the deepest tear.
  const last: number =
    room.length - Math.max(room.endReach, MAX_TEAR_DEPTH) - TEAR_SPACING;
  let free: number = Math.max(room.startReach, MAX_TEAR_DEPTH) + TEAR_SPACING;
  const points: TornPoint[] = [];
  const place = (percent: number, tear: readonly TearPoint[]): void => {
    const from: number = (percent / 100) * room.length;
    const to: number = from + (tear.at(-1)?.along ?? 0);
    if (from >= free && to <= last) {
      points.push(
        ...tear.map((point: TearPoint) =>
          placeTearPoint(edge, percent, point),
        ),
      );
      free = to + TEAR_SPACING;
    }
  };
  const round = (percent: number): number => Math.round(percent * 10) / 10;
  for (let index = 0; index < TEARS_PER_EDGE; index++) {
    if (index > 0) {
      const dip: TearPoint = { along: 0, depth: Math.round(between(2, 3)) };
      place(round(start + slot * index), [dip]);
    }
    const percent: number = round(start + slot * (index + between(0.1, 0.5)));
    const tear: TearPoint[] =
      random() < 0.35 ? drawRip(between) : drawNotch(between, random);
    place(percent, tear);
  }
  return points;
}

/**
 * Draws a small notch: a triangle, or now and then one with a kink.
 *
 * @param {(low: number, high: number) => number} between - Picks a random
 *   number between two.
 * @param {() => number} random - A source of random numbers from 0 to 1.
 * @returns {TearPoint[]} Its points, from where it starts.
 */
function drawNotch(
  between: (low: number, high: number) => number,
  random: () => number,
): TearPoint[] {
  const width: number = between(12, 18);
  const depth: number = Math.round(between(7, MAX_TEAR_DEPTH));
  const tip: number = between(0.35, 0.65);
  const kink: TearPoint[] =
    random() < 0.5
      ? []
      : [{ along: Math.round(width * (tip + 0.2)), depth: depth - 3 }];
  return [
    { along: 0, depth: 0 },
    { along: Math.round(width * tip), depth },
    ...kink,
    { along: Math.round(width), depth: 0 },
  ];
}

/**
 * Draws a rip: a wider notch with a jagged bottom of several cuts.
 *
 * @param {(low: number, high: number) => number} between - Picks a random
 *   number between two.
 * @returns {TearPoint[]} Its points, from where it starts.
 */
function drawRip(
  between: (low: number, high: number) => number,
): TearPoint[] {
  const width: number = between(20, MAX_TEAR_WIDTH);
  const count: number = Math.round(between(4, 5));
  const points: TearPoint[] = [{ along: 0, depth: 0 }];
  for (let index = 1; index <= count; index++) {
    const isDeep: boolean = index % 2 === 1;
    points.push({
      along: Math.round((width * (index - between(0.2, 0.8))) / count),
      depth: Math.round(isDeep ? between(7, MAX_TEAR_DEPTH) : between(3, 6)),
    });
  }
  points.push({ along: Math.round(width), depth: 0 });
  return points;
}

/**
 * Places a point of a tear on an edge of a sheet.
 *
 * @param {Edge} edge - The edge.
 * @param {number} percent - Where the tear starts along the edge, clockwise,
 *   in percent of the edge.
 * @param {TearPoint} point - The point of the tear.
 * @returns {TornPoint} The point on the sheet.
 */
function placeTearPoint(
  edge: Edge,
  percent: number,
  point: TearPoint,
): TornPoint {
  const { along, depth }: TearPoint = point;
  switch (edge) {
    case 'top':
      return {
        x: { percent, pixels: along },
        y: { percent: 0, pixels: depth },
      };
    case 'right':
      return {
        x: { percent: 100, pixels: -depth },
        y: { percent, pixels: along },
      };
    case 'bottom':
      return {
        x: { percent: 100 - percent, pixels: -along },
        y: { percent: 100, pixels: -depth },
      };
    case 'left':
      return {
        x: { percent: 0, pixels: depth },
        y: { percent: 100 - percent, pixels: -along },
      };
  }
}

/**
 * Describes a length in CSS.
 *
 * @param {Length} length - The length.
 * @returns {string} The length in CSS.
 */
function describeLength(length: Length): string {
  const { percent, pixels }: Length = length;
  const share = `${String(Math.round(percent * 10) / 10)}%`;
  if (pixels === 0) {
    return percent === 0 ? '0' : share;
  }
  if (percent === 0) {
    return `${String(pixels)}px`;
  }
  const sign: string = pixels < 0 ? '-' : '+';
  return `calc(${share} ${sign} ${String(Math.abs(pixels))}px)`;
}

/**
 * Describes the outline of a torn sheet as a CSS clip path.
 *
 * @param {TornEdge} edge - The torn edge.
 * @returns {string} The clip path.
 */
export function describeClipPath(edge: TornEdge): string {
  const points: string[] = edge.points.map(
    (point: TornPoint) =>
      `${describeLength(point.x)} ${describeLength(point.y)}`,
  );
  return `polygon(${points.join(', ')})`;
}

/**
 * Tears the edge of a sheet now, and anew each time it opens by its
 * `hidden` attribute, to fit its size then and any larger.  Its outline is
 * set as its clip path, and the width and height of each of its corners
 * turned up as its `--fold-top-left` and the like, 0 where none is.
 *
 * @param {HTMLElement} sheet - The sheet.
 * @param {readonly Corner[]} keptCorners - The corners left whole, such as
 *   those that hold a button.
 */
export function tearOnOpening(
  sheet: HTMLElement,
  keptCorners: readonly Corner[],
): void {
  const tear = (): void => {
    const edge: TornEdge = tearEdge(
      Math.random,
      keptCorners,
      sheet.offsetWidth,
      sheet.offsetHeight,
    );
    sheet.style.clipPath = describeClipPath(edge);
    for (const corner of CORNERS) {
      const size: number = edge.folds[corner] ?? 0;
      const length = `${String(size)}px`;
      sheet.style.setProperty(`--fold-${corner}`, `${length} ${length}`);
    }
  };
  tear();
  new MutationObserver((): void => {
    if (!sheet.hidden) {
      tear();
    }
  }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
}

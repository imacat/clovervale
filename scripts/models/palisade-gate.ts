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
 * @module scripts/models/palisade-gate The wooden palisade gate across the
 *   mountain road, with the low wattle water fence the stream runs out
 *   through.
 */

import {
  PALISADE_GATE_POSE,
  STREAM_GAP,
  VALLEY_MOUTH_EAST_REACH,
  VALLEY_MOUTH_WEST_REACH,
} from '@clovervale/shared';

import {
  createBlock,
  createBox,
  createLathe,
  createRandom,
  place,
} from './geometry.ts';
import type { Shape } from './geometry.ts';
import { Model } from './model.ts';
import type { BuiltModel } from './rig.ts';

/**
 * How far past the edge of the floor of the valley the palisade runs on
 * into the slope on either side, to the middle of its last stake, in
 * meters.
 */
const WING_RUN_ON = 2.5;

/**
 * Where the middle of the water fence stands along X, as the model has it:
 * the gate faces the village, so that its +X runs west.
 */
const STREAM_GAP_ALONG: number = PALISADE_GATE_POSE.x - STREAM_GAP.x;

/** The radius of a stake of the water fence, in meters. */
const WATTLE_STAKE_RADIUS = 0.05;

/** How far apart the stakes of the water fence stand, about, in meters. */
const WATTLE_STAKE_SPACING = 0.4;

/**
 * How tall a stake of the water fence is, at least, in meters: knee-high,
 * far below the palisade, as a low village fence.
 */
const WATTLE_STAKE_HEIGHT = 0.6;

/** How much taller than that a stake of the water fence may be, in meters. */
const WATTLE_STAKE_HEIGHT_SPREAD = 0.25;

/**
 * How far a stake of the water fence leans from upright, at most, in
 * degrees.
 */
const WATTLE_LEAN = 4;

/**
 * The heights of the rows of branches woven between the stakes of the water
 * fence, in meters.
 */
const BRANCH_HEIGHTS: readonly number[] = [0.14, 0.28, 0.42, 0.54];

/** How thick a branch is, in meters. */
const BRANCH_SIZE = 0.045;

/**
 * How far in front of or behind the stakes a branch passes, in meters, in
 * and out from one stake to the next.
 */
const BRANCH_WEAVE = 0.035;

/** How far a branch tilts from level, at most, in degrees. */
const BRANCH_TILT = 3;

/**
 * How far out from the middle each post of the gate stands, to its middle,
 * in meters.
 */
const POST_REACH = 2.36;

/** How thick a post of the gate is, in meters. */
const POST_SIZE = 0.32;

/** How tall a post of the gate is, in meters. */
const POST_HEIGHT = 3.5;

/** How thick the beam across the tops of the posts is, in meters. */
const LINTEL_SIZE = 0.28;

/** The radius of a stake of the palisade, in meters. */
const STAKE_RADIUS = 0.13;

/** How far apart the stakes of the palisade stand, in meters. */
const STAKE_SPACING = 0.27;

/** How tall a stake of the palisade is to its point, at least, in meters. */
const STAKE_HEIGHT = 2.6;

/** How much taller than that a stake may be, at most, in meters. */
const STAKE_HEIGHT_SPREAD = 0.45;

/** How long the point of a stake is, in meters. */
const STAKE_POINT = 0.32;

/**
 * The heights of the rails that bind the stakes together, in meters, each
 * level, as high at its start as at its end.
 */
const RAIL_HEIGHTS: readonly (readonly [number, number])[] = [
  [0.7, 0.7],
  [1.95, 1.95],
];

/**
 * How far apart the stakes of the palisade beyond the stream stand, in
 * meters: from beside the stream, out to the hill, wider and wider apart,
 * a light, casual fence rather than a wall.
 */
const FAR_STAKE_SPACING: readonly [number, number] = [0.9, 1.9];

/**
 * How tall a stake of the palisade beyond the stream is to its point, at
 * least, in meters: from beside the stream, out to the hill, lower and
 * lower.
 */
const FAR_STAKE_HEIGHT: readonly [number, number] = [1.7, 1];

/**
 * How much taller than that a stake of the palisade beyond the stream may
 * be, at most, in meters.
 */
const FAR_STAKE_HEIGHT_SPREAD = 0.2;

/**
 * The heights of the rails that bind the stakes of the palisade beyond the
 * stream together, in meters, at their start beside the stream and at
 * their end by the hill: the lower one level, and the upper one falling
 * with the stakes.
 */
const FAR_RAIL_HEIGHTS: readonly (readonly [number, number])[] = [
  [0.45, 0.45],
  [1.25, 0.75],
];

/** The number of planks in a leaf of the gate. */
const PLANKS = 6;

/** How tall a leaf of the gate is, in meters. */
const LEAF_HEIGHT = 2.75;

/** How thick a plank of a leaf of the gate is, in meters. */
const PLANK_DEPTH = 0.1;

/** The heights of the battens across the front of each leaf, in meters. */
const BATTEN_HEIGHTS: readonly number[] = [0.45, 2.2];

/** The seed of the heights and the turns of the stakes. */
const SEED = 0x6a7e;

/**
 * Creates a stake of the palisade standing on the ground: a rough round
 * pole sharpened to a point at its top.
 *
 * @param {number} height - How tall it is to its point, in meters.
 * @returns {Shape} The stake.
 */
function createStake(height: number): Shape {
  return createLathe(
    [
      [0, 0],
      [STAKE_RADIUS, 0],
      [STAKE_RADIUS, height - STAKE_POINT],
      [0, height],
    ],
    5,
  );
}

/**
 * Adds a row of pointed stakes of uneven heights, each turned its own way,
 * evenly from one place along X to another, both ends included.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} from - Where the first stake stands along X, in meters.
 * @param {number} to - Where the last stake stands along X, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 */
function addStakes(
  model: Model,
  from: number,
  to: number,
  random: () => number,
): void {
  const count: number =
    Math.max(Math.round(Math.abs(to - from) / STAKE_SPACING), 1) + 1;
  for (let index = 0; index < count; index++) {
    const height: number = STAKE_HEIGHT + random() * STAKE_HEIGHT_SPREAD;
    model.add(
      index % 2 === 0 ? 'stake' : 'stakeDark',
      place(createStake(height), {
        pos: [from + ((to - from) * index) / (count - 1), 0, 0],
        rot: [0, random() * 72, 0],
      }),
    );
  }
}

/**
 * Adds a row of pointed stakes of uneven heights, each turned its own way,
 * from one place along X to another, both ends included, standing wider
 * and wider apart, and lower and lower, from the first to the last, as
 * {@link FAR_STAKE_SPACING} and {@link FAR_STAKE_HEIGHT} tell.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} from - Where the first stake stands along X, in meters.
 * @param {number} to - Where the last stake stands along X, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 */
function addThinningStakes(
  model: Model,
  from: number,
  to: number,
  random: () => number,
): void {
  const length: number = Math.abs(to - from);
  const way: number = Math.sign(to - from);
  const [near, far] = FAR_STAKE_SPACING;
  const along: number[] = [0];
  for (;;) {
    const last: number = along.at(-1) ?? 0;
    const next: number = last + near + ((far - near) * last) / length;
    // The last stake stands at the end, the gap before it no narrower
    // than half the gap there should be.
    if (next > length - far / 2) {
      along.push(length);
      break;
    }
    along.push(next);
  }
  const [tall, low] = FAR_STAKE_HEIGHT;
  along.forEach((at: number, index: number) => {
    const share: number = at / length;
    const height: number =
      tall + (low - tall) * share + random() * FAR_STAKE_HEIGHT_SPREAD;
    model.add(
      index % 2 === 0 ? 'stake' : 'stakeDark',
      place(createStake(height), {
        pos: [from + way * at, 0, 0],
        rot: [0, random() * 72, 0],
      }),
    );
  });
}

/**
 * Adds a wing of the palisade, from beside a post of the gate out into the
 * slope on that side: a row of pointed stakes of uneven heights, each
 * turned its own way, bound by rails along their back, with the low water
 * fence across the stream in it on the side of the stream, and beyond the
 * stream, out to the hill, the stakes wider and wider apart, and lower and
 * lower, closing off no more than the easy way out of the valley.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} side - The side: 1 toward +X, or -1 toward -X.
 * @param {number} reach - How far out from the middle it reaches, to the
 *   middle of its last stake, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 */
function addWing(
  model: Model,
  side: number,
  reach: number,
  random: () => number,
): void {
  const first: number = POST_REACH + POST_SIZE / 2 + STAKE_RADIUS;
  const gate: number = STREAM_GAP_ALONG * side;
  if (gate > first && gate < reach) {
    const gap: number = STREAM_GAP.halfWidth + STAKE_RADIUS;
    addStakes(model, side * first, side * (gate - gap), random);
    addRails(model, side, POST_REACH, gate - gap, RAIL_HEIGHTS);
    addWaterFence(model, side * gate, random);
    addThinningStakes(model, side * (gate + gap), side * reach, random);
    addRails(model, side, gate + gap, reach, FAR_RAIL_HEIGHTS);
  } else {
    addStakes(model, side * first, side * reach, random);
    addRails(model, side, POST_REACH, reach, RAIL_HEIGHTS);
  }
}

/**
 * Adds rails along the back of a run of the stakes of the palisade, each
 * straight from one height at its start to another at its end.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} side - The side: 1 toward +X, or -1 toward -X.
 * @param {number} start - How far out from the middle the rails start, in
 *   meters.
 * @param {number} end - How far out from the middle the rails end, in
 *   meters.
 * @param {readonly (readonly [number, number])[]} heights - The heights of
 *   each rail at its start and at its end, in meters.
 */
function addRails(
  model: Model,
  side: number,
  start: number,
  end: number,
  heights: readonly (readonly [number, number])[],
): void {
  const run: number = end - start;
  for (const [from, to] of heights) {
    const rise: number = to - from;
    const angle: number = (Math.atan2(rise, run) * 180) / Math.PI;
    model.add(
      'beam',
      place(createBox(Math.hypot(run, rise), 0.12, 0.08), {
        pos: [
          side * (start + run / 2),
          (from + to) / 2,
          -STAKE_RADIUS - 0.04,
        ],
        rot: [0, 0, side * angle],
      }),
    );
  }
}

/**
 * Adds the water fence, where the palisade crosses the stream, which lets
 * the water through and nobody else: a low wattle of thin stakes driven
 * into the bed of the stream, of uneven heights, each leaning a little its
 * own way, with rows of branches woven between them, in front of one stake
 * and behind the next.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} middle - Where its middle stands along X, in meters.
 * @param {() => number} random - The source of numbers that seem random.
 */
function addWaterFence(
  model: Model,
  middle: number,
  random: () => number,
): void {
  const half: number = STREAM_GAP.halfWidth;
  const gaps: number = Math.max(
    Math.round((2 * half) / WATTLE_STAKE_SPACING),
    1,
  );
  const spacing: number = (2 * half) / gaps;
  const stakes: number[] = [];
  for (let index = 0; index <= gaps; index++) {
    const wobble: number =
      index === 0 || index === gaps ? 0 : (random() - 0.5) * spacing * 0.3;
    stakes.push(middle - half + spacing * index + wobble);
  }
  stakes.forEach((x: number, index: number) => {
    const height: number =
      WATTLE_STAKE_HEIGHT + random() * WATTLE_STAKE_HEIGHT_SPREAD;
    model.add(
      index % 2 === 0 ? 'stake' : 'stakeDark',
      place(
        createLathe(
          [
            [0, 0],
            [WATTLE_STAKE_RADIUS, 0],
            [WATTLE_STAKE_RADIUS * 0.8, height],
            [0, height],
          ],
          5,
        ),
        {
          pos: [x, 0, 0],
          rot: [
            (random() * 2 - 1) * WATTLE_LEAN,
            random() * 72,
            (random() * 2 - 1) * WATTLE_LEAN,
          ],
        },
      ),
    );
  });
  BRANCH_HEIGHTS.forEach((height: number, row: number) => {
    stakes.slice(1).forEach((to: number, index: number) => {
      const from: number = stakes[index] ?? to;
      const weave: number = (index + row) % 2 === 0 ? 1 : -1;
      model.add(
        'branch',
        place(createBox(to - from + 0.1, BRANCH_SIZE, BRANCH_SIZE), {
          pos: [
            (from + to) / 2,
            height + (random() - 0.5) * 0.06,
            weave * BRANCH_WEAVE,
          ],
          rot: [0, 0, (random() * 2 - 1) * BRANCH_TILT],
        }),
      );
    });
  });
}

/**
 * Adds a leaf of the gate, closed, on one side of the middle: upright
 * planks side by side, held by battens across their front and a brace
 * slanting between the battens.
 *
 * @param {Model} model - The model, with its materials defined.
 * @param {number} side - The side: 1 toward +X, or -1 toward -X.
 */
function addLeaf(model: Model, side: number): void {
  const inner = 0.01;
  const outer: number = POST_REACH - POST_SIZE / 2;
  const width: number = (outer - inner) / PLANKS;
  for (let index = 0; index < PLANKS; index++) {
    model.add(
      index % 2 === 0 ? 'plank' : 'plankDark',
      place(createBlock(width - 0.01, LEAF_HEIGHT, PLANK_DEPTH), {
        pos: [side * (inner + width * (index + 0.5)), 0, 0],
      }),
    );
  }
  const middle: number = side * ((inner + outer) / 2);
  const across: number = outer - inner - 0.06;
  const front: number = PLANK_DEPTH / 2 + 0.03;
  for (const height of BATTEN_HEIGHTS) {
    model.add(
      'beam',
      place(createBox(across, 0.16, 0.06), { pos: [middle, height, front] }),
    );
  }
  const [low = 0, high = 0] = BATTEN_HEIGHTS;
  const rise: number = high - low;
  const angle: number = (Math.atan2(rise, across) * 180) / Math.PI;
  model.add(
    'beam',
    place(createBox(Math.hypot(rise, across) - 0.1, 0.14, 0.05), {
      pos: [middle, (low + high) / 2, front],
      rot: [0, 0, side * angle],
    }),
  );
}

/**
 * Builds the wooden palisade gate that closes the mountain road out of the
 * village: a gate of two closed leaves of upright planks between two
 * stout posts, with a beam across their tops, and on either side a
 * palisade of pointed stakes of uneven heights, bound by rails along their
 * back, reaching across the mouth of the valley, on into the slopes, with
 * a low wattle fence where it crosses the stream, which runs out through
 * it.  It runs along X, its front, with the battens of the leaves, toward
 * +Z, and the middle of the gate stands on the origin, the palisade
 * reaching farther on its +X side, which runs west, where the mouth of the
 * valley is wider.
 *
 * @returns {BuiltModel} The model.
 */
export function buildPalisadeGate(): BuiltModel {
  const model = new Model('PalisadeGate');
  model.setMaterial('stake', '#9a6a3f');
  model.setMaterial('stakeDark', '#86592f');
  model.setMaterial('post', '#6e4528');
  model.setMaterial('beam', '#7a4f2c');
  model.setMaterial('plank', '#b07a48');
  model.setMaterial('plankDark', '#a06c3e');
  model.setMaterial('branch', '#8c7444');
  const random: () => number = createRandom(SEED);
  for (const side of [-1, 1]) {
    model.add(
      'post',
      place(createBlock(POST_SIZE, POST_HEIGHT, POST_SIZE), {
        pos: [side * POST_REACH, 0, 0],
      }),
    );
    addLeaf(model, side);
    addWing(
      model,
      side,
      (side > 0 ? VALLEY_MOUTH_WEST_REACH : VALLEY_MOUTH_EAST_REACH) +
        WING_RUN_ON,
      random,
    );
  }
  model.add(
    'post',
    place(
      createBlock(
        2 * POST_REACH + POST_SIZE + 0.3,
        LINTEL_SIZE,
        LINTEL_SIZE,
      ),
      { pos: [0, POST_HEIGHT - LINTEL_SIZE / 2, 0] },
    ),
  );
  // Centered from front to back alone, so that the middle of the gate
  // stays on the origin across the road.
  model.centerFootprint(true);
  return { model };
}

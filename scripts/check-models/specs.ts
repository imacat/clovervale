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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/5
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/check-models/specs What each model must meet besides what
 *   its kind must: its height, its clips, its size, and any other check of
 *   its own, by its file name.
 */

import { Vector3 } from 'three';
import type { Box3 } from 'three';

import {
  ATTACK_CLIP,
  CHARACTER_FILES,
  FIND_CLIP,
  IDLE_CLIP,
  MODEL_FILES,
  MONSTER_FILE,
  PICK_CLIP,
  RISE_CLIP,
  RUN_CLIP,
  SIT_CLIP,
  SQUAT_CLIP,
  TURN_CLIP,
  WALK_CLIP,
  nameArmedClip,
} from '@clovervale/models';
import {
  FARM_FIELDS,
  FARM_FIELD_IDS,
  MOUNTAIN_ROAD_HALF_WIDTH,
  PALISADE_GATE_HALF_DEPTH,
  SIMULATION_RATE,
  TOBY_ACTIVITY_STEPS,
  VALLEY_MOUTH_EAST_REACH,
  VALLEY_MOUTH_WEST_REACH,
} from '@clovervale/shared';
import type { FarmFieldId, TobyActivity } from '@clovervale/shared';

import type { ClipSpec } from './clips.ts';
import type { Check } from './constants.ts';
import type { ModelKind } from './files.ts';
import type { ClipMeasurements, ModelMeasurements } from './measure.ts';

/** What a model must meet besides what its kind must. */
export interface ModelSpec {
  /** What the model stands for in the game. */
  readonly kind: ModelKind;
  /**
   * The shortest and the longest the model may stand, in meters, if not
   * as tall as its kind may be.
   */
  readonly height?: readonly [number, number];
  /** The clips the model must have, if not those of its kind. */
  readonly clips?: ClipSpec;
  /**
   * Whether the origin of the model may lie off the middle of its
   * footprint across it, along X.
   */
  readonly isOffCenterAcross?: boolean;
  /**
   * Checks the size of the model at rest.
   *
   * @param {Vector3} size - The size of the model.
   * @param {Box3} rest - The bounds of the model.
   * @param {Check} check - Notes each requirement.
   */
  readonly checkSize?: (size: Vector3, rest: Box3, check: Check) => void;
  /**
   * Checks what else only this model must meet.
   *
   * @param {ModelMeasurements} measured - The measurements of the model.
   * @param {Check} check - Notes each requirement.
   */
  readonly checkMore?: (measured: ModelMeasurements, check: Check) => void;
}

/** What a model not in the table must meet: that of a static model. */
const STATIC_SPEC: ModelSpec = { kind: 'static' };
/**
 * The shortest and the longest each clip of Martha, the village chief, may
 * last, in seconds: she fights as a monster, walking, standing and walking
 * on her guard with her pitchfork, thrusting it as long as an attack of a
 * monster lasts, and sitting down on the ground once beaten, which she
 * does not do as a monster dies.  She thrusts her pitchfork, and sits down
 * once beaten, from her guard.
 */
const CHIEF_CLIPS: ClipSpec = {
  durations: {
    [IDLE_CLIP]: [0, Infinity],
    [nameArmedClip(IDLE_CLIP)]: [0, Infinity],
    [WALK_CLIP]: [0.9, 1.1],
    [nameArmedClip(WALK_CLIP)]: [0.9, 1.1],
    [ATTACK_CLIP]: [0, 0.6],
    [SIT_CLIP]: [0, 1.5],
  },
  origins: {
    [ATTACK_CLIP]: nameArmedClip(IDLE_CLIP),
    [SIT_CLIP]: nameArmedClip(IDLE_CLIP),
  },
};
/** How long each activity of Toby lasts on his course, in seconds. */
const CHILD_ACTIVITY_DURATIONS: Readonly<Record<TobyActivity, number>> = {
  Squat: TOBY_ACTIVITY_STEPS.Squat / SIMULATION_RATE,
  Pick: TOBY_ACTIVITY_STEPS.Pick / SIMULATION_RATE,
  Rise: TOBY_ACTIVITY_STEPS.Rise / SIMULATION_RATE,
  Turn: TOBY_ACTIVITY_STEPS.Turn / SIMULATION_RATE,
  Run: TOBY_ACTIVITY_STEPS.Run / SIMULATION_RATE,
};
/**
 * The clips of Toby.  Those of squatting down, standing up and turning
 * around each last, in seconds, as long as his course gives them.  No round
 * of picking or stride of his run lasts longer than his picking or his run,
 * and his picking when he finds a four-leaf clover lasts as long as his
 * picking.  Those that lead from one into another start from and end on the
 * first frames of the clips named with them, so that he goes on without a
 * jump as his course takes him from one to the next.
 */
const CHILD_CLIPS: ClipSpec = {
  durations: Object.fromEntries([
    [IDLE_CLIP, [0, Infinity]],
    [
      FIND_CLIP,
      [CHILD_ACTIVITY_DURATIONS.Pick - 1e-6, CHILD_ACTIVITY_DURATIONS.Pick],
    ],
    ...Object.entries(CHILD_ACTIVITY_DURATIONS).map(
      ([activity, duration]: [string, number]): [string, [number, number]] => [
        activity,
        activity === PICK_CLIP || activity === RUN_CLIP
          ? [0, duration]
          : [duration - 1e-6, duration],
      ],
    ),
  ] satisfies [string, [number, number]][]),
  chains: {
    [SQUAT_CLIP]: [RUN_CLIP, PICK_CLIP],
    [FIND_CLIP]: [PICK_CLIP, PICK_CLIP],
    [RISE_CLIP]: [PICK_CLIP, IDLE_CLIP],
    [TURN_CLIP]: [IDLE_CLIP, RUN_CLIP],
  },
};
/**
 * The highest the hands of Toby must come down to as he picks at the
 * clover, in meters: among its leaves, a centimeter below the tops of the
 * tallest, which reach up to 13 cm.
 */
const CLOVER_HEIGHT = 0.12;
/**
 * The least distance in front of the middle of his feet the hands of Toby
 * must reach down at as he picks, in meters: over the patch of clover,
 * whose edge lies just in front of his toes.
 */
const CLOVER_AHEAD = 0.12;

/**
 * Checks what only the clips of Toby must do: that his run fits a whole
 * number of strides, that he sets both feet on the ground as he runs, and
 * that his hands reach down into the clover in front of him as he picks.
 *
 * @param {ModelMeasurements} measured - The measurements of Toby.
 * @param {Check} check - Notes each requirement.
 */
function checkTobyClips(measured: ModelMeasurements, check: Check): void {
  const run: ClipMeasurements | undefined = measured.clips.get(RUN_CLIP);
  const strides: number =
    CHILD_ACTIVITY_DURATIONS.Run / (run?.duration ?? Infinity);
  check(
    Math.abs(strides - Math.round(strides)) < 1e-6 && strides >= 1,
    'Run does not fit a whole number of times into his run',
  );
  check(
    (run?.footSpeeds.size ?? 0) === 2,
    'Run does not set both feet on the ground',
  );
  const reach = measured.clips.get(PICK_CLIP)?.handReach ?? null;
  const center: number = measured.feet?.getCenter(new Vector3()).z ?? 0;
  check(
    reach !== null &&
      reach[0] <= CLOVER_HEIGHT &&
      reach[1] - center >= CLOVER_AHEAD,
    'Pick does not reach down into the clover in front of him',
  );
}

/**
 * Checks the size of the palisade gate: it closes the whole mountain road
 * and the mouth of the valley, and runs on into the slopes on either side,
 * a meter or more past each side of the road and no more than a few meters
 * past each end of the mouth.
 *
 * @param {Vector3} size - The size of the gate.
 * @param {Box3} rest - The bounds of the gate.
 * @param {Check} check - Notes each requirement.
 */
function checkPalisadeGateSize(
  size: Vector3,
  rest: Box3,
  check: Check,
): void {
  const { min, max } = rest;
  check(
    size.x >= 2 * MOUNTAIN_ROAD_HALF_WIDTH + 2 &&
      size.x <= VALLEY_MOUTH_EAST_REACH + VALLEY_MOUTH_WEST_REACH + 6,
    `width ${String(size.x)}`,
  );
  check(
    Math.abs(max.x - VALLEY_MOUTH_WEST_REACH) < 3 &&
      Math.abs(-min.x - VALLEY_MOUTH_EAST_REACH) < 3,
    `reach ${String(min.x)} to ${String(max.x)}`,
  );
  check(size.z <= 2 * PALISADE_GATE_HALF_DEPTH, `depth ${String(size.z)}`);
}

/**
 * Lists what a farm field must meet: that it is as long and as wide as the
 * field the village lays out, to the outside of its fence, and no taller
 * than the posts of its gate, a little taller than the waist of a player.
 *
 * @param {FarmFieldId} id - The farm field.
 * @returns {ModelSpec} What the field must meet.
 */
function specifyFarmField(id: FarmFieldId): ModelSpec {
  const { length, width } = FARM_FIELDS[id];
  return {
    kind: 'static',
    checkSize: (size: Vector3, _: Box3, check: Check): void => {
      check(
        Math.abs(size.x - length) < 2e-3 && Math.abs(size.z - width) < 2e-3,
        `size ${size.x.toFixed(3)} x ${size.z.toFixed(3)}`,
      );
      check(size.y <= 1.2, `height ${String(size.y)}`);
    },
  };
}

/** What each model must meet besides what its kind must, by file name. */
const MODEL_SPECS: ReadonlyMap<string, ModelSpec> = new Map<
  string,
  ModelSpec
>([
  ...CHARACTER_FILES.map((file: string): [string, ModelSpec] => [
    file,
    { kind: 'character' },
  ]),
  [MODEL_FILES.nancy, { kind: 'npc' }],
  [MODEL_FILES.emma, { kind: 'npc' }],
  [MODEL_FILES.martha, { kind: 'npc', clips: CHIEF_CLIPS }],
  [
    MODEL_FILES.toby,
    {
      kind: 'npc',
      // Clearly shorter than the grown-ups, which stand 1.5 m to 1.8 m
      // tall.
      height: [1, 1.2],
      clips: CHILD_CLIPS,
      checkMore: checkTobyClips,
    },
  ],
  [MODEL_FILES.basil, { kind: 'npc' }],
  // To the point of the spear she holds upright beside her: well above her
  // helmet, so that it stands out from afar, yet not so high as to tower.
  [MODEL_FILES.guard, { kind: 'npc', height: [1.9, 2.2] }],
  [MODEL_FILES.edwin, { kind: 'npc' }],
  [MONSTER_FILE, { kind: 'monster' }],
  [
    MODEL_FILES['weapon-shop'],
    {
      kind: 'static',
      checkSize: (size: Vector3, rest: Box3, check: Check): void => {
        check(
          size.x <= 8 && size.z <= 8 && rest.max.y <= 6,
          'weapon shop too large',
        );
      },
    },
  ],
  [
    MODEL_FILES.fountain,
    {
      kind: 'static',
      checkSize: (size: Vector3, _: Box3, check: Check): void => {
        check(size.x <= 4 && size.z <= 4, 'fountain too wide');
      },
    },
  ],
  // The whole sign, to the top of the stake above its board, stands about
  // as tall as a person: no shorter than a character, and at most a little
  // taller, so that it does not tower over the players.
  [MODEL_FILES['village-sign'], { kind: 'static', height: [1.5, 1.9] }],
  [
    MODEL_FILES['palisade-gate'],
    {
      kind: 'static',
      // It stands well above a player, yet not so high as to tower.
      height: [2.5, 4.5],
      // It stands with the middle of its gate on its origin, its palisade
      // reaching farther to one side, as its reach tells.
      isOffCenterAcross: true,
      checkSize: checkPalisadeGateSize,
    },
  ],
  [
    MODEL_FILES['chief-house'],
    {
      // The largest house of the village: much wider than a cottage, which
      // is 5.5 m across under its roof and 5.4 m tall, and with its two
      // stories well above it, yet under a roof of a gentle pitch that does
      // not tower, and not so large as to crowd its corner.
      kind: 'static',
      height: [7, 8.2],
      checkSize: (size: Vector3, _: Box3, check: Check): void => {
        check(size.x >= 7.5 && size.x <= 9, `width ${String(size.x)}`);
        check(size.z <= 8, `depth ${String(size.z)}`);
      },
    },
  ],
  [
    MODEL_FILES['yard-wall'],
    {
      // A two-meter stretch that reaches a little past each end, about
      // thigh-high on a player, low enough to see the porch over.
      kind: 'static',
      height: [0.6, 0.8],
      checkSize: (size: Vector3, _: Box3, check: Check): void => {
        check(size.x >= 2 && size.x <= 2.4, `length ${String(size.x)}`);
      },
    },
  ],
  [
    MODEL_FILES['yard-wall-end'],
    {
      // A ragged end shorter than a whole stretch, from its tall end, no
      // taller than a whole stretch, to its low stones, with the stones
      // fallen from it lying close by on either side.
      kind: 'static',
      height: [0.5, 0.7],
      checkSize: (size: Vector3, _: Box3, check: Check): void => {
        check(size.x >= 1.3 && size.x <= 1.7, `length ${String(size.x)}`);
        check(size.z <= 1.5, `depth ${String(size.z)}`);
      },
    },
  ],
  [
    MODEL_FILES['old-well'],
    {
      // No more than 1.5 m across, its stonework being 1.4 m across and the
      // little roof over it only a little wider; and no more than 2 m tall
      // with its roof, a little taller than a player.
      kind: 'static',
      height: [0, 2],
      checkSize: (size: Vector3, _: Box3, check: Check): void => {
        check(size.x <= 1.5 && size.z <= 1.5, 'old well too wide');
      },
    },
  ],
  ...FARM_FIELD_IDS.map((id: FarmFieldId): [string, ModelSpec] => [
    MODEL_FILES[id],
    specifyFarmField(id),
  ]),
]);

/**
 * Finds what a model must meet besides what its kind must.
 *
 * @param {string} file - The file name of the model.
 * @returns {ModelSpec} What the model must meet: that of a static model
 *   with nothing more for a model not in the table.
 */
export function findModelSpec(file: string): ModelSpec {
  return MODEL_SPECS.get(file) ?? STATIC_SPEC;
}

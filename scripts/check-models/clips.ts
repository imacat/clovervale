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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/23
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/check-models/clips Checks the animation clips of a rigged
 *   model: which it has, how long they last, and how they move it.
 */

import {
  ATTACK_CLIP,
  DIE_CLIP,
  IDLE_CLIP,
  PICK_CLIP,
  RUN_CLIP,
  SLASH_CLIP,
  WALK_CLIP,
  WORK_CLIP,
  nameArmedClip,
} from '@clovervale/models';

import { TOLERANCE } from './constants.ts';
import type { Check } from './constants.ts';
import type { ModelKind } from './files.ts';
import { TREADING_SPEEDS } from './measure.ts';
import type { ClipMeasurements, ModelMeasurements } from './measure.ts';
import { measureDifference } from './pose.ts';

/** The clips a model must have, if not those of its kind. */
export interface ClipSpec {
  /**
   * The shortest and the longest each clip the model must have may last,
   * in seconds.
   */
  readonly durations: Readonly<Record<string, readonly [number, number]>>;
  /**
   * The clip each clip that does not loop starts from, by name, if not
   * Idle.
   */
  readonly origins?: Readonly<Record<string, string>>;
  /**
   * The clips that lead from one into another, by name, with the clips
   * whose first frame each starts from and ends on.  They may move the
   * hips, as the poses at their ends do.
   */
  readonly chains?: Readonly<
    Record<string, readonly [from: string, to: string]>
  >;
}

/** The shortest and the longest each clip may last, in seconds, by kind. */
const CLIP_DURATIONS: Readonly<
  Record<ModelKind, Readonly<Record<string, readonly [number, number]>>>
> = {
  character: {
    [IDLE_CLIP]: [0, Infinity],
    [WALK_CLIP]: [0.9, 1.1],
    [SLASH_CLIP]: [0, 0.6],
    [DIE_CLIP]: [0, 1.5],
  },
  npc: { [IDLE_CLIP]: [0, Infinity] },
  monster: {
    [IDLE_CLIP]: [0, Infinity],
    [WALK_CLIP]: [0.9, 1.1],
    [ATTACK_CLIP]: [0, 0.6],
    [DIE_CLIP]: [0, 1.5],
  },
  static: {},
};
/**
 * The shortest and the longest each clip an NPC may have besides those it
 * must have may last, in seconds.  An NPC may work.
 */
const OPTIONAL_NPC_CLIP_DURATIONS: Readonly<
  Record<string, readonly [number, number]>
> = { [WORK_CLIP]: [0, Infinity] };
/** The clips that loop. */
const LOOPING_CLIPS: ReadonlySet<string> = new Set([
  IDLE_CLIP,
  nameArmedClip(IDLE_CLIP),
  WALK_CLIP,
  nameArmedClip(WALK_CLIP),
  WORK_CLIP,
  RUN_CLIP,
  PICK_CLIP,
]);
/** The clips that end on the pose they start from. */
const SETTLING_CLIPS: ReadonlySet<string> = new Set([
  SLASH_CLIP,
  ATTACK_CLIP,
]);

/**
 * Checks where a clip of a model starts and ends: a looping clip ends on
 * the pose it starts from, a clip that leads from one into another starts
 * from and ends on the first frames of those clips, and any other clip
 * starts from the first frame of the clip it comes from, and, if it
 * settles, ends there.
 *
 * @param {string} name - The name of the clip.
 * @param {ClipMeasurements} clip - The measurements of the clip.
 * @param {ModelMeasurements} measured - The measurements of the model.
 * @param {ClipSpec | undefined} spec - The clips the model must have, if
 *   not those of its kind.
 * @param {Check} check - Notes each requirement.
 */
function checkClipEnds(
  name: string,
  clip: ClipMeasurements,
  measured: ModelMeasurements,
  spec: ClipSpec | undefined,
  check: Check,
): void {
  const chain: readonly [string, string] | undefined = spec?.chains?.[name];
  if (LOOPING_CLIPS.has(name)) {
    check(clip.seam < TOLERANCE, `${name} does not loop seamlessly`);
  } else if (chain !== undefined) {
    const [from, to] = chain;
    const fromStart: readonly number[] = measured.clips.get(from)?.start ?? [];
    const toStart: readonly number[] = measured.clips.get(to)?.start ?? [];
    check(
      fromStart.length > 0 &&
        measureDifference(clip.start, fromStart) < TOLERANCE,
      `${name} does not start from the first ${from} frame`,
    );
    check(
      toStart.length > 0 && measureDifference(clip.end, toStart) < TOLERANCE,
      `${name} does not end on the first ${to} frame`,
    );
  } else {
    const origin: string = spec?.origins?.[name] ?? IDLE_CLIP;
    const originStart: readonly number[] =
      measured.clips.get(origin)?.start ?? [];
    check(
      originStart.length > 0 &&
        measureDifference(clip.start, originStart) < TOLERANCE,
      `${name} does not start from the first ${origin} frame`,
    );
    if (SETTLING_CLIPS.has(name)) {
      check(
        measureDifference(clip.end, originStart) < TOLERANCE,
        `${name} does not end on the first ${origin} frame`,
      );
    }
  }
}

/**
 * Checks the clips of a rigged model: that it has the clips it must have
 * and no others, that each lasts as long as it may, keeps its hips in
 * place unless it may move them, starts and ends where it must, and treads
 * the ground without sliding its feet.
 *
 * @param {ModelKind} kind - What the model stands for in the game.
 * @param {ClipSpec | undefined} spec - The clips the model must have, if
 *   not those of its kind.
 * @param {ModelMeasurements} measured - The measurements of the model.
 * @param {Check} check - Notes each requirement.
 */
export function checkClips(
  kind: ModelKind,
  spec: ClipSpec | undefined,
  measured: ModelMeasurements,
  check: Check,
): void {
  const required: Readonly<Record<string, readonly [number, number]>> =
    spec?.durations ?? CLIP_DURATIONS[kind];
  const durations = {
    ...(kind === 'npc' ? OPTIONAL_NPC_CLIP_DURATIONS : {}),
    ...required,
  };
  const clipNames: string[] = [...measured.clips.keys()];
  check(
    Object.keys(required).every((name: string) =>
      clipNames.includes(name),
    ) && clipNames.every((name: string) => name in durations),
    `clips are ${clipNames.join()}`,
  );
  for (const [name, clip] of measured.clips) {
    const [shortest, longest] = durations[name] ?? [0, Infinity];
    check(
      clip.duration >= shortest && clip.duration <= longest + 1e-6,
      `${name} lasts ${String(clip.duration)}`,
    );
    // A clip that leads from one into another may move the hips, as the
    // poses at its ends do.
    check(
      name === DIE_CLIP ||
        spec?.chains?.[name] !== undefined ||
        (Math.abs(clip.hipsDrift[0]) < TOLERANCE &&
          Math.abs(clip.hipsDrift[1]) < TOLERANCE),
      `${name} drifts`,
    );
    checkClipEnds(name, clip, measured, spec, check);
    const treading: number = TREADING_SPEEDS[name]?.(clip.duration) ?? 0;
    for (const [foot, speed] of clip.footSpeeds) {
      check(
        Math.abs(speed + treading) < 0.05,
        `${foot} slides in ${name}: ${String(speed)} m/s on the ground`,
      );
    }
  }
}

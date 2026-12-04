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
 * @module scripts/check-models/model Checks each model file on its own: its
 *   format, its budgets, its origin and size, and its rig and clips.
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { Vector3 } from 'three';

import {
  DOOR_MATERIAL,
  EYE_MATERIAL,
  PUPIL_MATERIAL,
} from '@clovervale/models';
import { FIELD_FLOOR_HEIGHT } from '@clovervale/shared';

import { checkClips } from './clips.ts';
import { TOLERANCE, modelsDir } from './constants.ts';
import type { Check } from './constants.ts';
import type { ModelKind } from './files.ts';
import { hashRig, parseGlb } from './glb.ts';
import type { GltfNode, ParsedGlb } from './glb.ts';
import { measureModel } from './measure.ts';
import type { ClipMeasurements, ModelMeasurements } from './measure.ts';
import { findModelSpec } from './specs.ts';
import type { ModelSpec } from './specs.ts';

/** The parts of the Khronos glTF Validator the check uses. */
interface Validator {
  /** Validates a glTF file. */
  readonly validateBytes: (data: Uint8Array) => Promise<ValidationReport>;
}

/** The report of the Khronos glTF Validator on a file. */
interface ValidationReport {
  /** What the validator found. */
  readonly issues: {
    /** The number of errors. */
    readonly numErrors: number;
    /** The number of warnings. */
    readonly numWarnings: number;
    /** The findings. */
    readonly messages: {
      /** The severity: 0 for an error, up to 3 for a hint. */
      readonly severity: number;
      /** The code of the finding. */
      readonly code: string;
    }[];
  };
}

/** The outcome of checking a model. */
export interface ModelResult {
  /** The file name of the model. */
  readonly file: string;
  /** What the model stands for in the game. */
  readonly kind: ModelKind;
  /** The summary of the model, for the owner to read. */
  readonly summary: string;
  /** The requirements the model does not meet. */
  readonly failures: string[];
  /** The digest of the skeleton, if the model has one. */
  readonly skeletonHash: string;
  /** The digest of the animation clips, if the model has any. */
  readonly clipsHash: string;
}

/** The Khronos glTF Validator. */
const validator = createRequire(import.meta.url)(
  'gltf-validator',
) as Validator;

/**
 * The shortest and the longest a model of each kind may stand, in meters,
 * unless its own spec gives its height; a static model has no such height.
 */
const KIND_HEIGHTS: Readonly<
  Record<ModelKind, readonly [number, number] | undefined>
> = {
  character: [1.5, 1.8],
  npc: [1.5, 1.8],
  monster: [1, 2.5],
  static: undefined,
};
/** The severities of the findings of the validator, by number. */
const SEVERITIES: readonly string[] = ['error', 'warning', 'info', 'hint'];

/**
 * Checks the size of a static model: that its origin is the center of its
 * footprint, and that it is the size its spec gives.
 *
 * @param {ModelSpec} spec - What the model must meet.
 * @param {ModelMeasurements} measured - The measurements of the model.
 * @param {Check} check - Notes each requirement.
 */
function checkStaticSize(
  spec: ModelSpec,
  measured: ModelMeasurements,
  check: Check,
): void {
  const { min, max } = measured.rest;
  check(
    (spec.isOffCenterAcross === true || Math.abs(min.x + max.x) < 2e-3) &&
      Math.abs(min.z + max.z) < 2e-3,
    'origin is not the center of the footprint',
  );
  const size: Vector3 = measured.rest.getSize(new Vector3());
  spec.checkSize?.(size, measured.rest, check);
}

/**
 * Checks the origin and the size of a model: that it stands on the ground,
 * is as tall as it may be, has its origin in the middle, and faces +Z, and,
 * for one that moves, that it stays above the bare earth of the lanes of
 * the farm fields.
 *
 * @param {ModelSpec} spec - What the model must meet.
 * @param {ModelMeasurements} measured - The measurements of the model.
 * @param {Check} check - Notes each requirement.
 */
function checkOriginAndSize(
  spec: ModelSpec,
  measured: ModelMeasurements,
  check: Check,
): void {
  const { kind } = spec;
  const { min, max } = measured.rest;
  check(min.y >= -TOLERANCE, 'rest pose reaches below the ground');
  check(min.y < 0.01, 'rest pose floats above the ground');
  const height: number = max.y;
  const bounds: readonly [number, number] | undefined =
    spec.height ?? KIND_HEIGHTS[kind];
  if (bounds !== undefined) {
    const [shortest, tallest] = bounds;
    check(
      height >= shortest && height <= tallest,
      `height ${String(height)}`,
    );
  }
  if (kind === 'static') {
    checkStaticSize(spec, measured, check);
  } else {
    // Anyone walking along the lanes of a farm field stays on top of their
    // bare earth in every pose, never sinking into it.
    check(
      min.y > FIELD_FLOOR_HEIGHT,
      'rest pose stands in the earth of the farm fields',
    );
    for (const [name, clip] of measured.clips) {
      check(
        clip.lowest > FIELD_FLOOR_HEIGHT,
        `${name} reaches into the earth of the farm fields`,
      );
    }
  }
  if (measured.feet !== null) {
    const center: Vector3 = measured.feet.getCenter(new Vector3());
    check(
      Math.abs(center.x) < 2e-3 && Math.abs(center.z) < 2e-3,
      'origin is not the center of the feet',
    );
  }
  const front: Vector3 | undefined =
    measured.centroids.get(EYE_MATERIAL) ??
    measured.centroids.get(PUPIL_MATERIAL) ??
    measured.centroids.get(DOOR_MATERIAL);
  if (front !== undefined) {
    check(front.z > 0.1, 'the front does not face +Z');
  }
}

/**
 * Summarizes a model for the owner to read.
 *
 * @param {Buffer} glb - The file.
 * @param {ValidationReport} report - What the validator found in it.
 * @param {ModelMeasurements} measured - The measurements of the model.
 * @returns {string} The summary.
 */
function summarizeModel(
  glb: Buffer,
  report: ValidationReport,
  measured: ModelMeasurements,
): string {
  const size: Vector3 = measured.rest.getSize(new Vector3());
  const codes: string[] = [
    ...new Set(
      report.issues.messages.map(
        (message) =>
          `${SEVERITIES[message.severity] ?? 'hint'}:${message.code}`,
      ),
    ),
  ];
  const clipSummaries: string[] = [...measured.clips].map(
    ([name, clip]: [string, ClipMeasurements]) =>
      `, ${name} ${clip.duration.toFixed(3)}s low ${clip.lowest.toFixed(4)}`,
  );
  return (
    `${String(measured.triangles)} tris, ` +
    `${(glb.length / 1024).toFixed(1)} KB, size ` +
    `${size.toArray().map((x: number) => x.toFixed(2)).join(' x ')}, ` +
    `validator ${String(report.issues.numErrors)}E/` +
    `${String(report.issues.numWarnings)}W [${codes.join(', ')}]` +
    clipSummaries.join('')
  );
}

/**
 * Checks a model file.
 *
 * @param {string} file - The file name of the model.
 * @returns {Promise<ModelResult>} The outcome.
 */
export async function checkModel(file: string): Promise<ModelResult> {
  const glb: Buffer = readFileSync(path.join(modelsDir, file));
  const parsed: ParsedGlb = parseGlb(glb);
  const { gltf } = parsed;
  const spec: ModelSpec = findModelSpec(file);
  const { kind } = spec;
  const rigged: boolean = kind !== 'static';
  const failures: string[] = [];
  const check: Check = (ok: boolean, message: string): void => {
    if (!ok) {
      failures.push(message);
    }
  };
  const report: ValidationReport = await validator.validateBytes(
    new Uint8Array(glb),
  );
  const measured: ModelMeasurements = await measureModel(glb);

  // Format.
  const nodes: readonly GltfNode[] = gltf.nodes ?? [];
  const names: (string | undefined)[] = nodes.map(
    (node: GltfNode) => node.name,
  );
  check(new Set(names).size === names.length, 'node names repeat');

  // Budgets.
  const [maxTriangles, maxBytes] = rigged
    ? [3000, 500 * 1024]
    : [5000, 1024 * 1024];
  check(measured.triangles <= maxTriangles, 'too many triangles');
  check(glb.length <= maxBytes, 'file too large');

  // Acceptance.
  check(report.issues.numErrors === 0, 'glTF Validator reports errors');

  checkOriginAndSize(spec, measured, check);

  // Skeleton and animation.
  let skeletonHash = '';
  let clipsHash = '';
  if (rigged) {
    check(
      gltf.skins?.length === 1 && (gltf.skins[0]?.joints.length ?? 0) <= 40,
      'more than 40 bones',
    );
    [skeletonHash, clipsHash] = hashRig(parsed);
    checkClips(kind, spec.clips, measured, check);
  } else {
    check(
      gltf.skins === undefined && gltf.animations === undefined,
      'a static model is rigged or animated',
    );
  }

  spec.checkMore?.(measured, check);

  const summary: string = summarizeModel(glb, report, measured);
  return { file, kind, summary, failures, skeletonHash, clipsHash };
}

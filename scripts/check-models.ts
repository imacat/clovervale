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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/17
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/check-models Checks the 3D models of the client.
 */

import { readdirSync } from 'node:fs';

import {
  MODEL_FILES,
  REQUIRED_MODEL_FILES,
  isModelUsed,
} from '@clovervale/models';
import {
  CAVE_CONTAINER_MODELS,
  CAVE_PLACEMENTS,
  FARM_FIELD_IDS,
  compareCodeUnits,
} from '@clovervale/shared';
import type { FarmFieldId, ModelId, Placement } from '@clovervale/shared';

import { checkApothecary } from './check-models/apothecary.ts';
import { checkCaveFixtures } from './check-models/cave-fixtures.ts';
import { checkCave } from './check-models/cave.ts';
import { checkChiefInSight } from './check-models/chief.ts';
import { modelsDir } from './check-models/constants.ts';
import type { MeetingResult } from './check-models/constants.ts';
import { checkFarmFields } from './check-models/farm-field.ts';
import {
  ANVIL_FILE,
  BASIL_FILE,
  CHIEF_FILE,
  SMITH_FILE,
} from './check-models/files.ts';
import { checkModel } from './check-models/model.ts';
import type { ModelResult } from './check-models/model.ts';
import { checkStrike } from './check-models/strike.ts';

/**
 * Lists what is wrong with the files in the directory of the models: that
 * a required model is missing, or that a file has a name the game does not
 * use.
 *
 * @param {readonly string[]} files - The file names in the directory.
 * @returns {string[]} The problems.
 */
function listFileProblems(files: readonly string[]): string[] {
  const problems: string[] = [];
  for (const file of REQUIRED_MODEL_FILES) {
    if (!files.includes(file)) {
      problems.push(`${file} is missing`);
    }
  }
  for (const file of files) {
    if (!isModelUsed(file)) {
      problems.push(`${file} is not a name the game uses`);
    }
  }
  return problems;
}

/**
 * How a check of how models meet treats the models it needs that are
 * missing: a required check fails as not checked unless they are all
 * there, an optional one is skipped unless they are all there, and a
 * partial one is skipped unless one of them is there, and checks those
 * there.
 */
type Presence = 'required' | 'optional' | 'partial';

/** A check of how models meet one another in the world. */
interface Meeting {
  /** What the check checks, for the owner to read. */
  readonly name: string;
  /** The file names of the models the check needs. */
  readonly files: readonly string[];
  /** How the check treats the models it needs that are missing. */
  readonly presence: Presence;
  /**
   * Checks how the models meet.
   *
   * @param {readonly string[]} files - The file names of the models there
   *   are.
   * @returns {Promise<MeetingResult>} The outcome.
   */
  readonly check: (files: readonly string[]) => Promise<MeetingResult>;
}

/**
 * The checks of how the models meet one another in the world: the strike
 * of the smith, the face of the chief, the cave, the side chambers of the
 * cave, the apothecary shop, and the farm fields behind the houses.  A
 * required model that is missing is already reported on its own as well.
 * The models of the cave and the farm fields are optional props, and those
 * of the side chambers are required with the prisoner and optional props
 * otherwise.
 */
const MEETINGS: readonly Meeting[] = [
  {
    name: `the hammer of ${SMITH_FILE} against the iron on ${ANVIL_FILE}`,
    files: [SMITH_FILE, ANVIL_FILE],
    presence: 'required',
    check: checkStrike,
  },
  {
    name: `the face of ${CHIEF_FILE}`,
    files: [CHIEF_FILE],
    presence: 'required',
    check: checkChiefInSight,
  },
  {
    name: 'the cave',
    files: [MODEL_FILES.cave, MODEL_FILES['cave-torch']],
    presence: 'optional',
    check: checkCave,
  },
  {
    name: 'the side chambers of the cave',
    files: [
      ...new Set(CAVE_PLACEMENTS.map(({ model }: Placement) => model)),
      ...Object.values(CAVE_CONTAINER_MODELS).flatMap(
        ({ closed, open }) => [closed, open],
      ),
    ].map((model: ModelId) => MODEL_FILES[model]),
    presence: 'optional',
    check: checkCaveFixtures,
  },
  {
    name: 'the apothecary shop',
    files: [BASIL_FILE],
    presence: 'required',
    check: checkApothecary,
  },
  {
    name: 'the farm fields',
    files: FARM_FIELD_IDS.map((id: FarmFieldId) => MODEL_FILES[id]),
    presence: 'partial',
    check: checkFarmFields,
  },
];

/**
 * Checks how the models meet one another in the world.  A required check
 * whose models are missing fails as not checked; any other check whose
 * models are missing is skipped with an empty outcome.
 *
 * @param {readonly string[]} files - The file names of the models there
 *   are.
 * @returns {Promise<MeetingResult[]>} The outcomes, in the order of
 *   {@link MEETINGS}.
 */
async function checkMeetings(
  files: readonly string[],
): Promise<MeetingResult[]> {
  const isThere = (file: string): boolean => files.includes(file);
  const outcomes: MeetingResult[] = [];
  for (const meeting of MEETINGS) {
    const canCheck: boolean =
      meeting.presence === 'partial'
        ? meeting.files.some(isThere)
        : meeting.files.every(isThere);
    if (canCheck) {
      outcomes.push(await meeting.check(files));
    } else if (meeting.presence === 'required') {
      outcomes.push({
        summary: '',
        failures: [`${meeting.name} cannot be checked`],
      });
    } else {
      outcomes.push({ summary: '', failures: [] });
    }
  }
  return outcomes;
}

/**
 * Lists what keeps the characters from sharing one rig: that they do not
 * share one skeleton, or the same clips.
 *
 * @param {readonly ModelResult[]} results - The outcomes of the models.
 * @returns {string[]} The problems.
 */
function listRigProblems(results: readonly ModelResult[]): string[] {
  const problems: string[] = [];
  const characters: ModelResult[] = results.filter(
    (result: ModelResult) => result.kind === 'character',
  );
  const countDistinct = (values: string[]): number => new Set(values).size;
  if (countDistinct(characters.map((result) => result.skeletonHash)) > 1) {
    problems.push('the characters do not share one skeleton');
  }
  if (countDistinct(characters.map((result) => result.clipsHash)) > 1) {
    problems.push('the characters do not share the same clips');
  }
  return problems;
}

/**
 * Prints the outcomes of the check: each model with what it does not
 * meet, each check of how the models meet that is not skipped, and then
 * every other problem.
 *
 * @param {readonly ModelResult[]} results - The outcomes of the models.
 * @param {readonly MeetingResult[]} meetings - The outcomes of how the
 *   models meet one another.
 * @param {readonly string[]} problems - The other problems.
 */
function printOutcomes(
  results: readonly ModelResult[],
  meetings: readonly MeetingResult[],
  problems: readonly string[],
): void {
  for (const result of results) {
    const mark: string = result.failures.length > 0 ? 'FAIL' : 'ok  ';
    console.log(`${mark} ${result.file}: ${result.summary}`);
    for (const failure of result.failures) {
      console.log(`     - ${failure}`);
    }
  }
  for (const meeting of meetings) {
    if (meeting.summary !== '') {
      const mark: string = meeting.failures.length > 0 ? 'FAIL' : 'ok  ';
      console.log(`${mark} ${meeting.summary}`);
    }
  }
  for (const problem of problems) {
    console.log(`FAIL ${problem}`);
  }
}

/**
 * Checks the models of the client.
 *
 * @returns {Promise<boolean>} Whether every model meets every requirement.
 */
async function checkModels(): Promise<boolean> {
  const files: string[] = readdirSync(modelsDir).sort(compareCodeUnits);
  const problems: string[] = listFileProblems(files);
  const results: ModelResult[] = await Promise.all(
    files
      .filter((file: string) => file.endsWith('.glb'))
      .map((file: string) => checkModel(file)),
  );
  const meetings: MeetingResult[] = await checkMeetings(files);
  problems.push(
    ...meetings.flatMap((meeting: MeetingResult) => meeting.failures),
    ...listRigProblems(results),
  );
  printOutcomes(results, meetings, problems);
  return (
    problems.length === 0 &&
    results.every((result: ModelResult) => result.failures.length === 0)
  );
}

try {
  if (await checkModels()) {
    console.log('Model check passed: every model meets the requirements.');
  } else {
    console.error('Model check failed.');
    process.exitCode = 1;
  }
} catch (error: unknown) {
  const reason: string =
    error instanceof Error ? error.message : String(error);
  console.error(`Model check failed: ${reason}`);
  process.exitCode = 1;
}

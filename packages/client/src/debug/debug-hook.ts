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
 * @module client/debug/debug-hook What the page lays out on
 *   `window.clovervale`, for looking at what it shows, and at the latest
 *   snapshot it shows that from, from the console of the browser.
 */

import type { GroundVector } from '@clovervale/shared';

import type { Viewport } from '../camera/viewport.ts';
import type {
  MarthaFigure,
  PitchforkView,
} from '../figures/martha-figure.ts';
import type { TobyFigure, TobyView } from '../figures/toby-figure.ts';
import type { PlayControls } from '../input/play-controls.ts';
import type { MapStage } from '../maps/map-stage.ts';
import type { CaveScene } from '../scenery/cave-scene.ts';
import type { DayClock } from '../scenery/day-clock.ts';
import { LANGUAGES } from '../words/language.ts';
import type { Language, LanguageCode } from '../words/language.ts';
import type { DebugHook, TimeOfDayView } from './debug-contract.ts';

/** What the page lays out for looking at. */
export interface DebugParts {
  /** The view the page shows. */
  readonly viewport: Viewport;
  /** What stands wherever the player of the page is. */
  readonly stage: MapStage;
  /** The cave. */
  readonly cave: CaveScene;
  /** The controls of play, with the box of the chat and the dialogue. */
  readonly controls: PlayControls;
  /** Toby, as the page shows him. */
  readonly toby: TobyFigure;
  /** Martha, as the page shows her, with her pitchfork. */
  readonly martha: MarthaFigure;
  /** The time of day of the world, as the page reckons it. */
  readonly dayClock: DayClock;
  /**
   * Tells the time of day the page shows.
   *
   * @returns {number} The time of day.
   */
  readonly readShownTime: () => number;
  /**
   * Has the page speak a language, and remembers the choice, once the page
   * speaks it.
   *
   * @param {LanguageCode} code - The language.
   * @returns {Promise<void>} A promise settled once the page speaks it, or
   *   once it cannot.
   */
  readonly switchLanguage: (code: LanguageCode) => Promise<void>;
  /**
   * Tells the language the page speaks.
   *
   * @returns {LanguageCode} The language.
   */
  readonly readLanguage: () => LanguageCode;
}

/**
 * Finds the name of a language, in the language itself.
 *
 * @param {LanguageCode} code - The language.
 * @returns {string} The name, or `missing` for a language the page does not
 *   speak.
 */
function nameLanguage(code: LanguageCode): string {
  return (
    LANGUAGES.find((language: Language) => language.code === code)?.name ??
    'missing'
  );
}

/**
 * Lays out on `window.clovervale` what the page shows, and the latest
 * snapshot it shows that from, as {@link DebugHook} tells, for looking at
 * from the console of the browser.
 *
 * @param {DebugParts} parts - What the page lays out.
 */
export function exposeDebugHook(parts: DebugParts): void {
  const { viewport, stage, cave, controls, toby, martha, dayClock } = parts;
  const hook: DebugHook = {
    describeCamera: (): GroundVector => viewport.getFocus(),
    describeHeading: (): number => viewport.getHeading(),
    describeCameraDistance: (): number => {
      const { x, z } = viewport.getFocus();
      const { position } = viewport.getCamera();
      return Math.hypot(position.x - x, position.y, position.z - z);
    },
    ...stage.createDebugDescriptions(),
    describeContainers: (): boolean[] => cave.describeContainers(),
    ...controls.createDebugDescriptions(),
    describeToby: (): TobyView | null => toby.describe(),
    describePitchfork: (): PitchforkView => martha.describe(),
    describeTimeOfDay: (): TimeOfDayView => ({
      world: dayClock.read(performance.now()),
      shown: parts.readShownTime(),
    }),
    chooseLanguage: async (name: string): Promise<string> => {
      const chosen: Language | undefined = LANGUAGES.find(
        (language: Language) => language.name === name,
      );
      if (chosen !== undefined) {
        await parts.switchLanguage(chosen.code);
      }
      return nameLanguage(parts.readLanguage());
    },
  };
  Object.defineProperty(window, 'clovervale', { value: hook });
}

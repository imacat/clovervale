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
 * @module client/app/debug-hook What the page lays out on
 *   `window.clovervale`, for looking at what it shows, and at the latest
 *   snapshot it shows that from, from the console of the browser.
 */

import type { GroundVector } from '@clovervale/shared';

import type { Viewport } from '../camera/viewport.ts';
import type {
  DebugHook,
  PanelView,
  TimeOfDayView,
} from '../debug/debug-contract.ts';
import type { Panel } from '../debug/panel.ts';
import type {
  MarthaFigure,
  PitchforkView,
} from '../figures/martha-figure.ts';
import type { TobyFigure, TobyView } from '../figures/toby-figure.ts';
import type { Radar, RadarDescription } from '../radar/radar.ts';
import type { CaveScene } from '../scenery/cave-scene.ts';
import type { DayClock } from '../scenery/day-clock.ts';
import { findLanguage, LANGUAGES } from '../words/language.ts';
import type { Language, LanguageCode } from '../words/language.ts';
import type { MapStage } from './map-stage.ts';
import type { PlayControls } from './play-controls.ts';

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
  /** The radar of the page. */
  readonly radar: Radar;
  /** The time of day of the world, as the page reckons it. */
  readonly dayClock: DayClock;
  /** The settings panel. */
  readonly panel: Panel;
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
 * Lays out on `window.clovervale` what the page shows, and the latest
 * snapshot it shows that from, as {@link DebugHook} tells, for looking at
 * from the console of the browser.
 *
 * @param {DebugParts} parts - What the page lays out.
 */
export function exposeDebugHook(parts: DebugParts): void {
  const {
    viewport,
    stage,
    cave,
    controls,
    toby,
    martha,
    radar,
    dayClock,
    panel,
  } = parts;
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
    describeRadar: (): RadarDescription => radar.describe(),
    describeTimeOfDay: (): TimeOfDayView => ({
      world: dayClock.read(performance.now()),
      shown: parts.readShownTime(),
    }),
    describePanel: (): PanelView => panel.describe(),
    chooseLanguage: async (name: string): Promise<string> => {
      const chosen: Language | undefined = LANGUAGES.find(
        (language: Language) => language.name === name,
      );
      if (chosen !== undefined) {
        await parts.switchLanguage(chosen.code);
      }
      return findLanguage(parts.readLanguage()).name;
    },
  };
  Object.defineProperty(window, 'clovervale', { value: hook });
}

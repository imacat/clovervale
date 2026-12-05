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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/30
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/debug/debug-contract What the client promises the browser
 *   checks: the debug hook it lays out on `window.clovervale`, with what each
 *   of its descriptions holds, and the few settings of the client the checks
 *   go by.  The checks import this module as
 *   `@clovervale/client/debug-contract`, and nothing else of the client.
 */

import type {
  GroundVector,
  HealEvent,
  HitEvent,
  MapId,
  MonsterState,
  PlayerState,
} from '@clovervale/shared';

import type { ItemsView } from '../figures/item-figures.ts';
import type { PitchforkView } from '../figures/martha-figure.ts';
import type { MonsterView } from '../figures/monster-figures.ts';
import type { FigureView } from '../figures/player-figures.ts';
import type { TobyView } from '../figures/toby-figure.ts';
import type { DialogueShown } from '../overlays/dialogue-view.ts';
import type { RadarDescription } from '../radar/radar.ts';
import type { SaidView, SpeechView } from '../speech/speech-bubble.ts';

export type { ItemsView } from '../figures/item-figures.ts';
export type { PitchforkView } from '../figures/martha-figure.ts';
export type { MonsterView } from '../figures/monster-figures.ts';
export type { FigureView } from '../figures/player-figures.ts';
export type { TobyView } from '../figures/toby-figure.ts';
export type { DialogueShown } from '../overlays/dialogue-view.ts';
export type { RadarDescription } from '../radar/radar.ts';
export type { PlottedMark, RadarPoint } from '../radar/radar-plot.ts';
export type { SpeechScreen } from '../speech/bubble-sprite.ts';
export type { SaidView, SpeechView } from '../speech/speech-bubble.ts';
export { CLIENT_CONFIG_FILE } from '../page/client-config.ts';
export {
  ROLL_DURATION,
  ROLL_PAUSE,
  ROLL_SPEED,
} from '../overlays/ending-sheet.ts';

/** The box of the chat, as the page shows it. */
export interface ChatView {
  /** Whether the box is open. */
  readonly isOpen: boolean;
}

/** The time of day, as the world tells it and as the page shows it. */
export interface TimeOfDayView {
  /**
   * The time of day of the world, from 0 up to 1, or `null` while the
   * server has not told it.
   */
  readonly world: number | null;
  /** The time of day the page shows, from 0 up to 1. */
  readonly shown: number;
}

/**
 * What the settings panel reads out, in the language of the page, by
 * names that stay the same in every language.
 */
export interface PanelView {
  /** The status of the connection to the server. */
  readonly server: string;
  /** How showing the models went. */
  readonly models: string;
  /** The time of day of the world. */
  readonly timeOfDay: string;
  /** The identifier and the appearance of the player of the page. */
  readonly player: string;
  /** The number of players in the latest snapshot. */
  readonly players: string;
  /** What the player of the page is doing in the latest snapshot. */
  readonly action: string;
  /** The number of corrections so far, and the size of the last one. */
  readonly corrections: string;
  /** What the space bar makes the player of the page do. */
  readonly spaceKey: string;
  /** Whether the latest slash of the player of the page hit. */
  readonly result: string;
  /** How far back the server judged the latest slash, in time. */
  readonly judgedBack: string;
}

/**
 * What the page lays out on `window.clovervale`, for looking at what it
 * shows, and at the latest snapshot it shows that from, from the console
 * of the browser or from the browser checks.
 */
export interface DebugHook {
  /**
   * Tells where what the camera looks at stands.
   *
   * @returns {GroundVector} The point on the ground.
   */
  readonly describeCamera: () => GroundVector;
  /**
   * Tells which way the camera looks along the ground.
   *
   * @returns {number} The turn around the Y axis, measured from looking
   *   along +Z and positive toward +X, in degrees.
   */
  readonly describeHeading: () => number;
  /**
   * Tells how far the camera is from what it looks at.
   *
   * @returns {number} The distance, in meters.
   */
  readonly describeCameraDistance: () => number;
  /**
   * Tells the map the player of the page is in, as the page shows it.
   *
   * @returns {MapId} The map.
   */
  readonly describeMap: () => MapId;
  /**
   * Describes the figures of the players as they are shown.
   *
   * @returns {FigureView[]} How each is shown.
   */
  readonly describeFigures: () => FigureView[];
  /**
   * Describes the figures of the monsters as they are shown.
   *
   * @returns {MonsterView[]} How each is shown.
   */
  readonly describeMonsters: () => MonsterView[];
  /**
   * Describes the items as they are shown.
   *
   * @returns {ItemsView} What is shown of the items.
   */
  readonly describeItems: () => ItemsView;
  /**
   * Tells which containers of the cave are shown open.
   *
   * @returns {boolean[]} Whether each container is shown open, by its
   *   number.
   */
  readonly describeContainers: () => boolean[];
  /**
   * Lists the players as the latest snapshot tells them.
   *
   * @returns {readonly PlayerState[]} The players, or none without a
   *   snapshot.
   */
  readonly listLatestPlayers: () => readonly PlayerState[];
  /**
   * Lists the monsters as the latest snapshot tells them.
   *
   * @returns {readonly MonsterState[]} The monsters, or none without a
   *   snapshot.
   */
  readonly listLatestMonsters: () => readonly MonsterState[];
  /**
   * Lists the hits shown.
   *
   * @returns {HitEvent[]} The hits.
   */
  readonly listShownHits: () => HitEvent[];
  /**
   * Lists the healing events shown.
   *
   * @returns {HealEvent[]} The healing events.
   */
  readonly listShownHeals: () => HealEvent[];
  /**
   * Describes the bubble of what a villager says, as it is shown.
   *
   * @returns {SpeechView | null} The bubble, or `null` while none is shown.
   */
  readonly describeSpeech: () => SpeechView | null;
  /**
   * Describes the bubbles of what the players say, as they are shown.
   *
   * @returns {SaidView[]} The bubbles.
   */
  readonly listSaid: () => SaidView[];
  /**
   * Describes the box of the chat.
   *
   * @returns {ChatView} The box.
   */
  readonly describeChat: () => ChatView;
  /**
   * Describes the dialogue box as it is shown.
   *
   * @returns {DialogueShown | null} What it shows, or `null` while it is
   *   closed.
   */
  readonly describeDialogue: () => DialogueShown | null;
  /**
   * Describes Toby as he is shown.
   *
   * @returns {TobyView | null} Toby, or `null` while he is not shown.
   */
  readonly describeToby: () => TobyView | null;
  /**
   * Describes the pitchfork of Martha as it is shown.
   *
   * @returns {PitchforkView} The pitchfork.
   */
  readonly describePitchfork: () => PitchforkView;
  /**
   * Describes the radar as it is shown.
   *
   * @returns {RadarDescription} The radar.
   */
  readonly describeRadar: () => RadarDescription;
  /**
   * Tells the time of day, as the world tells it and as the page shows it.
   *
   * @returns {TimeOfDayView} The time of day.
   */
  readonly describeTimeOfDay: () => TimeOfDayView;
  /**
   * Describes what the settings panel reads out.
   *
   * @returns {PanelView} What it reads out.
   */
  readonly describePanel: () => PanelView;
  /**
   * Has the page speak a language, as choosing it in the settings menu
   * does, wherever the page is, with whatever is open on it.
   *
   * @param {string} name - The name of the language, in the language
   *   itself.
   * @returns {Promise<string>} A promise of the name of the language the
   *   page speaks once it speaks the one chosen, or once it cannot.
   */
  readonly chooseLanguage: (name: string) => Promise<string>;
}

declare global {
  // The window of the page, with the debug hook of the client.  A line
  // comment, not JSDoc, so the comment in lib.dom.d.ts stays the only one.
  interface Window {
    /**
     * What the page lays out for looking at, or `undefined` before it has
     * laid it out.
     */
    readonly clovervale?: DebugHook;
  }
}

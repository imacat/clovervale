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
 * @module client/debug/player-readout Telling the owner what is synchronized.
 */

import {
  MONSTER_KINDS,
  PLAYER_HEALTH,
  findDayPhase,
} from '@clovervale/shared';
import type {
  GroundVector,
  MonsterState,
  PlayerState,
  SlashJudgment,
} from '@clovervale/shared';

import type { PlayersView } from '../netcode/snapshot-timeline.ts';
import type { Translator } from '../words/translator.ts';

/** What the owner reads about the player of the page and the snapshots. */
export interface PlayerReadout {
  /** The identifier and the appearance of the player of the page. */
  readonly player: string;
  /** The number of players in the latest snapshot. */
  readonly players: string;
  /** The position of the player of the page in the latest snapshot. */
  readonly position: string;
  /** The yaw of the player of the page in the latest snapshot. */
  readonly yaw: string;
  /** What the player of the page is doing in the latest snapshot. */
  readonly action: string;
  /**
   * The health of the player of the page in the latest snapshot, and
   * whether it is dead.
   */
  readonly health: string;
}

/** What the owner reads about the monster in the latest snapshot. */
export interface MonsterReadout {
  /** What the monster is up to. */
  readonly mode: string;
  /** What the monster is doing. */
  readonly action: string;
  /** The health of the monster. */
  readonly health: string;
  /** The position of the monster. */
  readonly position: string;
}

/** What the owner reads about the player of the page as it is shown. */
export interface DisplayReadout {
  /** The position the player of the page is shown at. */
  readonly drawnAt: string;
  /**
   * How far behind the latest snapshot the players are shown, in time, and
   * how far from where it tells the player of the page is shown, in
   * distance.
   */
  readonly behind: string;
}

/** What the owner reads about the prediction of the player of the page. */
export interface PredictionReadout {
  /** The position the player of the page is predicted to be at. */
  readonly predicted: string;
  /** The number of corrections so far, and the size of the last one. */
  readonly corrections: string;
}

/** What the owner reads about the latest slash of the player of the page. */
export interface SlashReadout {
  /** Whether the slash hit. */
  readonly result: string;
  /** How far back the server judged the slash, in time. */
  readonly judgedBack: string;
}

/** What there is to tell about a prediction. */
export interface PredictionSummary {
  /** Where the player is predicted to be. */
  readonly motion: GroundVector;
  /** The number of times the server has contradicted the prediction. */
  readonly correctionCount: number;
  /**
   * How far the last correction moved the player, in meters, or `null`
   * before the first correction.
   */
  readonly lastCorrection: number | null;
}

/** What stands for a value that is not known yet. */
const UNKNOWN = '–';

/**
 * Describes the player of the page and the latest snapshot, in the
 * language of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {number | null} ownId - The identifier of the player of the page,
 *   or `null` before the server has told it.
 * @param {(readonly PlayerState[]) | null} players - The players in the latest
 *   snapshot, or `null` before the first one.
 * @returns {PlayerReadout} What the owner reads.
 */
export function describeSnapshot(
  translator: Translator,
  ownId: number | null,
  players: readonly PlayerState[] | null,
): PlayerReadout {
  const own: PlayerState | undefined = players?.find(
    (player: PlayerState) => player.id === ownId,
  );
  const id: string = ownId === null ? UNKNOWN : `#${String(ownId)}`;
  const count: string = players === null ? UNKNOWN : String(players.length);
  if (own === undefined) {
    return {
      player: id,
      players: count,
      position: UNKNOWN,
      yaw: UNKNOWN,
      action: UNKNOWN,
      health: UNKNOWN,
    };
  }
  const health = `${String(own.health)} / ${String(PLAYER_HEALTH)}`;
  const appearance = String(own.appearance);
  return {
    player: translator.translate('readout.player', { id, appearance }),
    players: count,
    position: `${formatNumber(own.x, 2)}, ${formatNumber(own.z, 2)}`,
    yaw: `${formatNumber(own.yaw, 1)}°`,
    action: translator.translate(`action.${own.action}`),
    health:
      own.action === 'Die'
        ? translator.translate('readout.dead', { health })
        : health,
  };
}

/**
 * Describes the first monster in the latest snapshot, in the language of
 * the page, with its health against the full health of its kind.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {(readonly MonsterState[]) | null} monsters - The monsters in the
 *   latest snapshot, or `null` before the first one.
 * @returns {MonsterReadout} What the owner reads, which reports the
 *   monster as gone when the snapshot has none.
 */
export function describeMonster(
  translator: Translator,
  monsters: readonly MonsterState[] | null,
): MonsterReadout {
  if (monsters === null) {
    return {
      mode: UNKNOWN,
      action: UNKNOWN,
      health: UNKNOWN,
      position: UNKNOWN,
    };
  }
  const [monster] = monsters;
  if (monster === undefined) {
    return {
      mode: translator.translate('monster.gone'),
      action: UNKNOWN,
      health: UNKNOWN,
      position: UNKNOWN,
    };
  }
  const full: number = MONSTER_KINDS[monster.kind].health;
  return {
    mode: translator.translate(`monsterMode.${monster.mode}`),
    action: translator.translate(`monsterAction.${monster.action}`),
    health: `${String(monster.health)} / ${String(full)}`,
    position: `${formatNumber(monster.x, 2)}, ${formatNumber(monster.z, 2)}`,
  };
}

/**
 * Describes the player of the page as it is shown, against the latest
 * snapshot.
 *
 * @param {number | null} ownId - The identifier of the player of the page,
 *   or `null` before the server has told it.
 * @param {(readonly PlayerState[]) | null} players - The players in the latest
 *   snapshot, or `null` before the first one.
 * @param {PlayersView} view - The players as they are shown.
 * @returns {DisplayReadout} What the owner reads.
 */
export function describeDisplay(
  ownId: number | null,
  players: readonly PlayerState[] | null,
  view: PlayersView,
): DisplayReadout {
  if (players === null) {
    return { drawnAt: UNKNOWN, behind: UNKNOWN };
  }
  const isOwn = (player: PlayerState): boolean => player.id === ownId;
  const latest: PlayerState | undefined = players.find(isOwn);
  const drawn: PlayerState | undefined = view.players.find(isOwn);
  const time = `${formatNumber(view.lag, 0)} ms`;
  if (drawn === undefined) {
    return { drawnAt: UNKNOWN, behind: time };
  }
  const drawnAt = `${formatNumber(drawn.x, 2)}, ${formatNumber(drawn.z, 2)}`;
  if (latest === undefined) {
    return { drawnAt, behind: time };
  }
  const distance: number = Math.hypot(latest.x - drawn.x, latest.z - drawn.z);
  return { drawnAt, behind: `${time}, ${formatNumber(distance, 2)} m` };
}

/**
 * Describes the prediction of the player of the page, in the language of
 * the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {PredictionSummary | null} prediction - The prediction, or `null`
 *   while there is none.
 * @returns {PredictionReadout} What the owner reads.
 */
export function describePrediction(
  translator: Translator,
  prediction: PredictionSummary | null,
): PredictionReadout {
  if (prediction === null) {
    return { predicted: UNKNOWN, corrections: UNKNOWN };
  }
  const { motion, correctionCount, lastCorrection } = prediction;
  const x: string = formatNumber(motion.x, 2);
  const predicted = `${x}, ${formatNumber(motion.z, 2)}`;
  const count = String(correctionCount);
  if (lastCorrection === null) {
    return { predicted, corrections: count };
  }
  const size: string = formatNumber(lastCorrection, 2);
  return {
    predicted,
    corrections: translator.translate('readout.corrections', { count, size }),
  };
}

/**
 * Describes the latest slash of the player of the page, as the server
 * judged it, in the language of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {SlashJudgment | null} slash - How the slash was judged, or
 *   `null` before the first slash.
 * @returns {SlashReadout} What the owner reads.
 */
export function describeSlash(
  translator: Translator,
  slash: SlashJudgment | null,
): SlashReadout {
  if (slash === null) {
    return { result: UNKNOWN, judgedBack: UNKNOWN };
  }
  return {
    result: translator.translate(slash.isHit ? 'slash.hit' : 'slash.missed'),
    judgedBack: `${formatNumber(slash.rewind, 0)} ms`,
  };
}

/**
 * Formats a number with a fixed number of decimal places.
 *
 * @param {number} value - The number.
 * @param {number} places - The number of decimal places.
 * @returns {string} The number, without a sign if it rounds to zero.
 */
function formatNumber(value: number, places: number): string {
  const scale: number = 10 ** places;
  return (Math.round(value * scale) / scale + 0).toFixed(places);
}

/**
 * Describes the time of day, in the language of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {number | null} time - The time of day, from 0 up to 1, or `null`
 *   before it is known.
 * @returns {string} The time on a 24-hour clock, to the minute it has
 *   reached, and the part of the day it falls in, or a dash (`–`) if the
 *   time is not known.
 */
export function describeTimeOfDay(
  translator: Translator,
  time: number | null,
): string {
  if (time === null) {
    return UNKNOWN;
  }
  // A time on the minute must not round down to the minute before.
  const minutes: number = Math.min(
    Math.floor(time * 24 * 60 + 1e-6),
    24 * 60 - 1,
  );
  const clock: string = [Math.floor(minutes / 60), minutes % 60]
    .map((part: number) => String(part).padStart(2, '0'))
    .join(':');
  const phase: string = translator.translate(
    `dayPhase.${findDayPhase(time).phase}`,
  );
  return translator.translate('readout.timeOfDay', { time: clock, phase });
}

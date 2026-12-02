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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/app/input-sender What the player of the page sends the
 *   game server: its inputs, the lines it says, and what the space bar has it
 *   do.
 */

import { createInteractMessage } from '@clovervale/shared';
import type {
  ClientMessage,
  MapId,
  MonsterState,
  PlayerInput,
  PlayerMotion,
  StampedInput,
} from '@clovervale/shared';

import type { ClientSettings } from '../debug/settings.ts';
import { chooseSpaceInput } from '../input/player-input.ts';
import { findSpaceAction } from '../input/space-action.ts';
import type { SpaceAction } from '../input/space-action.ts';
import type { OwnPlayer } from '../netcode/own-player.ts';
import type { PlayerRecord } from '../netcode/player-record.ts';
import type { PlayerPrediction } from '../netcode/prediction.ts';
import type { ServerLink } from '../netcode/server-link.ts';
import type { FrameInput } from './frame-presenter.ts';
import type { PlayHooks } from './play-controls.ts';

/**
 * What the inputs of the player of the page read of what stands wherever
 * the player is.
 */
export interface SenderStage {
  /** The map the player of the page is in, as the page shows it. */
  readonly map: MapId;
  /** The monsters in the latest snapshot, or `null` before the first one. */
  readonly latestMonsters: readonly MonsterState[] | null;
  /**
   * Tells the time on the clock of the server at which the players and the
   * monsters were as the page shows them at a time.
   *
   * @param {number} now - The time of the page, in milliseconds, which is
   *   no earlier than at the last reading.
   * @param {number | null} delay - How long ago the page shows them, in
   *   milliseconds, or `null` if it shows them exactly as the latest
   *   snapshot tells them.
   * @returns {number | null} The time, in milliseconds, or `null` before
   *   the first snapshot.
   */
  findViewTime(now: number, delay: number | null): number | null;
}

/** What the inputs of the player of the page are sent with. */
export interface SenderParts {
  /** The settings the client runs by. */
  readonly settings: Pick<ClientSettings, 'compensation' | 'interpolation'>;
  /** What the server has told the page of its player and of the world. */
  readonly record: Pick<
    PlayerRecord,
    'playerId' | 'inventory' | 'findWorldItems'
  >;
  /** The player of the page as the page draws it. */
  readonly ownPlayer: Pick<OwnPlayer, 'prediction'>;
  /** The connection to the game server. */
  readonly link: Pick<ServerLink, 'isOpen' | 'send' | 'say' | 'sendDueSay'>;
  /** What stands wherever the player of the page is. */
  readonly stage: SenderStage;
}

/** What the controls of play have the player of the page send. */
export type SentHooks = Pick<
  PlayHooks,
  'sendInput' | 'sayLine' | 'findSpaceInput'
>;

/**
 * What the player of the page sends the game server: its inputs, as
 * predicted, the lines it says, and what the space bar has it do.
 */
export class InputSender implements FrameInput, SentHooks {
  /** What the inputs are sent with. */
  readonly #parts: SenderParts;

  /**
   * Takes what the inputs are sent with.
   *
   * @param {SenderParts} parts - What the inputs are sent with.
   */
  constructor(parts: SenderParts) {
    this.#parts = parts;
  }

  /**
   * Gives the player of the page an input, which the prediction shows from
   * now on and which is sent to the server, if the server has told the
   * page of the player and the connection is still open.
   *
   * An interaction names the time of the server at which the world was as
   * the page shows it at the step the interaction shows from, for the
   * server to judge it on, if the settings have it so.
   *
   * @param {PlayerInput} input - The input.
   * @returns {boolean} Whether the player was given the input.
   */
  sendInput(input: PlayerInput): boolean {
    const { settings, ownPlayer, link, stage } = this.#parts;
    const prediction: PlayerPrediction | null = ownPlayer.prediction;
    if (prediction === null || !link.isOpen) {
      return false;
    }
    const stamped: StampedInput = prediction.issueInput(
      input,
      performance.now(),
    );
    let message: ClientMessage = stamped;
    if (stamped.type === 'interact' && settings.compensation.isEnabled) {
      const { isEnabled, delay } = settings.interpolation;
      const viewTime: number | null = stage.findViewTime(
        prediction.inputStepTime,
        isEnabled ? delay : null,
      );
      message = createInteractMessage(stamped, viewTime);
    }
    link.send(message);
    return true;
  }

  /**
   * Has the player of the page say a line to the players nearby, if the
   * connection is open, as {@link ServerLink.say} tells.  Who hears it is
   * for the server to decide, and it shows above the player once the
   * server tells of it.
   *
   * @param {string} line - The line.
   */
  sayLine(line: string): void {
    const { record, link } = this.#parts;
    if (record.playerId !== null && link.isOpen) {
      link.say(line);
    }
  }

  /**
   * Sends the server the next line the player of the page is yet to say,
   * if its turn has come, as {@link ServerLink.sendDueSay} tells.
   */
  sendDueSay(): void {
    this.#parts.link.sendDueSay();
  }

  /**
   * Finds what the space bar has the player of the page do now: what the
   * prompt tells it picks, as the page knows it now.
   *
   * @returns {PlayerInput | null} The input, or `null` while there is no
   *   prediction or the player is dead, when it is not to interact.
   */
  findSpaceInput(): PlayerInput | null {
    const prediction: PlayerPrediction | null =
      this.#parts.ownPlayer.prediction;
    if (prediction === null || prediction.motion.action === 'Die') {
      return null;
    }
    const step: number = prediction.readNextStep(performance.now());
    return chooseSpaceInput(this.findSpaceAction(prediction.motion, step));
  }

  /**
   * Finds what the space bar would have the player of the page do, as the
   * page knows the world and what the player carries now.
   *
   * @param {PlayerMotion} motion - The motion of the player as predicted.
   * @param {number} step - The step an interaction would start at.
   * @returns {SpaceAction} What the space bar would have it do.
   */
  findSpaceAction(motion: PlayerMotion, step: number): SpaceAction {
    const { record, stage } = this.#parts;
    return findSpaceAction({
      motion,
      step,
      world: record.findWorldItems(step),
      inventory: record.inventory ?? [],
      map: stage.map,
      monsters: stage.latestMonsters ?? [],
    });
  }
}

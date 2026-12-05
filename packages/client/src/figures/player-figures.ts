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
 * @module client/figures/player-figures Showing the players in the village.
 */

import type { AnimationClip, Object3D } from 'three';

import { PLAYER_HEALTH } from '@clovervale/shared';
import type { PlayerState } from '@clovervale/shared';

import { Actor } from './actor.ts';
import type { FigureFrame, FigureSet, RadarMark } from './figure-set.ts';
import { HealthBar } from './health-bar.ts';

/** The color of the health bars of the players. */
const HEALTH_COLOR = '#4fd04a';

/** A model to show a player with. */
export interface Figure {
  /** The root of the model, which no other player is shown with. */
  readonly root: Object3D;
  /** The animation clips of the model. */
  readonly clips: readonly AnimationClip[];
}

/**
 * Makes the model to show a player with.
 *
 * @param {number} appearance - The number of the appearance of the player.
 * @returns {Figure | null} The model, or `null` if there is none to show the
 *   appearance with for now.
 */
export type FigureSource = (appearance: number) => Figure | null;

/** A player as it is shown. */
export interface FigureView {
  /** The identifier of the player. */
  readonly id: number;
  /** The number of the appearance the player is shown with. */
  readonly appearance: number;
  /** The position along the X axis, in meters. */
  readonly x: number;
  /** The position along the Z axis, in meters. */
  readonly z: number;
  /** The turn around the Y axis from facing +Z toward +X, in degrees. */
  readonly yaw: number;
  /** The name of the clip the player plays, or `null` if it has none. */
  readonly clip: string | null;
  /** How much of the health bar of the player is filled, from 0 to 1. */
  readonly health: number;
}

/** A player that is shown. */
interface ShownPlayer {
  /** The number of the appearance the player is shown with. */
  readonly appearance: number;
  /** The root of the model of the player. */
  readonly root: Object3D;
  /** The model of the player, playing its clips. */
  readonly actor: Actor;
  /** The health bar above the player. */
  readonly bar: HealthBar;
  /** The action count of the action the model is playing the clip of. */
  actionCount: number;
}

/** The players, shown exactly as they are told from moment to moment. */
export class PlayerFigures implements FigureSet {
  readonly #parent: Object3D;
  readonly #createFigure: FigureSource;
  readonly #shown = new Map<number, ShownPlayer>();

  /**
   * Starts without players.
   *
   * @param {Object3D} parent - What the models of the players are added to.
   * @param {FigureSource} createFigure - Makes the model to show a player
   *   with.
   */
  constructor(parent: Object3D, createFigure: FigureSource) {
    this.#parent = parent;
    this.#createFigure = createFigure;
  }

  /**
   * Shows the players of a frame, and no others.
   *
   * Each player stands where its state tells, facing the way it tells, in
   * the model of the appearance it tells, which is changed for another as
   * its appearance changes.  It plays the clip of the action it tells,
   * which starts over whenever the action count of the player changes, with
   * a health bar above it that shows its health.  A player without a model
   * to show it with is left out.
   *
   * @param {FigureFrame} frame - How things are shown at the frame, with the
   *   players as they are to be shown, whether a snapshot tells them so or
   *   they lie between two.
   */
  show(frame: FigureFrame): void {
    const { players } = frame.view;
    const ids = new Set<number>(
      players.map((player: PlayerState) => player.id),
    );
    for (const [id, shown] of this.#shown) {
      if (!ids.has(id)) {
        this.#parent.remove(shown.root);
        this.#shown.delete(id);
      }
    }
    for (const player of players) {
      const shown: ShownPlayer | null = this.#showLook(player);
      if (shown === null) {
        continue;
      }
      shown.root.position.set(player.x, 0, player.z);
      shown.root.rotation.y = (player.yaw * Math.PI) / 180;
      shown.bar.show(player.health, PLAYER_HEALTH);
      if (shown.actionCount !== player.actionCount) {
        shown.actionCount = player.actionCount;
        shown.actor.play(player.action);
      }
    }
  }

  /**
   * Moves the animations of the players forward in time.
   *
   * @param {number} seconds - The time that has passed, in seconds.
   */
  update(seconds: number): void {
    for (const shown of this.#shown.values()) {
      shown.actor.update(seconds);
    }
  }

  /** Takes every player away, as the player of the page leaves its map. */
  clear(): void {
    for (const shown of this.#shown.values()) {
      this.#parent.remove(shown.root);
    }
    this.#shown.clear();
  }

  /**
   * Lists the marks of the players shown on the radar, each where it is
   * shown, as a friendly player, but for the player of the page.
   *
   * @param {FigureFrame} frame - How things are shown at the frame.
   * @returns {readonly RadarMark[]} The marks of the other players.
   */
  listRadarMarks(frame: FigureFrame): readonly RadarMark[] {
    return [...this.#shown]
      .filter(([id]: [number, ShownPlayer]) => id !== frame.ownId)
      .map(([id, shown]: [number, ShownPlayer]): RadarMark => ({
        id: `player:${String(id)}`,
        x: shown.root.position.x,
        z: shown.root.position.z,
        type: 'player',
        status: 'friendly',
      }));
  }

  /**
   * Finds the model a player is shown with.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Object3D | null} The root of the model, where the player
   *   stands, or `null` if the player is not shown.
   */
  findFigure(id: number): Object3D | null {
    return this.#shown.get(id)?.root ?? null;
  }

  /**
   * Describes the players as they are shown now.
   *
   * @returns {FigureView[]} The players, in the order they were first shown.
   */
  describeFigures(): FigureView[] {
    return [...this.#shown].map(([id, shown]: [number, ShownPlayer]) => ({
      id,
      appearance: shown.appearance,
      x: shown.root.position.x,
      z: shown.root.position.z,
      yaw: (shown.root.rotation.y * 180) / Math.PI,
      clip: shown.actor.clipName,
      health: shown.bar.fraction,
    }));
  }

  /**
   * Shows a player with the model of its appearance: the one it is shown
   * with if it is of that appearance, or else a model of that appearance
   * in place of any other, in its place among the players shown, playing
   * the clip of its action.
   *
   * @param {PlayerState} player - The player.
   * @returns {ShownPlayer | null} The player as shown, or `null` if there is
   *   no model to show it with.
   */
  #showLook(player: PlayerState): ShownPlayer | null {
    const shown: ShownPlayer | undefined = this.#shown.get(player.id);
    if (shown?.appearance === player.appearance) {
      return shown;
    }
    if (shown !== undefined) {
      this.#parent.remove(shown.root);
    }
    const added: ShownPlayer | null = this.#addPlayer(player);
    if (added === null) {
      this.#shown.delete(player.id);
    }
    return added;
  }

  /**
   * Starts showing a player, playing the clip of its action.
   *
   * @param {PlayerState} player - The player.
   * @returns {ShownPlayer | null} The player as shown, or `null` if there is
   *   no model to show it with.
   */
  #addPlayer(player: PlayerState): ShownPlayer | null {
    const figure: Figure | null = this.#createFigure(player.appearance);
    if (figure === null) {
      return null;
    }
    const shown: ShownPlayer = {
      appearance: player.appearance,
      root: figure.root,
      actor: new Actor(figure.root, figure.clips),
      bar: new HealthBar(figure.root, HEALTH_COLOR),
      actionCount: player.actionCount,
    };
    shown.actor.play(player.action);
    this.#parent.add(figure.root);
    this.#shown.set(player.id, shown);
    return shown;
  }
}

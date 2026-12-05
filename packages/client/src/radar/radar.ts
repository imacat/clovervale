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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/3
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/radar/radar The radar: a small live map of the ground around
 *   the player of the page, with the figures on it, which the person at the
 *   page shows and hides.
 */

import type { Scene, WebGLRenderer } from 'three';

import { WORLD_MAPS } from '@clovervale/shared';
import type { GroundVector, MapId } from '@clovervale/shared';

import type { RadarMark } from '../figures/figure-set.ts';
import type { Translator } from '../words/translator.ts';
import { drawRadarBase } from './radar-base.ts';
import type { RadarBase } from './radar-base.ts';
import { RadarMarks, findArrowTurn } from './radar-plot.ts';
import type { PlottedMark } from './radar-plot.ts';
import { createRadarView } from './radar-view.ts';
import type { RadarView } from './radar-view.ts';

/** What the radar shows at a frame. */
export interface RadarFrame {
  /** The map the page shows. */
  readonly map: MapId;
  /**
   * Where the player of the page is shown, and the way it faces, as the
   * turn around the Y axis from facing +Z toward +X, in degrees, or `null`
   * while it is not shown.
   */
  readonly own: (GroundVector & { readonly yaw: number }) | null;
  /** What the camera looks at, the middle while the player is not shown. */
  readonly focus: GroundVector;
  /**
   * The way the camera looks along the ground, as the turn around the Y
   * axis from +Z toward +X, in degrees.
   */
  readonly heading: number;
  /** The marks of the figures shown. */
  readonly marks: readonly RadarMark[];
  /**
   * How bright the map looks in its light, from 0 for black up to 1, as
   * its scene tells.
   */
  readonly lightLevel: number;
}

/** The radar, as it is shown, for looking at. */
export interface RadarDescription {
  /** Whether the radar is shown. */
  readonly isOpen: boolean;
  /** The marks it draws, none while it is hidden. */
  readonly marks: readonly PlottedMark[];
}

/**
 * The radar of the page: hidden until the person at the page shows it,
 * and then shown until hidden again, as long as the page stays loaded,
 * through every change of map and of connection.  It never holds play.
 * At every frame, shown or not, it follows the marks of the figures, as
 * {@link RadarMarks} tells, so that it tells a hostile figure coming onto
 * it from one already there, and, while it is shown, draws them as
 * {@link createRadarView} tells.  Its base, in each map, is drawn once, as
 * {@link drawRadarBase} tells, once the scenes of the maps have their
 * models.
 */
export class Radar {
  /** The radar as the page shows it. */
  readonly #view: RadarView;
  /** The marks drawn from frame to frame. */
  readonly #marks = new RadarMarks();
  /** The base of each map, once drawn. */
  readonly #bases = new Map<MapId, RadarBase>();
  /** Whether the radar is shown. */
  #isOpen = false;
  /** The map of the last frame, or `null` before the first. */
  #map: MapId | null = null;
  /** The marks drawn at the last frame. */
  #plotted: readonly PlottedMark[] = [];

  /**
   * Adds the radar to the page, hidden, without its bases.
   *
   * @param {HTMLElement} parent - What the radar is added to.
   * @param {Translator} translator - The translator of the text of the
   *   page.
   */
  constructor(parent: HTMLElement, translator: Translator) {
    this.#view = createRadarView(parent, translator);
  }

  /**
   * Whether the radar is shown.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /**
   * Shows the radar if it is hidden, and hides it if it is shown, from the
   * next frame on.
   */
  toggle(): void {
    this.#isOpen = !this.#isOpen;
    if (!this.#isOpen) {
      this.#view.show(null);
    }
  }

  /**
   * Draws the base of the radar of every map, from what stands in its
   * scene now, as {@link drawRadarBase} tells.
   *
   * @param {WebGLRenderer} renderer - What draws the scenes.
   * @param {Readonly<Record<MapId, { readonly scene: Scene }>>} maps - Each
   *   map, with its scene.
   */
  drawBases(
    renderer: WebGLRenderer,
    maps: Readonly<Record<MapId, { readonly scene: Scene }>>,
  ): void {
    for (const map of Object.values(WORLD_MAPS)) {
      this.#bases.set(
        map.id,
        drawRadarBase(renderer, maps[map.id].scene, map.terrain),
      );
    }
  }

  /**
   * Shows the radar as things are at a frame: its middle where the player
   * of the page is shown, or what the camera looks at while it is not, and
   * the marks of the surrounding figures.  A change of map has every mark
   * come on afresh.
   *
   * @param {RadarFrame} frame - What the radar shows at the frame.
   * @param {number} seconds - The time since the last frame, in seconds.
   */
  show(frame: RadarFrame, seconds: number): void {
    if (frame.map !== this.#map) {
      this.#map = frame.map;
      this.#marks.forget();
    }
    const middle: GroundVector = frame.own ?? frame.focus;
    this.#plotted = this.#marks.plot(
      frame.marks,
      middle,
      frame.heading,
      seconds,
    );
    if (!this.#isOpen) {
      return;
    }
    this.#view.show({
      base: this.#bases.get(frame.map) ?? null,
      middle,
      heading: frame.heading,
      arrowTurn:
        frame.own === null
          ? null
          : findArrowTurn(frame.own.yaw, frame.heading),
      marks: this.#plotted,
      lightLevel: frame.lightLevel,
    });
  }

  /**
   * Describes the radar as it is shown, for looking at.
   *
   * @returns {RadarDescription} The radar.
   */
  describe(): RadarDescription {
    return {
      isOpen: this.#isOpen,
      marks: this.#isOpen ? this.#plotted : [],
    };
  }
}

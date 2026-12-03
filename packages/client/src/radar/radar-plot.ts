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
 * @module client/radar/radar-plot Where the ground around the player of the
 *   page falls on the radar, which turns with the camera, and how the marks
 *   on it are drawn from frame to frame.
 */

import type { GroundVector } from '@clovervale/shared';

import type {
  RadarMark,
  RadarMarkStatus,
  RadarMarkType,
} from '../figures/figure-set.ts';

/** How far the radar reaches around the player of the page, in meters. */
export const RADAR_RANGE = 20;

/** How long a hostile mark flashes once it comes onto the radar, in seconds. */
export const FLASH_DURATION = 0.8;

/**
 * A point on the radar, as a share of its radius from its middle: across
 * to the right, and down, so that the way the camera looks is up.  The
 * radar shows the points no farther than 1 from its middle.
 */
export interface RadarPoint {
  /** How far to the right, as a share of the radius. */
  readonly x: number;
  /** How far down, as a share of the radius. */
  readonly y: number;
}

/** The shape a mark is drawn in. */
export type MarkShape = 'circle' | 'triangle' | 'square';

/** The color a mark is drawn in. */
export type MarkColor = 'white' | 'blue' | 'red' | 'gray';

/** How a mark is drawn. */
export interface MarkLook {
  /** The shape it is drawn in. */
  readonly shape: MarkShape;
  /** The color it is drawn in. */
  readonly color: MarkColor;
}

/** A mark as the radar draws it. */
export interface PlottedMark {
  /** Who the figure is, as its mark tells. */
  readonly id: string;
  /** Where the mark is drawn. */
  readonly point: RadarPoint;
  /** What the figure is. */
  readonly type: RadarMarkType;
  /** How the figure stands toward the player of the page. */
  readonly status: RadarMarkStatus;
  /** The shape the mark is drawn in. */
  readonly shape: MarkShape;
  /** The color the mark is drawn in. */
  readonly color: MarkColor;
  /**
   * How far the mark has flashed, from 0 as it starts to 1 as it ends, or
   * `null` while it does not flash.
   */
  readonly flash: number | null;
}

/**
 * How a mark of each type is drawn as its figure stands toward the player
 * of the page: another player as a white square; a villager as a blue
 * circle, a red triangle while hostile, and a gray circle once defeated;
 * and a beast as a triangle, blue, red while hostile, and gray once
 * defeated.
 */
const MARK_LOOKS: Readonly<
  Record<RadarMarkType, Readonly<Record<RadarMarkStatus, MarkLook>>>
> = {
  player: {
    friendly: { shape: 'square', color: 'white' },
    hostile: { shape: 'square', color: 'white' },
    defeated: { shape: 'square', color: 'white' },
  },
  villager: {
    friendly: { shape: 'circle', color: 'blue' },
    hostile: { shape: 'triangle', color: 'red' },
    defeated: { shape: 'circle', color: 'gray' },
  },
  beast: {
    friendly: { shape: 'triangle', color: 'blue' },
    hostile: { shape: 'triangle', color: 'red' },
    defeated: { shape: 'triangle', color: 'gray' },
  },
};

/**
 * Finds where a point on the ground falls on the radar around a middle,
 * with the way the camera looks up.
 *
 * @param {GroundVector} point - The point on the ground.
 * @param {GroundVector} middle - The middle of the radar on the ground,
 *   where the player of the page stands.
 * @param {number} heading - The way the camera looks along the ground, as
 *   the turn around the Y axis from +Z toward +X, in degrees.
 * @returns {RadarPoint} Where the point falls, beyond 1 from the middle
 *   if it lies farther than {@link RADAR_RANGE}.
 */
export function plotOnRadar(
  point: GroundVector,
  middle: GroundVector,
  heading: number,
): RadarPoint {
  const turn: number = (heading * Math.PI) / 180;
  const cos: number = Math.cos(turn);
  const sin: number = Math.sin(turn);
  const dx: number = point.x - middle.x;
  const dz: number = point.z - middle.z;
  return {
    x: (-dx * cos + dz * sin) / RADAR_RANGE,
    y: (-dx * sin - dz * cos) / RADAR_RANGE,
  };
}

/**
 * Tells whether the radar shows a point: whether it is no farther than 1
 * from its middle.
 *
 * @param {RadarPoint} point - The point.
 * @returns {boolean} Whether it does.
 */
export function isOnRadar(point: RadarPoint): boolean {
  return point.x * point.x + point.y * point.y <= 1;
}

/**
 * Finds where north lies on the rim of the radar, with the way the camera
 * looks up.  North is toward -Z.
 *
 * @param {number} heading - The way the camera looks along the ground, as
 *   the turn around the Y axis from +Z toward +X, in degrees.
 * @returns {RadarPoint} The point on the rim, 1 from the middle.
 */
export function findNorth(heading: number): RadarPoint {
  const turn: number = (heading * Math.PI) / 180;
  return { x: -Math.sin(turn), y: Math.cos(turn) };
}

/**
 * Finds how far the arrow of the player of the page is turned on the
 * radar, with the way the camera looks up.
 *
 * @param {number} yaw - The way the player faces, as the turn around the Y
 *   axis from facing +Z toward +X, in degrees.
 * @param {number} heading - The way the camera looks along the ground, as
 *   the turn around the Y axis from +Z toward +X, in degrees.
 * @returns {number} The turn of the arrow from pointing up, clockwise, in
 *   degrees.
 */
export function findArrowTurn(yaw: number, heading: number): number {
  return heading - yaw;
}

/**
 * Finds how a mark is drawn: another player as a white square; a villager
 * as a blue circle, a red triangle while hostile, and a gray circle once
 * defeated; and a beast as a triangle, blue, red while hostile, and gray
 * once defeated.
 *
 * @param {RadarMarkType} type - What the figure is.
 * @param {RadarMarkStatus} status - How the figure stands toward the
 *   player of the page.
 * @returns {MarkLook} How the mark is drawn.
 */
export function findMarkLook(
  type: RadarMarkType,
  status: RadarMarkStatus,
): MarkLook {
  return MARK_LOOKS[type][status];
}

/**
 * The marks the radar draws from frame to frame, around the player of the
 * page.  It draws each mark of the figures within {@link RADAR_RANGE}, as
 * {@link findMarkLook} tells.  A hostile mark flashes once, for
 * {@link FLASH_DURATION}, when it comes onto the radar or turns hostile
 * there.  The radar tells the figures apart by the identifiers of their
 * marks, not by where they stand.
 */
export class RadarMarks {
  /**
   * How long each figure marked hostile on the radar at the last frame has
   * been so, in seconds, by the identifier of its mark.
   */
  #hostileTimes: ReadonlyMap<string, number> = new Map();

  /**
   * Plots the marks of a frame on the radar.
   *
   * @param {readonly RadarMark[]} marks - The marks of the figures.
   * @param {GroundVector} middle - The middle of the radar on the ground.
   * @param {number} heading - The way the camera looks along the ground, in
   *   degrees.
   * @param {number} seconds - The time since the last frame, in seconds.
   * @returns {PlottedMark[]} The marks the radar draws, those within its
   *   reach, in the order of the marks given.
   */
  plot(
    marks: readonly RadarMark[],
    middle: GroundVector,
    heading: number,
    seconds: number,
  ): PlottedMark[] {
    const hostileTimes = new Map<string, number>();
    const plotted: PlottedMark[] = [];
    for (const mark of marks) {
      const point: RadarPoint = plotOnRadar(mark, middle, heading);
      if (!isOnRadar(point)) {
        continue;
      }
      let flash: number | null = null;
      if (mark.status === 'hostile') {
        const since: number | undefined = this.#hostileTimes.get(mark.id);
        const time: number = since === undefined ? 0 : since + seconds;
        hostileTimes.set(mark.id, time);
        if (time < FLASH_DURATION) {
          flash = time / FLASH_DURATION;
        }
      }
      const { id, type, status } = mark;
      plotted.push({
        id,
        point,
        type,
        status,
        ...findMarkLook(type, status),
        flash,
      });
    }
    this.#hostileTimes = hostileTimes;
    return plotted;
  }

  /** Forgets the marks drawn, so that every mark comes on afresh. */
  forget(): void {
    this.#hostileTimes = new Map();
  }
}

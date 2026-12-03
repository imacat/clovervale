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

import type { RadarMark, RadarMarkKind } from '../figures/figure-set.ts';

/** How far the radar reaches around the player of the page, in meters. */
export const RADAR_RANGE = 20;

/** How long a hostile mark flashes once it comes onto the radar, in seconds. */
export const FLASH_DURATION = 0.8;

/**
 * How far a mark may move from one frame to the next and still be taken
 * for the same figure, in meters: far more than any figure moves in a
 * frame, and less than two figures side by side usually stand apart.
 */
const SAME_MARK_DISTANCE = 0.75;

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

/** A mark as the radar draws it. */
export interface PlottedMark {
  /** Where the mark is drawn. */
  readonly point: RadarPoint;
  /** How the figure is marked, which tells the color of the mark. */
  readonly kind: RadarMarkKind;
  /** The shape the mark is drawn in. */
  readonly shape: MarkShape;
  /**
   * How far the mark has flashed, from 0 as it starts to 1 as it ends, or
   * `null` while it does not flash.
   */
  readonly flash: number | null;
}

/** The shape a mark of each kind but a defeated one is drawn in. */
const SHAPES: Readonly<
  Record<Exclude<RadarMarkKind, 'defeated'>, MarkShape>
> = {
  player: 'square',
  friendly: 'circle',
  hostile: 'triangle',
};

/**
 * The shape a defeated mark is drawn in when it was not on the radar
 * before it was defeated: that of a hostile one, as a defeated monster
 * most often was.
 */
const DEFEATED_SHAPE: MarkShape = 'triangle';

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

/** A mark within the reach of the radar, and where it falls on it. */
interface ShownMark {
  /** The mark. */
  readonly mark: RadarMark;
  /** Where it falls on the radar. */
  readonly point: RadarPoint;
}

/**
 * Tells whether a mark of the last frame can be taken for a mark.
 *
 * @param {RadarMark} mark - The mark.
 * @param {MarkTrack} track - The mark of the last frame.
 * @returns {boolean} Whether it can.
 */
type TrackTest = (mark: RadarMark, track: MarkTrack) => boolean;

/**
 * Tells whether a mark of the last frame is of the same kind as a mark.
 *
 * @param {RadarMark} mark - The mark.
 * @param {MarkTrack} track - The mark of the last frame.
 * @returns {boolean} Whether it is.
 */
function isSameKind(mark: RadarMark, track: MarkTrack): boolean {
  return mark.kind === track.kind;
}

/**
 * Tells whether a mark of the last frame is of a player for a mark of a
 * player, or of another figure for a mark of another figure.
 *
 * @param {RadarMark} mark - The mark.
 * @param {MarkTrack} track - The mark of the last frame.
 * @returns {boolean} Whether it is.
 */
function isSameSort(mark: RadarMark, track: MarkTrack): boolean {
  return (mark.kind === 'player') === (track.kind === 'player');
}

/**
 * The tests a mark of the last frame is to pass to be taken for a mark,
 * in turn: of the same kind first, and then of a player for a player, and
 * of another figure for another figure.
 */
const TRACK_TESTS: readonly TrackTest[] = [isSameKind, isSameSort];

/** A mark drawn at the last frame, to tell the same figure at the next. */
interface MarkTrack {
  /** Where the figure was shown along the X axis, in meters. */
  readonly x: number;
  /** Where the figure was shown along the Z axis, in meters. */
  readonly z: number;
  /** How the figure was marked. */
  readonly kind: RadarMarkKind;
  /** The shape it was drawn in. */
  readonly shape: MarkShape;
  /**
   * How long it has been hostile on the radar, in seconds, or `null` while
   * it is not hostile.
   */
  readonly hostileTime: number | null;
}

/**
 * The marks the radar draws from frame to frame, around the player of the
 * page: each mark of the figures within {@link RADAR_RANGE}, as its kind
 * tells, a hostile one flashing once, for {@link FLASH_DURATION}, as it
 * comes onto the radar or turns hostile there, and a defeated one in gray
 * in the shape it was drawn in before, or as a hostile one if it was not
 * on the radar then.  The marks carry nothing that tells which figure each
 * is, so a mark is taken for the one of the last frame nearest it, of a
 * player for a player and of another figure for another figure, within
 * how far a figure moves between two frames.
 */
export class RadarMarks {
  /** The marks drawn at the last frame. */
  #tracks: readonly MarkTrack[] = [];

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
    const shown: ShownMark[] = [];
    for (const mark of marks) {
      const point: RadarPoint = plotOnRadar(mark, middle, heading);
      if (isOnRadar(point)) {
        shown.push({ mark, point });
      }
    }
    const before: (MarkTrack | null)[] = this.#matchTracks(
      shown.map((each: ShownMark) => each.mark),
    );
    const tracks: MarkTrack[] = [];
    const plotted: PlottedMark[] = [];
    shown.forEach((each: ShownMark, index: number) => {
      const track: MarkTrack = followTrack(
        each.mark,
        before[index] ?? null,
        seconds,
      );
      const { hostileTime } = track;
      tracks.push(track);
      plotted.push({
        point: each.point,
        kind: each.mark.kind,
        shape: track.shape,
        flash:
          hostileTime !== null && hostileTime < FLASH_DURATION
            ? hostileTime / FLASH_DURATION
            : null,
      });
    });
    this.#tracks = tracks;
    return plotted;
  }

  /** Forgets the marks drawn, so that every mark comes on afresh. */
  forget(): void {
    this.#tracks = [];
  }

  /**
   * Finds the mark of the last frame each mark is taken for: the nearest
   * that passes each of {@link TRACK_TESTS} in turn, each taken for one
   * mark at most.
   *
   * @param {readonly RadarMark[]} marks - The marks.
   * @returns {(MarkTrack | null)[]} The mark of the last frame for each,
   *   or `null` for one that is new.
   */
  #matchTracks(marks: readonly RadarMark[]): (MarkTrack | null)[] {
    const matched: (MarkTrack | null)[] = marks.map(() => null);
    const free = new Set<MarkTrack>(this.#tracks);
    for (const isAlike of TRACK_TESTS) {
      marks.forEach((mark: RadarMark, index: number) => {
        if (matched[index] !== null) {
          return;
        }
        let nearest: MarkTrack | null = null;
        let least: number = SAME_MARK_DISTANCE;
        for (const track of free) {
          const distance: number = Math.hypot(
            track.x - mark.x,
            track.z - mark.z,
          );
          if (isAlike(mark, track) && distance <= least) {
            nearest = track;
            least = distance;
          }
        }
        if (nearest !== null) {
          free.delete(nearest);
          matched[index] = nearest;
        }
      });
    }
    return matched;
  }
}

/**
 * Follows a mark on from the mark of the last frame it is taken for.
 *
 * @param {RadarMark} mark - The mark.
 * @param {MarkTrack | null} before - The mark of the last frame it is
 *   taken for, or `null` if it is new.
 * @param {number} seconds - The time since the last frame, in seconds.
 * @returns {MarkTrack} The mark, as drawn at this frame.
 */
function followTrack(
  mark: RadarMark,
  before: MarkTrack | null,
  seconds: number,
): MarkTrack {
  const { x, z, kind } = mark;
  if (kind === 'defeated') {
    return {
      x,
      z,
      kind,
      shape: before?.shape ?? DEFEATED_SHAPE,
      hostileTime: null,
    };
  }
  let hostileTime: number | null = null;
  if (kind === 'hostile') {
    const since: number | null = before?.hostileTime ?? null;
    hostileTime = since === null ? 0 : since + seconds;
  }
  return { x, z, kind, shape: SHAPES[kind], hostileTime };
}

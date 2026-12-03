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
 * @module client/radar/radar-view The radar as the page shows it: a round
 *   picture of the ground around the player of the page, in the top right
 *   corner of the page.
 */

import type { GroundVector } from '@clovervale/shared';

import type { RadarMarkKind } from '../figures/figure-set.ts';
import type { Translator } from '../words/translator.ts';
import type { RadarBase } from './radar-base.ts';
import { RADAR_RANGE, findNorth, plotOnRadar } from './radar-plot.ts';
import type { MarkShape, PlottedMark, RadarPoint } from './radar-plot.ts';

/** What the radar shows at a frame. */
export interface RadarPicture {
  /** The base of the map shown, or `null` while it has not been drawn. */
  readonly base: RadarBase | null;
  /** The middle of the radar on the ground. */
  readonly middle: GroundVector;
  /**
   * The way the camera looks along the ground, as the turn around the Y
   * axis from +Z toward +X, in degrees, which is up on the radar.
   */
  readonly heading: number;
  /**
   * The turn of the arrow of the player of the page from pointing up,
   * clockwise, in degrees, or `null` while the player is not shown.
   */
  readonly arrowTurn: number | null;
  /** The marks of the figures, as the radar draws them. */
  readonly marks: readonly PlottedMark[];
  /**
   * How bright the map looks in its light, from 0 for black up to 1, which
   * the base is dimmed to.
   */
  readonly lightLevel: number;
}

/** The radar as the page shows it. */
export interface RadarView {
  /**
   * Shows the radar as it is at a frame, or hides it.
   *
   * @param {RadarPicture | null} picture - What it shows, or `null` to
   *   hide it.
   */
  readonly show: (picture: RadarPicture | null) => void;
}

/** The color of the radar where its base has nothing drawn. */
const EMPTY_COLOR = '#1b231b';

/** The color of the rim of the radar. */
const RIM_COLOR = 'rgb(240 244 232 / 70%)';

/** How wide the rim of the radar is, in CSS pixels. */
const RIM_WIDTH = 2;

/** The color of the mark of each kind. */
const MARK_COLORS: Readonly<Record<RadarMarkKind, string>> = {
  player: '#ffffff',
  friendly: '#4d9bff',
  hostile: '#ff4b3e',
  defeated: '#9a9a9a',
};

/** The color of the thin outline around every mark and the arrow. */
const OUTLINE_COLOR = '#141414';

/** The color of the arrow of the player of the page. */
const ARROW_COLOR = '#ffd84a';

/** The size of a mark, as a share of the radius of the radar. */
const MARK_SIZE = 0.055;

/** The size of the arrow, as a share of the radius of the radar. */
const ARROW_SIZE = 0.09;

/**
 * The corners of the arrow of the player of the page, pointing up, with a
 * notch at its tail, in its size.
 */
const ARROW_CORNERS: readonly RadarPoint[] = [
  { x: 0, y: -1 },
  { x: 0.75, y: 0.85 },
  { x: 0, y: 0.4 },
  { x: -0.75, y: 0.85 },
];

/** How far out a flash of a mark spreads, in the size of the mark. */
const FLASH_REACH = 3;

/** The radius of the disk the mark of north stands on, in CSS pixels. */
const NORTH_RADIUS = 8;

/** The color of the disk the mark of north stands on. */
const NORTH_DISK_COLOR = 'rgb(0 0 0 / 70%)';

/** The color of the mark of north. */
const NORTH_COLOR = '#f0f4e8';

/**
 * Traces a mark of a shape, around a point.
 *
 * @param {CanvasRenderingContext2D} context - What the radar is drawn
 *   with.
 * @param {MarkShape} shape - The shape.
 * @param {number} x - The point across, in pixels.
 * @param {number} y - The point down, in pixels.
 * @param {number} size - The size of the mark, in pixels.
 */
function traceShape(
  context: CanvasRenderingContext2D,
  shape: MarkShape,
  x: number,
  y: number,
  size: number,
): void {
  context.beginPath();
  if (shape === 'circle') {
    context.arc(x, y, size, 0, 2 * Math.PI);
  } else if (shape === 'square') {
    context.rect(x - 0.85 * size, y - 0.85 * size, 1.7 * size, 1.7 * size);
  } else {
    context.moveTo(x, y - 1.25 * size);
    context.lineTo(x + 1.1 * size, y + 0.8 * size);
    context.lineTo(x - 1.1 * size, y + 0.8 * size);
    context.closePath();
  }
}

/**
 * Draws a mark, filled in its color with a thin dark outline, and, while
 * it flashes, a ring that spreads out from it and fades.
 *
 * @param {CanvasRenderingContext2D} context - What the radar is drawn
 *   with.
 * @param {PlottedMark} mark - The mark.
 * @param {number} middle - The middle of the radar, across and down, in
 *   pixels.
 * @param {number} radius - The radius of the radar, in pixels.
 * @param {number} ratio - How many pixels a CSS pixel takes.
 */
function drawMark(
  context: CanvasRenderingContext2D,
  mark: PlottedMark,
  middle: number,
  radius: number,
  ratio: number,
): void {
  const x: number = middle + mark.point.x * radius;
  const y: number = middle + mark.point.y * radius;
  const size: number = Math.max(MARK_SIZE * radius, 3.5 * ratio);
  const color: string = MARK_COLORS[mark.kind];
  if (mark.flash !== null) {
    context.beginPath();
    context.arc(
      x,
      y,
      size * (1 + (FLASH_REACH - 1) * mark.flash),
      0,
      2 * Math.PI,
    );
    context.globalAlpha = 1 - mark.flash;
    context.strokeStyle = color;
    context.lineWidth = 2 * ratio;
    context.stroke();
    context.globalAlpha = 1;
  }
  traceShape(context, mark.shape, x, y, size);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = OUTLINE_COLOR;
  context.lineWidth = ratio;
  context.stroke();
}

/**
 * Draws the arrow of the player of the page in the middle of the radar.
 *
 * @param {CanvasRenderingContext2D} context - What the radar is drawn
 *   with.
 * @param {number} turn - The turn of the arrow from pointing up,
 *   clockwise, in degrees.
 * @param {number} middle - The middle of the radar, across and down, in
 *   pixels.
 * @param {number} radius - The radius of the radar, in pixels.
 * @param {number} ratio - How many pixels a CSS pixel takes.
 */
function drawArrow(
  context: CanvasRenderingContext2D,
  turn: number,
  middle: number,
  radius: number,
  ratio: number,
): void {
  const size: number = Math.max(ARROW_SIZE * radius, 6 * ratio);
  const angle: number = (turn * Math.PI) / 180;
  const cos: number = Math.cos(angle);
  const sin: number = Math.sin(angle);
  context.beginPath();
  for (const corner of ARROW_CORNERS) {
    context.lineTo(
      middle + (corner.x * cos - corner.y * sin) * size,
      middle + (corner.x * sin + corner.y * cos) * size,
    );
  }
  context.closePath();
  context.fillStyle = ARROW_COLOR;
  context.fill();
  context.strokeStyle = OUTLINE_COLOR;
  context.lineWidth = ratio;
  context.stroke();
}

/**
 * Draws the base of the radar around its middle, turned with the camera.
 *
 * @param {CanvasRenderingContext2D} context - What the radar is drawn
 *   with.
 * @param {RadarBase} base - The base.
 * @param {RadarPicture} picture - What the radar shows.
 * @param {number} middle - The middle of the radar, across and down, in
 *   pixels.
 * @param {number} radius - The radius of the radar, in pixels.
 */
function drawBase(
  context: CanvasRenderingContext2D,
  base: RadarBase,
  picture: RadarPicture,
  middle: number,
  radius: number,
): void {
  const { area, pixelsPerMeter } = base;
  const scale: number = radius / (RADAR_RANGE * pixelsPerMeter);
  const turn: number = (picture.heading * Math.PI) / 180;
  const cos: number = Math.cos(turn);
  const sin: number = Math.sin(turn);
  const corner: RadarPoint = plotOnRadar(
    { x: area.west, z: area.north },
    picture.middle,
    picture.heading,
  );
  // The rows of the base run east, and its columns south, which the radar
  // turns as it turns the ground.
  context.setTransform(
    -cos * scale,
    -sin * scale,
    sin * scale,
    -cos * scale,
    middle + corner.x * radius,
    middle + corner.y * radius,
  );
  context.drawImage(base.picture, 0, 0);
  context.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * Draws the mark of north on the rim of the radar.
 *
 * @param {CanvasRenderingContext2D} context - What the radar is drawn
 *   with.
 * @param {string} label - What north is marked with.
 * @param {number} heading - The way the camera looks along the ground, in
 *   degrees.
 * @param {number} middle - The middle of the radar, across and down, in
 *   pixels.
 * @param {number} radius - The radius of the radar, in pixels.
 * @param {number} ratio - How many pixels a CSS pixel takes.
 */
function drawNorth(
  context: CanvasRenderingContext2D,
  label: string,
  heading: number,
  middle: number,
  radius: number,
  ratio: number,
): void {
  const north: RadarPoint = findNorth(heading);
  const disk: number = NORTH_RADIUS * ratio;
  const x: number = middle + north.x * (radius - disk);
  const y: number = middle + north.y * (radius - disk);
  context.beginPath();
  context.arc(x, y, disk, 0, 2 * Math.PI);
  context.fillStyle = NORTH_DISK_COLOR;
  context.fill();
  context.fillStyle = NORTH_COLOR;
  context.font = `bold ${String(11 * ratio)}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, x, y);
}

/**
 * Creates the radar of the page, hidden: a round picture in the top right
 * corner, of the ground within {@link RADAR_RANGE} around its middle, with
 * the way the camera looks up, its base dimmed to the light of the map,
 * the marks of the figures bright over it, the arrow of the player of the
 * page in its middle, and the mark of north on its rim.  The pointer
 * passes through it to the game underneath.  Its name and the mark of
 * north are worded in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the radar is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @returns {RadarView} The radar as shown.
 */
export function createRadarView(
  parent: HTMLElement,
  translator: Translator,
): RadarView {
  const canvas: HTMLCanvasElement = document.createElement('canvas');
  canvas.className = 'radar';
  canvas.setAttribute('role', 'img');
  canvas.hidden = true;
  parent.append(canvas);
  const context: CanvasRenderingContext2D | null = canvas.getContext('2d');
  const relabel = (): void => {
    canvas.setAttribute('aria-label', translator.translate('radar.title'));
  };
  relabel();
  translator.addListener(relabel);
  const show = (picture: RadarPicture | null): void => {
    canvas.hidden = picture === null;
    if (picture === null || context === null) {
      return;
    }
    const ratio: number = window.devicePixelRatio;
    const pixels: number = Math.round(canvas.clientWidth * ratio);
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    const middle: number = pixels / 2;
    const radius: number = middle - RIM_WIDTH * ratio;
    context.clearRect(0, 0, pixels, pixels);
    context.save();
    context.beginPath();
    context.arc(middle, middle, radius, 0, 2 * Math.PI);
    context.clip();
    context.fillStyle = EMPTY_COLOR;
    context.fillRect(0, 0, pixels, pixels);
    if (picture.base !== null) {
      drawBase(context, picture.base, picture, middle, radius);
    }
    // Only the base dims at night: the marks stay bright.
    const shade: number = Math.round((1 - picture.lightLevel) * 100);
    context.fillStyle = `rgb(0 0 0 / ${String(shade)}%)`;
    context.fillRect(0, 0, pixels, pixels);
    for (const mark of picture.marks) {
      drawMark(context, mark, middle, radius, ratio);
    }
    if (picture.arrowTurn !== null) {
      drawArrow(context, picture.arrowTurn, middle, radius, ratio);
    }
    context.restore();
    context.beginPath();
    context.arc(middle, middle, radius, 0, 2 * Math.PI);
    context.strokeStyle = RIM_COLOR;
    context.lineWidth = RIM_WIDTH * ratio;
    context.stroke();
    drawNorth(
      context,
      translator.translate('radar.north'),
      picture.heading,
      middle,
      radius,
      ratio,
    );
  };
  return { show };
}

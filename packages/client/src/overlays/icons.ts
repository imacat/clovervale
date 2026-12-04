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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/icons The icons on the buttons of the page, drawn
 *   wherever they are shown: on the buttons themselves and on the help sheet,
 *   and the small four-leaf clover, an item in the bag and the mark of the
 *   cursor of a menu.
 */

import { createSvgElement, drawPicture } from './view-elements.ts';

/** The number of teeth of the gear on the button. */
const GEAR_TEETH = 8;

/**
 * The outline of a tooth of the gear on the button, as the distance of
 * each corner from the middle and its turn from the middle of the tooth,
 * in radians.
 */
const GEAR_TOOTH: readonly (readonly [number, number])[] = [
  [20, -0.32],
  [27, -0.18],
  [27, 0.18],
  [20, 0.32],
];

/** The outline of a heart-shaped leaflet of a clover, pointing up. */
export const LEAFLET_PATH =
  'M32 34 C27 31 18 27 18 19 C18 11 28 8 32 18 C36 8 46 11 46 19 ' +
  'C46 27 37 31 32 34Z';

/**
 * Draws a backpack of leather, seen from the front, 64 units square, as on
 * the icon of the bag: its handle on top, its body, a pocket at its foot,
 * and its flap, stitched round its edge and buckled shut with a strap down
 * its middle.
 *
 * @returns {SVGElement} The backpack.
 */
export function drawBackpack(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M24 13 C24 5 40 5 40 13',
      class: 'bag-icon-handle',
    }),
    createSvgElement('rect', {
      x: '11',
      y: '12',
      width: '42',
      height: '47',
      rx: '8',
      class: 'bag-icon-body',
    }),
    createSvgElement('path', {
      d:
        'M19 46 L45 46 L45 54 C45 56 44 57 42 57 L22 57 C20 57 19 56 19 54Z',
      class: 'bag-icon-pocket',
    }),
    createSvgElement('path', {
      d:
        'M14 18 C14 14 16 12 20 12 L44 12 C48 12 50 14 50 18 L50 34 ' +
        'C50 38 47 41 43 41 L21 41 C17 41 14 38 14 34Z',
      class: 'bag-icon-flap',
    }),
    createSvgElement('path', {
      d:
        'M18 19 C18 17 19 16 21 16 L43 16 C45 16 46 17 46 19 L46 33 ' +
        'C46 35 45 37 42 37 L22 37 C19 37 18 35 18 33Z',
      class: 'bag-icon-stitch',
    }),
    createSvgElement('rect', {
      x: '29',
      y: '35',
      width: '6',
      height: '13',
      rx: '1',
      class: 'bag-icon-strap',
    }),
    createSvgElement('rect', {
      x: '27',
      y: '40',
      width: '10',
      height: '7',
      rx: '1.5',
      class: 'bag-icon-buckle',
    }),
  ]);
}

/**
 * Draws a map folded in three, with a dashed way across it to a cross, 64
 * units square, as on the button of the radar.
 *
 * @returns {SVGElement} The map.
 */
export function drawMap(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M6 14 L22 8 L42 14 L58 8 L58 50 L42 56 L22 50 L6 56Z',
      class: 'map-icon-sheet',
    }),
    createSvgElement('path', {
      d: 'M22 8 L22 50 M42 14 L42 56',
      class: 'map-icon-fold',
    }),
    createSvgElement('path', {
      d: 'M12 46 C18 36 26 42 32 32 C36 26 42 26 46 22',
      class: 'map-icon-way',
    }),
    createSvgElement('path', {
      d: 'M45 15 L53 23 M53 15 L45 23',
      class: 'map-icon-cross',
    }),
  ]);
}

/**
 * Draws a closed book bound in leather, its pages showing along its edge,
 * with a quill on its cover and a ribbon hanging out of it, 64 units
 * square, as on the button of the journal.
 *
 * @returns {SVGElement} The book.
 */
export function drawJournal(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M14 8 L50 8 L50 54 L14 54Z',
      class: 'journal-icon-pages',
    }),
    createSvgElement('path', {
      d: 'M10 6 L46 6 C48 6 48 6 48 8 L48 52 C48 54 48 54 46 54 L10 54Z',
      class: 'journal-icon-cover',
    }),
    createSvgElement('path', {
      d: 'M16 6 L16 54',
      class: 'journal-icon-spine',
    }),
    createSvgElement('path', {
      d: 'M40 14 C34 20 28 30 24 44 M40 14 C38 22 32 30 26 38',
      class: 'journal-icon-quill',
    }),
    createSvgElement('path', {
      d: 'M38 54 L38 62 L41 59 L44 62 L44 54',
      class: 'journal-icon-ribbon',
    }),
  ]);
}

/**
 * Draws a speech bubble with three dots in it, 64 units square, as on the
 * button of the chat.
 *
 * @returns {SVGElement} The speech bubble.
 */
export function drawChatIcon(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M14 10 L50 10 C55 10 58 13 58 18 L58 36 C58 41 55 44 50 44 ' +
        'L30 44 L18 56 L20 44 L14 44 C9 44 6 41 6 36 L6 18 C6 13 9 10 14 10Z',
      class: 'chat-icon-bubble',
    }),
    ...[20, 32, 44].map((x: number) =>
      createSvgElement('circle', {
        cx: String(x),
        cy: '27',
        r: '3.5',
        class: 'chat-icon-dot',
      }),
    ),
  ]);
}

/**
 * Draws a gear of brass with a hole in the middle.
 *
 * @returns {SVGElement} The gear.
 */
export function drawGear(): SVGElement {
  const corners: string[] = [];
  for (let tooth = 0; tooth < GEAR_TEETH; tooth++) {
    const middle: number = (tooth / GEAR_TEETH) * 2 * Math.PI;
    for (const [radius, turn] of GEAR_TOOTH) {
      const x: number = 32 + radius * Math.sin(middle + turn);
      const y: number = 32 - radius * Math.cos(middle + turn);
      corners.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
    }
  }
  return drawPicture([
    createSvgElement('path', {
      d: `M${corners.join(' L')}Z`,
      class: 'settings-icon-gear',
    }),
    createSvgElement('circle', {
      cx: '32',
      cy: '32',
      r: '8',
      class: 'settings-icon-hub',
    }),
  ]);
}

/**
 * Draws an open hand, its fingers up, 64 units square, as on the action
 * button.
 *
 * @returns {SVGElement} The hand.
 */
export function drawHand(): SVGElement {
  const fingers: readonly (readonly [number, number, number, number])[] = [
    [21, 10, 8, 30],
    [30, 6, 8, 34],
    [39, 9, 8, 31],
    [48, 16, 7, 26],
  ];
  return drawPicture([
    ...fingers.map(([x, y, width, height]) =>
      createSvgElement('rect', {
        x: String(x),
        y: String(y),
        width: String(width),
        height: String(height),
        rx: String(width / 2),
        class: 'touch-hand',
      }),
    ),
    createSvgElement('rect', {
      x: '8',
      y: '30',
      width: '8',
      height: '22',
      rx: '4',
      transform: 'rotate(-38 12 41)',
      class: 'touch-hand',
    }),
    createSvgElement('path', {
      d: 'M21 32 L55 32 L55 44 C55 54 48 60 38 60 C28 60 21 54 21 46Z',
      class: 'touch-hand',
    }),
  ]);
}

/**
 * Draws a small four-leaf clover, as an item in the bag and as the mark of
 * the cursor of a menu.
 *
 * @returns {SVGElement} The clover.
 */
export function drawClover(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M32 34 C33 44 36 51 42 56',
      class: 'bag-clover-stalk',
    }),
    ...[0, 1, 2, 3].map((quarter: number) =>
      createSvgElement('path', {
        d: LEAFLET_PATH,
        transform: `rotate(${String(quarter * 90)} 32 32)`,
        class: 'bag-clover-leaflet',
      }),
    ),
  ]);
}

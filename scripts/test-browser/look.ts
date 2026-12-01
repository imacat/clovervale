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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/test-browser/look Checks choosing the look of a player in
 *   the settings menu.
 */

import { setTimeout as sleep } from 'node:timers/promises';

import { APPEARANCE_COUNT } from '@clovervale/shared';
import type { FigureView } from '@clovervale/client/debug-contract';

import type { BidiSession } from './bidi.ts';
import {
  ACTION_TIMEOUT,
  DOWN_ARROW,
  HELP_KEYS,
  VIEW_SETTLE_DURATION,
  YAW_TOLERANCE,
} from './constants.ts';
import { evaluateInPage, saveView, tapKey, waitFor } from './page.ts';

/**
 * The farthest the camera may be from the player it has come close to, in
 * meters.
 */
const CLOSE_DISTANCE = 5;

/**
 * The most the camera may be off the distance it had once it has gone back,
 * in meters.
 */
const DISTANCE_TOLERANCE = 0.3;

/** How a page shows the picker of the look. */
interface LookLook {
  /** Whether the bar of the picker is shown. */
  readonly isOpen: boolean;
  /** What the bar tells of the look shown. */
  readonly name: string;
  /** Whether the settings menu is open. */
  readonly isMenuOpen: boolean;
  /** Whether the cursor of the settings menu is on the look. */
  readonly isLookMarked: boolean;
  /** How far the camera is from what it looks at, in meters. */
  readonly distance: number;
  /** The way the camera looks, in degrees, as the yaw of a player. */
  readonly heading: number;
  /** The players the page shows. */
  readonly figures: readonly FigureView[];
}

/** The expression that tells how a page shows the picker, as JSON. */
const LOOK_EXPRESSION = `(() => {
  const bar = document.querySelector('.look-bar');
  const menu = document.querySelector('.settings-menu');
  return JSON.stringify({
    isOpen: bar !== null && !bar.hidden,
    name: document.querySelector('.look-name')?.textContent ?? '',
    isMenuOpen: menu !== null && !menu.hidden,
    isLookMarked:
      document.querySelector('.settings-item.is-look')
        ?.classList.contains('is-cursor') ?? false,
    distance: window.clovervale.describeCameraDistance(),
    heading: window.clovervale.describeHeading(),
    figures: window.clovervale.describeFigures(),
  });
})()`;

/**
 * Reads how a page shows the picker of the look.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<LookLook>} How the page shows it.
 */
async function readLook(
  session: BidiSession,
  context: string,
): Promise<LookLook> {
  return JSON.parse(
    await evaluateInPage(session, context, LOOK_EXPRESSION),
  ) as LookLook;
}

/**
 * Finds the look a page shows a player in.
 *
 * @param {LookLook} seen - How the page shows the picker.
 * @param {number} id - The identifier of the player.
 * @returns {number | null} The number of the appearance, or `null` if the
 *   page does not show the player.
 */
function findAppearance(seen: LookLook, id: number): number | null {
  return (
    seen.figures.find((figure: FigureView) => figure.id === id)
      ?.appearance ?? null
  );
}

/**
 * Describes how a page shows the picker of the look, for an error message.
 *
 * @param {LookLook} seen - How the page shows it.
 * @param {number} id - The identifier of the player of the first page.
 * @returns {string} The description.
 */
function describeLook(seen: LookLook, id: number): string {
  return (
    `the picker of the look ${seen.isOpen ? 'open' : 'closed'}, telling ` +
    `"${seen.name}", the settings menu ` +
    `${seen.isMenuOpen ? 'open' : 'closed'}, its cursor ` +
    `${seen.isLookMarked ? 'on' : 'off'} the look, the camera ` +
    `${seen.distance.toFixed(2)} meters away looking at ` +
    `${seen.heading.toFixed(1)} degrees, and the player in look ` +
    String(findAppearance(seen, id))
  );
}

/**
 * Turns a look to the one before or after it, round through every look.
 *
 * @param {number} appearance - The number of the appearance, from 1.
 * @param {number} steps - How many looks on, negative back.
 * @returns {number} The number of the appearance turned to.
 */
function turnLook(appearance: number, steps: number): number {
  const index: number = appearance - 1 + steps;
  return (
    (((index % APPEARANCE_COUNT) + APPEARANCE_COUNT) % APPEARANCE_COUNT) + 1
  );
}

/**
 * Words what the bar of the picker tells of a look, in English.
 *
 * @param {number} appearance - The number of the appearance.
 * @returns {string} What the bar tells.
 */
function nameLook(appearance: number): string {
  return `Look ${String(appearance)} / ${String(APPEARANCE_COUNT)}`;
}

/**
 * Checks choosing the look of the player of the first page in its settings
 * menu: that the look, chosen there with the arrows and Enter, or clicked,
 * closes the menu, opens a bar at the foot of the page at the look the
 * player has, and brings the camera close; that the arrows of the keyboard
 * and of the bar turn the look of the player on the first page alone, the
 * second still showing the look it has; that Esc, or the button that
 * cancels, puts the player back in its look, takes the camera back to
 * where it stood, and goes back to the menu, its cursor on the look; and
 * that Enter, or the button that confirms, closes the bar, takes the
 * camera back, and has the second page show the player in the look chosen
 * too.  The player is left in the look it had, and nothing is left open.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the first page.
 * @param {string} other - The browsing context of the second page.
 * @param {number} id - The identifier of the player of the first page.
 * @returns {Promise<void>} A promise settled once the pages have passed.
 * @throws {Error} If a page does not show the look so.
 */
export async function checkLook(
  session: BidiSession,
  context: string,
  other: string,
  id: number,
): Promise<void> {
  const look = (): Promise<LookLook> => readLook(session, context);
  const lookOther = (): Promise<LookLook> => readLook(session, other);
  const press = (key: string): Promise<void> =>
    tapKey(session, context, key);
  const click = async (selector: string): Promise<void> => {
    await evaluateInPage(
      session,
      context,
      `(() => {
        document.querySelector(${JSON.stringify(selector)})?.click();
        return '';
      })()`,
    );
  };
  const expectLook = (
    what: string,
    isAwaited: (seen: LookLook) => boolean,
  ): Promise<LookLook> =>
    waitFor(look, isAwaited, ACTION_TIMEOUT, (seen: LookLook) =>
      `With ${what}, the first page tells ${describeLook(seen, id)}.`,
    );
  const expectOther = (
    what: string,
    appearance: number,
  ): Promise<LookLook> =>
    waitFor(
      lookOther,
      (seen: LookLook) => findAppearance(seen, id) === appearance,
      ACTION_TIMEOUT,
      (seen: LookLook) =>
        `With ${what}, the second page shows the player of the first in ` +
        `look ${String(findAppearance(seen, id))}, not ` +
        `${String(appearance)}.`,
    );

  const before: LookLook = await look();
  const original: number | null = findAppearance(before, id);
  if (original === null || before.isOpen || before.isMenuOpen) {
    throw new Error(
      `Before the look is chosen, the first page tells ` +
        `${describeLook(before, id)}.`,
    );
  }
  await expectOther('nothing chosen yet', original);
  const isHome = (seen: LookLook): boolean =>
    Math.abs(seen.distance - before.distance) <= DISTANCE_TOLERANCE &&
    Math.abs(seen.heading - before.heading) <= YAW_TOLERANCE;
  const isClose = (seen: LookLook, appearance: number): boolean =>
    seen.isOpen &&
    !seen.isMenuOpen &&
    seen.name === nameLook(appearance) &&
    findAppearance(seen, id) === appearance &&
    seen.distance <= CLOSE_DISTANCE;

  // Chosen with the keys, the look opens at the look the player has, and
  // brings the camera close.
  await press(HELP_KEYS.escape);
  await expectLook('Esc pressed', (seen: LookLook) => seen.isMenuOpen);
  await press(DOWN_ARROW);
  await press(DOWN_ARROW);
  await expectLook(
    'the down arrow pressed twice in the menu',
    (seen: LookLook) => seen.isLookMarked,
  );
  await press(HELP_KEYS.enter);
  await expectLook('Enter pressed on the look in the menu', (seen: LookLook) =>
    isClose(seen, original),
  );
  // The look turns on the first page alone.
  const next: number = turnLook(original, 1);
  await press(HELP_KEYS.right);
  await expectLook('the right arrow pressed on the look', (seen: LookLook) =>
    isClose(seen, next),
  );
  await saveView(session, context, 'look-en.png');
  await sleep(VIEW_SETTLE_DURATION * 2);
  const unseen: number | null = findAppearance(await lookOther(), id);
  if (unseen !== original) {
    throw new Error(
      'With a look previewed on the first page, the second page shows ' +
        `its player in look ${String(unseen)}, not ${String(original)}.`,
    );
  }
  // Esc puts the look back, takes the camera back, and goes back to the
  // menu.
  await press(HELP_KEYS.escape);
  await expectLook(
    'Esc pressed on the look',
    (seen: LookLook) =>
      !seen.isOpen &&
      seen.isMenuOpen &&
      seen.isLookMarked &&
      findAppearance(seen, id) === original &&
      isHome(seen),
  );

  // Clicked, the look opens again; Enter has every page show the look.
  await click('.settings-item.is-look');
  await expectLook('the look clicked in the menu', (seen: LookLook) =>
    isClose(seen, original),
  );
  const previous: number = turnLook(original, -1);
  await press(HELP_KEYS.left);
  await expectLook('the left arrow pressed on the look', (seen: LookLook) =>
    isClose(seen, previous),
  );
  await press(HELP_KEYS.enter);
  await expectLook(
    'Enter pressed on the look',
    (seen: LookLook) =>
      !seen.isOpen &&
      !seen.isMenuOpen &&
      findAppearance(seen, id) === previous &&
      isHome(seen),
  );
  await expectOther('a look confirmed with Enter', previous);

  // The button that cancels goes back to the menu, with nothing changed.
  await press(HELP_KEYS.escape);
  await click('.settings-item.is-look');
  await click('.look-next');
  await expectLook('the arrow to the next look clicked', (seen: LookLook) =>
    isClose(seen, original),
  );
  await click('.look-cancel');
  await expectLook(
    'the button that cancels clicked',
    (seen: LookLook) =>
      !seen.isOpen &&
      seen.isMenuOpen &&
      findAppearance(seen, id) === previous &&
      isHome(seen),
  );

  // The button that confirms puts the player back in its look everywhere.
  await click('.settings-item.is-look');
  await click('.look-next');
  await click('.look-confirm');
  await expectLook(
    'the next look confirmed by its button',
    (seen: LookLook) =>
      !seen.isOpen &&
      !seen.isMenuOpen &&
      findAppearance(seen, id) === original &&
      isHome(seen),
  );
  await expectOther('the look confirmed by its button', original);
}

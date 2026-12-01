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
 * @module client/overlays/look-view The picker of the look as the page shows
 *   it: while it is open, a bar at the foot of the page that tells the look
 *   shown, between the arrows that turn it, over the buttons that confirm it
 *   and cancel.
 */

import { APPEARANCE_COUNT } from '@clovervale/shared';

import type { Translator } from '../words/translator.ts';
import type { LookPicker } from './look-picker.ts';
import { createClickable } from './view-elements.ts';

/** The picker of the look as the page shows it. */
export interface LookView {
  /** Shows the picker as it is now. */
  readonly render: () => void;
}

/** What the picker calls as the player clicks or taps on it. */
export interface LookActions {
  /**
   * Called when an arrow is clicked.
   *
   * @param {number} steps - -1 for the look before, 1 for the one after.
   */
  readonly turn: (steps: number) => void;
  /** Called when the button that confirms the look is clicked. */
  readonly confirm: () => void;
  /** Called when the button that cancels is clicked. */
  readonly cancel: () => void;
}

/**
 * Creates the picker of the look of the page: while it is open, a bar at
 * the foot of the page, which leaves the player of the page in sight, that
 * tells the number of the look shown among all of them, between an arrow
 * to the look before and one to the look after, over a button that
 * confirms the look and one that cancels.  Under them, in smaller words,
 * a line tells the keys or the buttons of the gamepad that work it, but on
 * a touch device.  No click, tap or wheel on the bar reaches the game
 * underneath.  What the bar shows is worded again in each language the
 * page comes to speak.
 *
 * @param {HTMLElement} parent - What the bar is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {LookPicker} picker - The picker.
 * @param {LookActions} actions - What the bar calls as the player clicks or
 *   taps on it.
 * @param {() => boolean} isTouch - Tells whether the page is used by
 *   touch, so that no line of keys is shown.
 * @param {() => boolean} isPad - Tells whether the page is played with a
 *   gamepad, so that the line tells of its buttons rather than the keys,
 *   unless the page is used by touch.
 * @returns {LookView} The picker as shown.
 */
export function createLookView(
  parent: HTMLElement,
  translator: Translator,
  picker: LookPicker,
  actions: LookActions,
  isTouch: () => boolean,
  isPad: () => boolean,
): LookView {
  const { turn, confirm, cancel }: LookActions = actions;
  const bar: HTMLDivElement = document.createElement('div');
  bar.className = 'look-bar';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-labelledby', 'look-name');
  const pager: HTMLDivElement = document.createElement('div');
  pager.className = 'look-pager';
  const previous: HTMLDivElement = createClickable('look-previous', () => {
    turn(-1);
  });
  const name: HTMLSpanElement = document.createElement('span');
  name.className = 'look-name';
  name.id = 'look-name';
  name.setAttribute('aria-live', 'polite');
  const next: HTMLDivElement = createClickable('look-next', () => {
    turn(1);
  });
  pager.append(previous, name, next);
  const choices: HTMLDivElement = document.createElement('div');
  choices.className = 'look-choices';
  const yes: HTMLDivElement = createClickable('look-confirm', confirm);
  const no: HTMLDivElement = createClickable('look-cancel', cancel);
  choices.append(yes, no);
  const hint: HTMLParagraphElement = document.createElement('p');
  hint.className = 'look-hint';
  bar.append(pager, choices, hint);
  for (const type of ['pointerdown', 'click', 'wheel', 'contextmenu']) {
    bar.addEventListener(type, (event: Event) => {
      if (type === 'pointerdown' || type === 'contextmenu') {
        event.preventDefault();
      }
      event.stopPropagation();
    });
  }
  parent.append(bar);

  const render = (): void => {
    bar.hidden = !picker.isOpen;
    name.textContent = translator.translate('look.count', {
      number: String(picker.appearance),
      count: String(APPEARANCE_COUNT),
    });
    for (const [arrow, id] of [
      [previous, 'look.previous'],
      [next, 'look.next'],
    ] as const) {
      const label: string = translator.translate(id);
      arrow.title = label;
      arrow.setAttribute('aria-label', label);
    }
    yes.textContent = translator.translate('look.confirm');
    no.textContent = translator.translate('chat.cancel');
    hint.hidden = isTouch();
    hint.textContent = translator.translate(
      isPad() ? 'look.padHint' : 'look.hint',
    );
  };
  render();
  translator.addListener(render);
  return { render };
}

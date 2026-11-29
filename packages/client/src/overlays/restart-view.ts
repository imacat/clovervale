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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/28
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/restart-view The question whether to start the game
 *   over as the page shows it: its button beside the others, and, while it is
 *   open, a small sheet of parchment in the middle of the page that asks
 *   it.
 */

import type { Translator } from '../words/translator.ts';
import type { RestartConfirm } from './restart-confirm.ts';
import {
  createClickable,
  createSvgElement,
  drawPicture,
} from './view-elements.ts';

/** The question as the page shows it. */
export interface RestartView {
  /** Shows the question and its button as they are now. */
  readonly render: () => void;
}

/** What the question calls as the player clicks or taps on it. */
export interface RestartActions {
  /** Called when the button is clicked. */
  readonly clickButton: () => void;
  /** Called when the button that answers yes is clicked. */
  readonly confirm: () => void;
  /** Called when the button that answers no is clicked. */
  readonly cancel: () => void;
}

/**
 * Draws a circular arrow, going around clockwise, its head at its end.
 *
 * @returns {SVGElement} The arrow.
 */
function drawRestartIcon(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M44.73 19.27 A18 18 0 1 1 19.27 19.27',
      class: 'restart-icon-arc',
    }),
    createSvgElement('path', {
      d: 'M25 13 L24 24 L14 14Z',
      class: 'restart-icon-head',
    }),
  ]);
}

/**
 * Creates the question of the page whether to start the game over: its
 * button right of that of the chat, a circular arrow, with the key that
 * opens it, R, on it, or Back while the gamepad is played with, and,
 * while the question is open, a veil over the whole page but the panel,
 * and in the middle a small sheet of parchment that asks whether to leave
 * the journey and start over, with a button that answers yes and one that
 * answers no.  The button is shown only while the question is offered.
 * No click, tap or wheel on the page outside the panel reaches the game
 * underneath while the question is open.  What the question shows is
 * worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the question is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {RestartConfirm} question - The question.
 * @param {RestartActions} actions - What the question calls as the player
 *   clicks or taps on it.
 * @param {() => boolean} isOffered - Tells whether the button is to be
 *   shown now.
 * @param {() => boolean} isPad - Tells whether the label of the button is
 *   to tell of the button of the gamepad rather than the key.
 * @returns {RestartView} The question as shown.
 */
export function createRestartView(
  parent: HTMLElement,
  translator: Translator,
  question: RestartConfirm,
  actions: RestartActions,
  isOffered: () => boolean,
  isPad: () => boolean,
): RestartView {
  const { clickButton, confirm, cancel }: RestartActions = actions;
  const button: HTMLDivElement = createClickable('restart-button', clickButton);
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'restart-key';
  key.textContent = 'R';
  // Back on the gamepad, drawn as on the help sheet, shown in place of the
  // key while the gamepad is played with.
  const padKey: HTMLElement = document.createElement('kbd');
  padKey.className = 'help-pad-start restart-pad-key';
  padKey.textContent = 'BACK';
  button.append(drawRestartIcon(), key, padKey);

  const veil: HTMLDivElement = document.createElement('div');
  veil.className = 'restart';
  const frame: HTMLDivElement = document.createElement('div');
  frame.className = 'restart-confirm';
  frame.setAttribute('role', 'alertdialog');
  frame.setAttribute('aria-modal', 'true');
  frame.setAttribute('aria-labelledby', 'restart-question');
  const text: HTMLParagraphElement = document.createElement('p');
  text.className = 'restart-question';
  text.id = 'restart-question';
  const choices: HTMLDivElement = document.createElement('div');
  choices.className = 'restart-choices';
  const yes: HTMLDivElement = createClickable('restart-yes', confirm);
  const no: HTMLDivElement = createClickable('restart-no', cancel);
  choices.append(yes, no);
  frame.append(text, choices);
  for (const element of [veil, frame]) {
    for (const type of ['pointerdown', 'click', 'wheel', 'contextmenu']) {
      element.addEventListener(type, (event: Event) => {
        if (type === 'pointerdown' || type === 'contextmenu') {
          event.preventDefault();
        }
        event.stopPropagation();
      });
    }
  }
  parent.append(button, veil, frame);

  // What was last shown, so that the page is not touched again for the
  // same at every frame.
  let shown: string | null = null;
  const render = (): void => {
    const isOfferedNow: boolean = isOffered();
    const isPadShown: boolean = isPad();
    const state: string = [isOfferedNow, isPadShown, question.isOpen].join();
    if (state === shown) {
      return;
    }
    shown = state;
    button.hidden = !isOfferedNow;
    const label: string = translator.translate(
      isPadShown ? 'restart.padIcon' : 'restart.icon',
    );
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(question.isOpen));
    veil.hidden = !question.isOpen;
    frame.hidden = !question.isOpen;
    text.textContent = translator.translate('restart.question');
    yes.textContent = translator.translate('help.ok');
    no.textContent = translator.translate('chat.cancel');
  };
  render();
  translator.addListener(() => {
    shown = null;
    render();
  });
  return { render };
}

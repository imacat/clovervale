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
 *   over as the page shows it: while it is open, a small sheet of parchment
 *   in the middle of the page that asks it.
 */

import type { Translator } from '../words/translator.ts';
import type { RestartConfirm } from './restart-confirm.ts';
import { createClickable } from './view-elements.ts';

/** The question as the page shows it. */
export interface RestartView {
  /** Shows the question as it is now. */
  readonly render: () => void;
}

/** What the question calls as the player clicks or taps on it. */
export interface RestartActions {
  /** Called when the button that answers yes is clicked. */
  readonly confirm: () => void;
  /** Called when the button that answers no is clicked. */
  readonly cancel: () => void;
}

/**
 * Creates the question of the page whether to start the game over: while
 * the question is open, a veil over the whole page but the panel, and in
 * the middle a small sheet of parchment that asks whether to leave the
 * journey and start over, with a button that answers yes and one that
 * answers no.  No click, tap or wheel on the page outside the panel reaches
 * the game underneath while the question is open.  What the question shows
 * is worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the question is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {RestartConfirm} question - The question.
 * @param {RestartActions} actions - What the question calls as the player
 *   clicks or taps on it.
 * @returns {RestartView} The question as shown.
 */
export function createRestartView(
  parent: HTMLElement,
  translator: Translator,
  question: RestartConfirm,
  actions: RestartActions,
): RestartView {
  const { confirm, cancel }: RestartActions = actions;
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
  parent.append(veil, frame);

  const render = (): void => {
    veil.hidden = !question.isOpen;
    frame.hidden = !question.isOpen;
    text.textContent = translator.translate('restart.question');
    yes.textContent = translator.translate('help.ok');
    no.textContent = translator.translate('chat.cancel');
  };
  render();
  translator.addListener(render);
  return { render };
}

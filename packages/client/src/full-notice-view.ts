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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/27
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/full-notice-view The notice that the village is full as
 *   the page shows it: a sheet of parchment in the middle of the page.
 */

import type { FullNotice } from './full-notice.ts';
import type { Translator } from './translator.ts';

/** The notice that the village is full as the page shows it. */
export interface FullNoticeView {
  /** Shows the notice as it is now, after it has opened. */
  readonly render: () => void;
}

/**
 * Creates the notice of the page that the village is full: while it is
 * open, a veil over the whole page but the panel, and in the middle, over
 * the panel too, a sheet of parchment that tells the village is too
 * crowded, worded again in each language the page comes to speak.  No
 * click, tap or wheel on the page outside the panel reaches the game
 * underneath, and none closes the notice.
 *
 * @param {HTMLElement} parent - What the notice is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {FullNotice} notice - The notice.
 * @returns {FullNoticeView} The notice as shown.
 */
export function createFullNoticeView(
  parent: HTMLElement,
  translator: Translator,
  notice: FullNotice,
): FullNoticeView {
  const veil: HTMLDivElement = document.createElement('div');
  veil.className = 'full';
  const frame: HTMLDivElement = document.createElement('div');
  frame.className = 'full-notice';
  frame.setAttribute('role', 'alertdialog');
  frame.setAttribute('aria-modal', 'true');
  frame.setAttribute('aria-labelledby', 'full-notice-text');
  const text: HTMLParagraphElement = document.createElement('p');
  text.className = 'full-notice-text';
  text.id = 'full-notice-text';
  frame.append(text);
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
    veil.hidden = !notice.isOpen;
    frame.hidden = !notice.isOpen;
    text.textContent = translator.translate('notice.full');
  };
  render();
  translator.addListener(render);
  return { render };
}

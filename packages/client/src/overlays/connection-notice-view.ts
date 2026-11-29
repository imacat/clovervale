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
 * @module client/overlays/connection-notice-view The notice of the connection
 *   to the game server as the page shows it: a sheet of parchment in the
 *   middle of the page.
 */

import type { PlainMessageId } from '../messages/en.ts';
import type { Translator } from '../words/translator.ts';
import type { ConnectionNotice, NoticeReason } from './connection-notice.ts';

/** What the notice tells for each reason it opens for. */
const NOTICE_TEXTS: Readonly<Record<NoticeReason, PlainMessageId>> = {
  full: 'notice.full',
  lost: 'notice.lost',
};

/** The notice of the connection as the page shows it. */
export interface ConnectionNoticeView {
  /** Shows the notice as it is now, after it has opened or closed. */
  readonly render: () => void;
}

/**
 * Creates the notice of the page of its connection to the game server:
 * while it is open, a veil over the whole page but the panel, and in the
 * middle, over the panel too, a sheet of parchment that tells the village
 * is too crowded, or that the connection is lost and the page is
 * connecting again, worded again in each language the page comes to
 * speak.  No click, tap or wheel on the page outside the panel reaches the
 * game underneath, and none closes the notice.
 *
 * @param {HTMLElement} parent - What the notice is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {ConnectionNotice} notice - The notice.
 * @returns {ConnectionNoticeView} The notice as shown.
 */
export function createConnectionNoticeView(
  parent: HTMLElement,
  translator: Translator,
  notice: ConnectionNotice,
): ConnectionNoticeView {
  const veil: HTMLDivElement = document.createElement('div');
  veil.className = 'connection';
  const frame: HTMLDivElement = document.createElement('div');
  frame.className = 'connection-notice';
  frame.setAttribute('role', 'alertdialog');
  frame.setAttribute('aria-modal', 'true');
  frame.setAttribute('aria-labelledby', 'connection-notice-text');
  const text: HTMLParagraphElement = document.createElement('p');
  text.className = 'connection-notice-text';
  text.id = 'connection-notice-text';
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
    if (notice.reason !== null) {
      text.textContent = translator.translate(NOTICE_TEXTS[notice.reason]);
    }
  };
  render();
  translator.addListener(render);
  return { render };
}

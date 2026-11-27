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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/23
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/test-browser/connection Checks a page that cannot connect to
 *   its server, or that its server turns away.
 */

import { setTimeout as sleep } from 'node:timers/promises';

import type { BidiSession } from './bidi.ts';
import type { ClientServer } from './client-server.ts';
import {
  ACTION_TIMEOUT,
  HELP_KEYS,
  PAGE_TIMEOUT,
  VIEW_SETTLE_DURATION,
} from './constants.ts';
import { checkBrowserKeys } from './help.ts';
import { evaluateInPage, readPageState, tapKey, waitFor } from './page.ts';
import type { PageState } from './page.ts';
import { startGameServer } from './processes.ts';

/** What the notice that the village is full tells, in English. */
const FULL_NOTICE_TEXT = 'The village is too crowded. Please come back later.';

/**
 * The key values WebDriver gives the keys pressed at the notice that the
 * village is full: Esc, Enter, the space bar, H and I.
 */
const FULL_NOTICE_KEYS: readonly string[] = [
  HELP_KEYS.escape,
  HELP_KEYS.enter,
  ' ',
  HELP_KEYS.help,
  'i',
];

/** How a page shows its notice that the village is full. */
interface FullNoticeLook {
  /** Whether the notice and its veil are shown. */
  readonly isShown: boolean;
  /** What the notice tells. */
  readonly text: string;
  /** Whether the notice is what the middle of the page shows on top. */
  readonly isOnTop: boolean;
  /**
   * Whether the veil of the notice is what the foot of the page shows on
   * top, at its left corner and in its middle, over the game and its bag.
   */
  readonly isGameCovered: boolean;
  /** Whether the help sheet, its welcome or the bag is open. */
  readonly isOtherOpen: boolean;
}

/**
 * The expression that tells how a page shows its notice that the village
 * is full, as JSON.
 */
const FULL_NOTICE_EXPRESSION = `(() => {
  const notice = document.querySelector('.full-notice');
  const veil = document.querySelector('.full');
  const width = window.innerWidth;
  const height = window.innerHeight;
  const middle = document.elementFromPoint(width / 2, height / 2);
  const feet = [
    document.elementFromPoint(8, height - 8),
    document.elementFromPoint(width / 2, height - 8),
  ];
  const others = ['.help-sheet', '.help-welcome', '.bag-window'].map(
    (selector) => document.querySelector(selector),
  );
  return JSON.stringify({
    isShown:
      notice !== null && !notice.hidden && veil !== null && !veil.hidden,
    text: notice?.textContent ?? '',
    isOnTop: notice !== null && middle !== null && notice.contains(middle),
    isGameCovered: veil !== null && feet.every((hit) => hit === veil),
    isOtherOpen: others.some((other) => other !== null && !other.hidden),
  });
})()`;

/**
 * Checks that a page whose site names a server it cannot connect to tells
 * it is disconnected: a ws:// URL on the server of the client, which is no
 * game server and turns the connection down, and a malformed ws:// URL,
 * which no WebSocket can use.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not tell it in time.
 */
export async function checkUnusableServer(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const created = (await session.send('browsingContext.create', {
    type: 'window',
  })) as { context: string };
  const { context } = created;
  const servers = [
    ['refused', `ws://127.0.0.1:${String(clientServer.port)}/foo`],
    ['malformed', 'ws://['],
  ] as const;
  for (const [name, server] of servers) {
    const url: string = clientServer.addSite(name, server);
    await session.send('browsingContext.navigate', {
      context,
      url,
      wait: 'complete',
    });
    await waitFor(
      () => readPageState(session, context),
      (state: PageState) => state.panel.Server === 'disconnected',
      PAGE_TIMEOUT,
      (state: PageState) =>
        `A page whose site names the server "${server}" tells its ` +
        `server status is "${state.panel.Server ?? ''}".`,
    );
  }
  await session.send('browsingContext.close', { context });
}

/**
 * Reads how a page shows its notice that the village is full.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<FullNoticeLook>} How the page shows it.
 */
async function readFullNoticeLook(
  session: BidiSession,
  context: string,
): Promise<FullNoticeLook> {
  return JSON.parse(
    await evaluateInPage(session, context, FULL_NOTICE_EXPRESSION),
  ) as FullNoticeLook;
}

/**
 * Describes how a page shows its notice that the village is full, for an
 * error message.
 *
 * @param {FullNoticeLook} look - How the page shows it.
 * @returns {string} The description.
 */
function describeFullNoticeLook(look: FullNoticeLook): string {
  return (
    `the notice ${look.isShown ? 'shown' : 'not shown'} with ` +
    `"${look.text}", ${look.isOnTop ? '' : 'not '}on top in the middle, ` +
    `the game ${look.isGameCovered ? '' : 'not '}covered, and something ` +
    `else over play ${look.isOtherOpen ? 'open' : 'closed'}`
  );
}

/**
 * Checks that a page that a full server turns away tells the village is
 * full in its panel and in a notice over the game, on top in the middle of
 * the page, its veil over the game, while a page that came before it plays
 * on there with no notice; and that the notice stays as Esc, Enter, the
 * space bar, H and I are pressed, none of which opens anything over play,
 * and leaves the keys of the browser to it.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the pages have passed.
 * @throws {Error} If a page does not tell it in time, or shows its notice
 *   otherwise.
 */
export async function checkFullServer(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const port: number = await startGameServer([], { MAX_CONNECTIONS: '1' });
  const url: string = clientServer.addSite(
    'full',
    `ws://127.0.0.1:${String(port)}`,
  );
  const isConnected = (status: string): boolean =>
    status.startsWith('connected');
  const isFull = (status: string): boolean => status === 'the village is full';
  const pages = [
    ['The page that came first', isConnected],
    ['The page that came later', isFull],
  ] as const;
  const contexts: string[] = [];
  for (const [name, isAwaited] of pages) {
    const created = (await session.send('browsingContext.create', {
      type: 'window',
    })) as { context: string };
    const { context } = created;
    contexts.push(context);
    await session.send('browsingContext.navigate', {
      context,
      url,
      wait: 'complete',
    });
    await waitFor(
      () => readPageState(session, context),
      (state: PageState) => isAwaited(state.panel.Server ?? ''),
      PAGE_TIMEOUT,
      (state: PageState) =>
        `${name} on a server that takes one player tells its server ` +
        `status is "${state.panel.Server ?? ''}".`,
    );
  }
  const [firstContext = '', laterContext = ''] = contexts;
  const first: PageState = await readPageState(session, firstContext);
  if (!isConnected(first.panel.Server ?? '')) {
    throw new Error(
      'The page that came first on a server that takes one player tells ' +
        `its server status is "${first.panel.Server ?? ''}" once another ` +
        'page was turned away.',
    );
  }
  const firstNotice: FullNoticeLook = await readFullNoticeLook(
    session,
    firstContext,
  );
  if (firstNotice.isShown) {
    throw new Error(
      'The page that came first on a server that takes one player shows ' +
        `${describeFullNoticeLook(firstNotice)}.`,
    );
  }
  const isNoticeShown = (look: FullNoticeLook): boolean =>
    look.isShown &&
    look.text === FULL_NOTICE_TEXT &&
    look.isOnTop &&
    look.isGameCovered &&
    !look.isOtherOpen;
  await waitFor(
    () => readFullNoticeLook(session, laterContext),
    isNoticeShown,
    ACTION_TIMEOUT,
    (look: FullNoticeLook) =>
      'The page that came later on a server that takes one player shows ' +
      `${describeFullNoticeLook(look)}.`,
  );
  for (const key of FULL_NOTICE_KEYS) {
    await tapKey(session, laterContext, key);
  }
  await sleep(VIEW_SETTLE_DURATION);
  const pressed: FullNoticeLook = await readFullNoticeLook(
    session,
    laterContext,
  );
  if (!isNoticeShown(pressed)) {
    throw new Error(
      'After Esc, Enter, the space bar, H and I, the page that came later ' +
        'on a server that takes one player shows ' +
        `${describeFullNoticeLook(pressed)}.`,
    );
  }
  await checkBrowserKeys(
    session,
    laterContext,
    'the notice that the village is full',
  );
  for (const context of contexts) {
    await session.send('browsingContext.close', { context });
  }
}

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
 *   its server, that its server turns away, or that loses its server and
 *   connects again.
 */

import { setTimeout as sleep } from 'node:timers/promises';

import type { FigureView } from '../../packages/client/src/player-figures.ts';

import type { BidiSession } from './bidi.ts';
import type { ClientServer } from './client-server.ts';
import {
  ACTION_TIMEOUT,
  HELD_TIME,
  HELP_KEYS,
  NIGHT_CLOCK,
  PAGE_TIMEOUT,
  VIEW_SETTLE_DURATION,
  WALK_DISTANCE,
} from './constants.ts';
import { checkBrowserKeys } from './help.ts';
import {
  evaluateInPage,
  findFigure,
  readPageState,
  sendKey,
  tapKey,
  waitFor,
} from './page.ts';
import type { PageState } from './page.ts';
import { startGameServer, startStoppableGameServer } from './processes.ts';
import type { StoppableServer } from './processes.ts';

/** What the notice that the village is full tells, in English. */
const FULL_NOTICE_TEXT = 'The village is too crowded. Please come back later.';
/** What the notice that the connection is lost tells, in English. */
const LOST_NOTICE_TEXT = 'Lost connection. Reconnecting…';

/**
 * The key values WebDriver gives the keys pressed at the notice of the
 * connection: Esc, Enter, the space bar, H and I.
 */
const NOTICE_KEYS: readonly string[] = [
  HELP_KEYS.escape,
  HELP_KEYS.enter,
  ' ',
  HELP_KEYS.help,
  'i',
];

/** How a page shows its notice of the connection. */
interface NoticeLook {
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
 * The expression that tells how a page shows its notice of the
 * connection, as JSON.
 */
const NOTICE_EXPRESSION = `(() => {
  const notice = document.querySelector('.connection-notice');
  const veil = document.querySelector('.connection');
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

/** How a page shows its connection: its panel and its notice. */
interface ConnectionLook {
  /** What the page tells. */
  readonly state: PageState;
  /** How the page shows its notice of the connection. */
  readonly notice: NoticeLook;
}

/**
 * Reads how a page shows its notice of the connection.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<NoticeLook>} How the page shows it.
 */
async function readNoticeLook(
  session: BidiSession,
  context: string,
): Promise<NoticeLook> {
  return JSON.parse(
    await evaluateInPage(session, context, NOTICE_EXPRESSION),
  ) as NoticeLook;
}

/**
 * Reads how a page shows its connection, in its panel and in its notice.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<ConnectionLook>} How the page shows it.
 */
async function readConnectionLook(
  session: BidiSession,
  context: string,
): Promise<ConnectionLook> {
  const [state, notice]: [PageState, NoticeLook] = await Promise.all([
    readPageState(session, context),
    readNoticeLook(session, context),
  ]);
  return { state, notice };
}

/**
 * Describes how a page shows its notice of the connection, for an error
 * message.
 *
 * @param {NoticeLook} look - How the page shows it.
 * @returns {string} The description.
 */
function describeNoticeLook(look: NoticeLook): string {
  return (
    `the notice ${look.isShown ? 'shown' : 'not shown'} with ` +
    `"${look.text}", ${look.isOnTop ? '' : 'not '}on top in the middle, ` +
    `the game ${look.isGameCovered ? '' : 'not '}covered, and something ` +
    `else over play ${look.isOtherOpen ? 'open' : 'closed'}`
  );
}

/**
 * Describes how a page shows its connection, for an error message.
 *
 * @param {ConnectionLook} look - How the page shows it.
 * @returns {string} The description.
 */
function describeConnectionLook(look: ConnectionLook): string {
  const { panel } = look.state;
  return (
    `its server status "${panel.Server ?? ''}", its time of day ` +
    `"${panel['Time of day'] ?? ''}", and ${describeNoticeLook(look.notice)}`
  );
}

/**
 * Tells whether a page shows its notice of the connection as it is to be
 * shown: telling a text, on top in the middle of the page, its veil over
 * the game, with nothing else open over play.
 *
 * @param {NoticeLook} look - How the page shows its notice.
 * @param {string} text - What the notice is to tell.
 * @returns {boolean} Whether it does.
 */
function isNoticeShown(look: NoticeLook, text: string): boolean {
  return (
    look.isShown &&
    look.text === text &&
    look.isOnTop &&
    look.isGameCovered &&
    !look.isOtherOpen
  );
}

/**
 * Checks that the notice of the connection a page shows stays as Esc,
 * Enter, the space bar, H and I are pressed, none of which opens anything
 * over play, and leaves the keys of the browser to it.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} text - What the notice tells.
 * @param {string} name - The name of the page, for an error message.
 * @param {string} what - What the notice is, for an error message.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the notice does not stay as it is.
 */
async function checkNoticeKeys(
  session: BidiSession,
  context: string,
  text: string,
  name: string,
  what: string,
): Promise<void> {
  for (const key of NOTICE_KEYS) {
    await tapKey(session, context, key);
  }
  await sleep(VIEW_SETTLE_DURATION);
  const pressed: NoticeLook = await readNoticeLook(session, context);
  if (!isNoticeShown(pressed, text)) {
    throw new Error(
      `After Esc, Enter, the space bar, H and I, ${name} shows ` +
        `${describeNoticeLook(pressed)}.`,
    );
  }
  await checkBrowserKeys(session, context, what);
}

/**
 * Checks that a page whose site names a server it cannot connect to tells
 * it is disconnected: a ws:// URL on the server of the client, which is no
 * game server and turns the connection down, where the notice that the
 * connection is lost opens over the game too, as the page goes on trying,
 * and a malformed ws:// URL, which no WebSocket can use, where the page
 * opens no notice, as it never tries again.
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
    ['refused', `ws://127.0.0.1:${String(clientServer.port)}/foo`, true],
    ['malformed', 'ws://[', false],
  ] as const;
  for (const [name, server, isRetried] of servers) {
    const url: string = clientServer.addSite(name, server);
    await session.send('browsingContext.navigate', {
      context,
      url,
      wait: 'complete',
    });
    await waitFor(
      () => readConnectionLook(session, context),
      (look: ConnectionLook) =>
        look.state.panel.Server === 'disconnected' &&
        (isRetried
          ? isNoticeShown(look.notice, LOST_NOTICE_TEXT)
          : !look.notice.isShown),
      PAGE_TIMEOUT,
      (look: ConnectionLook) =>
        `A page whose site names the server "${server}" shows ` +
        `${describeConnectionLook(look)}.`,
    );
  }
  await sleep(VIEW_SETTLE_DURATION);
  const malformed: ConnectionLook = await readConnectionLook(session, context);
  if (malformed.notice.isShown) {
    throw new Error(
      'A page whose site names a malformed server shows ' +
        `${describeConnectionLook(malformed)}.`,
    );
  }
  await session.send('browsingContext.close', { context });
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
  const firstNotice: NoticeLook = await readNoticeLook(session, firstContext);
  if (firstNotice.isShown) {
    throw new Error(
      'The page that came first on a server that takes one player shows ' +
        `${describeNoticeLook(firstNotice)}.`,
    );
  }
  await waitFor(
    () => readNoticeLook(session, laterContext),
    (look: NoticeLook) => isNoticeShown(look, FULL_NOTICE_TEXT),
    ACTION_TIMEOUT,
    (look: NoticeLook) =>
      'The page that came later on a server that takes one player shows ' +
      `${describeNoticeLook(look)}.`,
  );
  await checkNoticeKeys(
    session,
    laterContext,
    FULL_NOTICE_TEXT,
    'the page that came later on a server that takes one player',
    'the notice that the village is full',
  );
  for (const context of contexts) {
    await session.send('browsingContext.close', { context });
  }
}

/**
 * Checks that a page whose server stops tells it is disconnected in its
 * panel and that the connection is lost in a notice over the game, on top
 * in the middle of the page, its veil over the game, which stays as Esc,
 * Enter, the space bar, H and I are pressed and leaves the keys of the
 * browser to it; and that once another server starts on the same address,
 * its clock held at another time of day, the page connects to it by
 * itself, closes the notice, tells the time of day of the new server, and
 * plays on there, its player walking as D is held down.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show it in time.
 */
export async function checkLostServer(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const first: StoppableServer = await startStoppableGameServer([
    '--hold-time',
    HELD_TIME,
  ]);
  const url: string = clientServer.addSite(
    'lost',
    `ws://127.0.0.1:${String(first.port)}`,
  );
  const created = (await session.send('browsingContext.create', {
    type: 'window',
  })) as { context: string };
  const { context } = created;
  await session.send('browsingContext.navigate', {
    context,
    url,
    wait: 'complete',
  });
  const look = (): Promise<ConnectionLook> =>
    readConnectionLook(session, context);
  const isPlaying = (seen: ConnectionLook, clock: string): boolean =>
    (seen.state.panel.Server ?? '').startsWith('connected') &&
    (seen.state.panel['Time of day'] ?? '').startsWith(`${clock},`) &&
    !seen.notice.isShown;
  await waitFor(
    look,
    (seen: ConnectionLook) => isPlaying(seen, HELD_TIME),
    PAGE_TIMEOUT,
    (seen: ConnectionLook) =>
      `A page on a server held at ${HELD_TIME} shows ` +
      `${describeConnectionLook(seen)}.`,
  );

  await first.stop();
  await waitFor(
    look,
    (seen: ConnectionLook) =>
      seen.state.panel.Server === 'disconnected' &&
      isNoticeShown(seen.notice, LOST_NOTICE_TEXT),
    ACTION_TIMEOUT,
    (seen: ConnectionLook) =>
      'Once its server has stopped, a page shows ' +
      `${describeConnectionLook(seen)}.`,
  );
  await checkNoticeKeys(
    session,
    context,
    LOST_NOTICE_TEXT,
    'a page whose server has stopped',
    'the notice that the connection is lost',
  );

  await startStoppableGameServer(['--hold-time', NIGHT_CLOCK], first.port);
  const back: ConnectionLook = await waitFor(
    look,
    (seen: ConnectionLook) =>
      isPlaying(seen, NIGHT_CLOCK) &&
      findFigure(seen.state, readPlayerId(seen.state)) !== undefined,
    PAGE_TIMEOUT,
    (seen: ConnectionLook) =>
      `Once a server held at ${NIGHT_CLOCK} has started on the address ` +
      `of its stopped server, a page shows ${describeConnectionLook(seen)}, ` +
      `and its panel tells its player is "${seen.state.panel.Player ?? ''}".`,
  );
  const id: number = readPlayerId(back.state);
  const start: FigureView | undefined = findFigure(back.state, id);
  const hasWalked = (state: PageState): boolean => {
    const figure: FigureView | undefined = findFigure(state, id);
    return (
      start !== undefined &&
      figure !== undefined &&
      Math.hypot(figure.x - start.x, figure.z - start.z) >= WALK_DISTANCE
    );
  };
  await sendKey(session, context, 'keyDown', 'd');
  try {
    await waitFor(
      () => readPageState(session, context),
      hasWalked,
      ACTION_TIMEOUT,
      (state: PageState) =>
        'With D held down once it has connected again, a page moves its ' +
        `player from ${JSON.stringify(start)} to ` +
        `${JSON.stringify(findFigure(state, id))}.`,
    );
  } finally {
    await sendKey(session, context, 'keyUp', 'd');
  }
  await session.send('browsingContext.close', { context });
}

/**
 * Reads the identifier of the player of a page, as its panel tells it.
 *
 * @param {PageState} state - What the page tells.
 * @returns {number} The identifier, or `NaN` while the page has no player.
 */
function readPlayerId(state: PageState): number {
  return Number(/^#(\d+)/.exec(state.panel.Player ?? '')?.[1]);
}

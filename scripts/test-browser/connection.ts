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
 *   its server, that its server turns away, that loses its server and
 *   connects again, or that loses its connection and has its player back,
 *   and a page that stays connected as its player walks under the trailing
 *   camera.
 */

import { connect, createServer } from 'node:net';
import type { Server, Socket } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

import type { PlayerState } from '@clovervale/shared';

import type { FigureView } from '@clovervale/client/debug-contract';

import type { BidiSession } from './bidi.ts';
import type { ClientServer } from './client-server.ts';
import {
  ACTION_TIMEOUT,
  HELD_TIME,
  KEYS,
  NIGHT_CLOCK,
  PAGE_TIMEOUT,
  POLL_INTERVAL,
  VIEW_SETTLE_DURATION,
  WALK_DISTANCE,
} from './constants.ts';
import { checkBrowserKeys } from './help.ts';
import { walkToClover } from './inventory.ts';
import {
  evaluateInPage,
  findFigure,
  loadClient,
  readPageState,
  sendKey,
  sendKeys,
  setControl,
  tapKey,
  waitFor,
} from './page.ts';
import type { PageState } from './page.ts';
import {
  cleanups,
  startGameServer,
  startStoppableGameServer,
} from './processes.ts';
import type { StoppableServer } from './processes.ts';

/** What the notice that the village is full tells, in English. */
const FULL_NOTICE_TEXT = 'The village is too crowded. Please come back later.';
/** What the notice that the connection is lost tells, in English. */
const LOST_NOTICE_TEXT = 'Lost connection. Reconnecting…';

/**
 * The key values WebDriver gives the keys pressed at the notice of the
 * connection: Esc, Enter, the space bar and I.
 */
const NOTICE_KEYS: readonly string[] = [
  KEYS.escape,
  KEYS.enter,
  ' ',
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
  /**
   * Whether the help sheet, its welcome, the bag or the settings menu is
   * open.
   */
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
  const others = [
    '.help-sheet',
    '.help-welcome',
    '.bag-window',
    '.settings-menu',
  ].map(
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
 * Enter, the space bar and I are pressed, none of which opens anything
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
      `After Esc, Enter, the space bar and I, ${name} shows ` +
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
 * space bar and I are pressed, none of which opens anything over play,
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
  await Promise.all(
    contexts.map((context: string) =>
      session.send('browsingContext.close', { context }),
    ),
  );
}

/**
 * Checks that a page whose server stops tells it is disconnected in its
 * panel and that the connection is lost in a notice over the game, on top
 * in the middle of the page, its veil over the game, which stays as Esc,
 * Enter, the space bar and I are pressed and leaves the keys of the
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

/** A relay between the pages and a game server, which can cut them off. */
export interface Relay {
  /** The port the relay listens on. */
  readonly port: number;
  /** Cuts off every connection through the relay, which goes on listening. */
  readonly drop: () => void;
}

/**
 * Starts a relay on a free port that passes every connection on to a game
 * server and back, to be stopped on cleanup.
 *
 * @param {number} target - The port the game server listens on.
 * @returns {Promise<Relay>} The relay, once it listens.
 */
export async function startRelay(target: number): Promise<Relay> {
  const sockets = new Set<Socket>();
  const relay: Server = createServer((incoming: Socket) => {
    const outgoing: Socket = connect(target, '127.0.0.1');
    for (const [socket, other] of [
      [incoming, outgoing],
      [outgoing, incoming],
    ] as const) {
      sockets.add(socket);
      socket.pipe(other);
      socket.on('error', () => {
        socket.destroy();
      });
      socket.on('close', () => {
        sockets.delete(socket);
        other.destroy();
      });
    }
  });
  await new Promise<void>((resolve, reject) => {
    relay.once('error', reject);
    relay.listen(0, '127.0.0.1', () => {
      relay.off('error', reject);
      resolve();
    });
  });
  const drop = (): void => {
    for (const socket of sockets) {
      socket.destroy();
    }
  };
  cleanups.push(
    () =>
      new Promise<void>((resolve) => {
        drop();
        relay.close(() => {
          resolve();
        });
      }),
  );
  const address = relay.address();
  return {
    port: address === null || typeof address === 'string' ? 0 : address.port,
    drop,
  };
}

/** How a page shows its player and its bag. */
interface PlayerLook {
  /** The identifier of the player, as the panel tells it, or `NaN`. */
  readonly id: number;
  /** The player in the latest snapshot, if it is there. */
  readonly own: PlayerState | null;
  /** The kind of item in each slot the page shows, or `''` if empty. */
  readonly slots: readonly string[];
  /** How the page shows its connection. */
  readonly connection: ConnectionLook;
}

/**
 * Reads how a page shows its player, its bag and its connection.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<PlayerLook>} How the page shows them.
 */
async function readPlayerLook(
  session: BidiSession,
  context: string,
): Promise<PlayerLook> {
  const connection: ConnectionLook = await readConnectionLook(
    session,
    context,
  );
  const id: number = readPlayerId(connection.state);
  const { players, slots } = JSON.parse(
    await evaluateInPage(
      session,
      context,
      `JSON.stringify({
        players: window.clovervale.listLatestPlayers(),
        slots: [...document.querySelectorAll('.bag-slot')]
          .map((slot) => slot.dataset.kind ?? ''),
      })`,
    ),
  ) as { players: PlayerState[]; slots: string[] };
  const own: PlayerState | null =
    players.find((player: PlayerState) => player.id === id) ?? null;
  return { id, own, slots, connection };
}

/**
 * Describes how a page shows its player, its bag and its connection, for an
 * error message.
 *
 * @param {PlayerLook} look - How the page shows them.
 * @returns {string} The description.
 */
function describePlayerLook(look: PlayerLook): string {
  const { own } = look;
  const player: string =
    own === null
      ? `player ${String(look.id)} nowhere`
      : `player ${String(look.id)} at x ${own.x.toFixed(3)}, ` +
        `z ${own.z.toFixed(3)}`;
  return (
    `${player}, the slots ${JSON.stringify(look.slots)}, ` +
    describeConnectionLook(look.connection)
  );
}

/**
 * Checks that a page whose connection drops while its server runs on has
 * its player back once it has connected again by itself: the same player,
 * standing where it stood, with the same bag.
 *
 * The page connects through a relay that cuts its connection off, once its
 * player has walked away from where it came in and picked a four-leaf
 * clover; the page tells the connection is lost, and connects again.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show it in time.
 */
export async function checkDroppedConnection(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const relay: Relay = await startRelay(await startGameServer([]));
  const url: string = clientServer.addSite(
    'dropped',
    `ws://127.0.0.1:${String(relay.port)}`,
  );
  const created = (await session.send('browsingContext.create', {
    type: 'window',
  })) as { context: string };
  const { context } = created;
  const name = 'a page whose connection is to drop';
  await loadClient(session, context, url, name);
  // The walk with the keys goes along the ways of the world under a camera
  // that keeps its heading, as on the pages of the other checks.
  await setControl(session, context, 'Trailing camera', false);
  const id: number = readPlayerId(await readPageState(session, context));
  await walkToClover(session, context, id, name);
  await tapKey(session, context, ' ');
  const look = (): Promise<PlayerLook> => readPlayerLook(session, context);
  const before: PlayerLook = await waitFor(
    look,
    (seen: PlayerLook) =>
      seen.slots.includes('clover') && seen.own?.action === 'Idle',
    ACTION_TIMEOUT,
    (seen: PlayerLook) =>
      `With the space bar pressed by a clover, ${name} shows ` +
      `${describePlayerLook(seen)}.`,
  );

  relay.drop();
  await waitFor(
    look,
    (seen: PlayerLook) =>
      seen.connection.state.panel.Server === 'disconnected' &&
      isNoticeShown(seen.connection.notice, LOST_NOTICE_TEXT),
    ACTION_TIMEOUT,
    (seen: PlayerLook) =>
      `Once its connection has dropped, ${name} shows ` +
      `${describePlayerLook(seen)}.`,
  );
  await waitFor(
    look,
    (seen: PlayerLook) =>
      (seen.connection.state.panel.Server ?? '').startsWith('connected') &&
      !seen.connection.notice.isShown &&
      seen.id === id &&
      seen.own !== null &&
      before.own !== null &&
      Math.hypot(seen.own.x - before.own.x, seen.own.z - before.own.z) <
        1e-6 &&
      JSON.stringify(seen.slots) === JSON.stringify(before.slots),
    PAGE_TIMEOUT,
    (seen: PlayerLook) =>
      `Once it has connected again, ${name} shows ` +
      `${describePlayerLook(seen)}, where it showed ` +
      `${describePlayerLook(before)} before its connection dropped.`,
  );
  await session.send('browsingContext.close', { context });
}

/**
 * How long a player walks diagonally under the trailing camera in the
 * check, in milliseconds, which is well past the time a page that tells its
 * server of a move at every frame takes to use up what the server allows.
 */
const TRAILING_WALK_DURATION = 15_000;

/**
 * How far the trailing camera is to turn at least as the player walks
 * diagonally under it, in degrees, for the check to tell anything.
 */
const TRAILING_TURN = 90;

/**
 * Checks that a page whose player walks diagonally under the trailing
 * camera, which turns as it follows the player, stays connected and shows
 * no notice of the connection the whole time.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page loses its connection, or its camera does not
 *   turn.
 */
export async function checkTrailingWalk(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const port: number = await startGameServer([]);
  const url: string = clientServer.addSite(
    'trailing',
    `ws://127.0.0.1:${String(port)}`,
  );
  const created = (await session.send('browsingContext.create', {
    type: 'window',
  })) as { context: string };
  const { context } = created;
  const name = 'a page whose player walks under the trailing camera';
  await loadClient(session, context, url, name);
  await setControl(session, context, 'Trailing camera', true);
  const readHeading = async (): Promise<number> =>
    Number(
      await evaluateInPage(
        session,
        context,
        'String(window.clovervale.describeHeading())',
      ),
    );
  let heading: number = await readHeading();
  let turned = 0;
  await sendKeys(session, context, 'keyDown', ['w', 'd']);
  try {
    const start: number = Date.now();
    while (Date.now() < start + TRAILING_WALK_DURATION) {
      await sleep(POLL_INTERVAL);
      const look: ConnectionLook = await readConnectionLook(session, context);
      const seconds: string = ((Date.now() - start) / 1000).toFixed(1);
      if (
        !(look.state.panel.Server ?? '').startsWith('connected') ||
        look.notice.isShown
      ) {
        throw new Error(
          `With W and D held down for ${seconds} seconds under the ` +
            `trailing camera, ${name} shows ${describeConnectionLook(look)}.`,
        );
      }
      const next: number = await readHeading();
      // The turn since the last look, above -180 and up to 180 degrees.
      const turn: number = (((next - heading) % 360) + 360) % 360;
      turned += Math.abs(turn > 180 ? turn - 360 : turn);
      heading = next;
    }
  } finally {
    await sendKeys(session, context, 'keyUp', ['w', 'd']);
  }
  if (turned < TRAILING_TURN) {
    throw new Error(
      `With W and D held down under the trailing camera, ${name} turns ` +
        `its camera by ${turned.toFixed(1)} degrees in all.`,
    );
  }
  await session.send('browsingContext.close', { context });
}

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/17
// AI assistance: Claude Code (Anthropic)

/**
 * @module bots/tests/bot Tests for the bot.
 */

import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { WebSocketServer } from 'ws';

import {
  DEFAULT_MAX_CONNECTIONS,
  DEFAULT_PEER_LIMITS,
  startServer,
} from '@clovervale/server';
import type { RunningServer } from '@clovervale/server';
import {
  DEFAULT_DAY_LENGTH,
  DEFAULT_DAY_ORIGIN,
  PLAYER_HEALTH,
  SERVER_FULL_CLOSE_CODE,
  createWelcomeMessage,
  decodeServerMessage,
  encodeServerMessage,
  findSpawnPoint,
} from '@clovervale/shared';
import type {
  GroundVector,
  PhraseCode,
  PlayerState,
  ServerMessage,
} from '@clovervale/shared';

import { DEFAULT_RESTART, startBot } from '../src/bot.ts';
import type { RestartSettings, RunningBot } from '../src/bot.ts';
import type { PatrolSettings } from '../src/patroller.ts';
import { SPEAK_CHANCE, STEP_DISTANCE } from '../src/patrol.ts';

/** How long a test waits for something at most, in milliseconds. */
const WAIT_TIMEOUT = 8000;

/** How long a test may take, in milliseconds. */
const TEST_TIMEOUT = 10_000;

/** Where the first player to enter the village stands. */
const START: GroundVector = findSpawnPoint(0);

/** Two points near where the first player enters the village. */
const POINTS: readonly GroundVector[] = [
  { x: START.x, z: START.z + 0.6 },
  { x: START.x + 1, z: START.z + 0.6 },
];

/**
 * A patrol between the two points, which starts with the first and stays
 * at each for half a second.
 */
const PATROL: PatrolSettings = {
  points: POINTS,
  minPause: 500,
  maxPause: 500,
  drawRandom: () => 0,
};

/** A phrase a watcher heard a player say. */
interface HeardPhrase {
  /** The identifier of the player who said it. */
  readonly player: number;
  /** The code of the phrase. */
  readonly code: PhraseCode;
  /** The number of snapshots the watcher had gotten by then. */
  readonly snapshotCount: number;
}

/**
 * A peer that only watches the snapshots of a server, and hears what the
 * players near its own say.
 */
interface Watcher {
  /** Every snapshot of the players so far, the latest last. */
  readonly snapshots: (readonly PlayerState[])[];
  /** Every phrase heard so far, the latest last. */
  readonly phrases: HeardPhrase[];
  /** Disconnects the watcher. */
  readonly close: () => void;
}

/**
 * Connects a watcher to a server.
 *
 * @param {string} url - The WebSocket URL of the server.
 * @returns {Watcher} The watcher.
 */
function watchServer(url: string): Watcher {
  const socket = new WebSocket(url);
  const snapshots: (readonly PlayerState[])[] = [];
  const phrases: HeardPhrase[] = [];
  socket.addEventListener('message', (event) => {
    const message: ServerMessage = decodeServerMessage(String(event.data));
    if (message.type === 'snapshot') {
      snapshots.push(message.players);
    }
    if (message.type === 'phrased') {
      const { player, code } = message;
      phrases.push({ player, code, snapshotCount: snapshots.length });
    }
  });
  return {
    snapshots,
    phrases,
    close: () => {
      socket.close();
    },
  };
}

/** A bot as a watcher sees it. */
interface WatchedBot {
  /** The watcher. */
  readonly watcher: Watcher;
  /** Finds the bot in the latest snapshot, if it is there. */
  readonly findBot: () => PlayerState | undefined;
}

/**
 * How many snapshots a watcher had gotten when a bot arrived at a point and
 * when it set off again.
 */
interface Stay {
  /** The number of snapshots once the bot had arrived. */
  readonly arrival: number;
  /** The number of snapshots once the bot had set off again. */
  readonly departure: number;
}

/**
 * Waits until something is true.
 *
 * @param {() => boolean} isAwaited - Tells whether it is true.
 * @returns {Promise<void>} A promise fulfilled once it is true, or rejected
 *   if it is not in time.
 */
async function waitUntil(isAwaited: () => boolean): Promise<void> {
  const deadline: number = Date.now() + WAIT_TIMEOUT;
  while (!isAwaited()) {
    if (Date.now() > deadline) {
      throw new Error('What was awaited did not happen in time.');
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/**
 * Finds a player in a snapshot.
 *
 * @param {(readonly PlayerState[]) | undefined} players - The players of the
 *   snapshot, if there is one.
 * @param {number} id - The identifier of the player.
 * @returns {PlayerState | undefined} The player, if it is there.
 */
function findPlayer(
  players: readonly PlayerState[] | undefined,
  id: number,
): PlayerState | undefined {
  return players?.find((player: PlayerState) => player.id === id);
}

/**
 * Tells whether a player stands idle at a point, within half a step.
 *
 * @param {PlayerState | undefined} player - The player, if there is one.
 * @param {GroundVector} point - The point.
 * @returns {boolean} Whether the player stands there.
 */
function isIdleAt(
  player: PlayerState | undefined,
  point: GroundVector,
): boolean {
  return (
    player?.action === 'Idle' &&
    Math.hypot(player.x - point.x, player.z - point.z) <=
      STEP_DISTANCE / 2 + 1e-9
  );
}

/**
 * Measures how far a point is from a line segment.
 *
 * @param {GroundVector} point - The point.
 * @param {GroundVector} start - One end of the segment.
 * @param {GroundVector} end - The other end of the segment.
 * @returns {number} The distance.
 */
function measureOffset(
  point: GroundVector,
  start: GroundVector,
  end: GroundVector,
): number {
  const dx: number = end.x - start.x;
  const dz: number = end.z - start.z;
  const projection: number =
    ((point.x - start.x) * dx + (point.z - start.z) * dz) /
    (dx ** 2 + dz ** 2);
  const along: number = Math.min(Math.max(projection, 0), 1);
  return Math.hypot(
    point.x - (start.x + along * dx),
    point.z - (start.z + along * dz),
  );
}

/**
 * Makes a pattern of a line of the log, which never gives an address.
 *
 * @param {number | null} id - The number of the player, or `null` if there
 *   is none.
 * @param {string} message - What the line says.
 * @returns {RegExp} The pattern.
 */
function matchLine(id: number | null, message: string): RegExp {
  const text: string = message.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    String.raw`^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2} - ` +
      `${id === null ? '-' : `Player#${String(id)}`} ${text}$`,
  );
}

/**
 * Counts the lines of the log that match a pattern.
 *
 * @param {'log' | 'error'} method - The console method that wrote them.
 * @param {RegExp} line - The pattern of the lines.
 * @returns {number} The number of lines.
 */
function countLines(method: 'log' | 'error', line: RegExp): number {
  const calls: unknown[][] =
    method === 'log'
      ? vi.mocked(console.log).mock.calls
      : vi.mocked(console.error).mock.calls;
  return calls.filter((call: unknown[]) => line.test(String(call[0])))
    .length;
}

// The log stays silent for the whole file, since a server or a bot may
// still log as a test ends.
beforeAll(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

beforeEach(() => {
  vi.mocked(console.log).mockClear();
  vi.mocked(console.error).mockClear();
});

describe('startBot', () => {
  let server: RunningServer | null;
  let url: string;
  const cleanups: (() => void)[] = [];

  beforeEach(async () => {
    server = await startServer(
      0,
      { origin: DEFAULT_DAY_ORIGIN, length: DEFAULT_DAY_LENGTH },
      DEFAULT_PEER_LIMITS,
      DEFAULT_MAX_CONNECTIONS,
    );
    url = `ws://localhost:${String(server.port)}`;
  });

  afterEach(async () => {
    for (const cleanUp of cleanups.splice(0)) {
      cleanUp();
    }
    await server?.stop();
  });

  /**
   * Starts a bot that is stopped after the test.
   *
   * @param {PatrolSettings} [patrol] - How the bot patrols.
   * @param {RestartSettings} [restart] - When the bot starts over.
   * @returns {Promise<RunningBot>} The bot.
   */
  const startTestBot = async (
    patrol?: PatrolSettings,
    restart?: RestartSettings,
  ): Promise<RunningBot> => {
    const bot: RunningBot = await startBot(url, patrol, restart);
    cleanups.push(() => {
      bot.stop();
    });
    return bot;
  };

  /**
   * Watches a bot, with the watcher closed after the test.
   *
   * @param {RunningBot} bot - The bot.
   * @returns {WatchedBot} The bot as the watcher sees it.
   */
  const watchBot = (bot: RunningBot): WatchedBot => {
    const watcher: Watcher = watchServer(url);
    cleanups.push(watcher.close);
    return {
      watcher,
      findBot: (): PlayerState | undefined =>
        findPlayer(watcher.snapshots.at(-1), bot.playerId),
    };
  };

  /**
   * Waits until a bot arrives at a point and sets off again.
   *
   * @param {WatchedBot} watched - The bot as a watcher sees it.
   * @param {GroundVector} point - The point.
   * @returns {Promise<Stay>} A promise fulfilled with the snapshot counts
   *   at its arrival and departure, or rejected if it does not arrive and
   *   set off in time.
   */
  const waitForStay = async (
    { watcher, findBot }: WatchedBot,
    point: GroundVector,
  ): Promise<Stay> => {
    await waitUntil(() => isIdleAt(findBot(), point));
    const arrival: number = watcher.snapshots.length;
    await waitUntil(() => findBot()?.action === 'Walk');
    const departure: number = watcher.snapshots.length;
    return { arrival, departure };
  };

  it(
    'walks straight to a point, stays there, and walks on to another',
    async () => {
      const bot: RunningBot = await startTestBot(PATROL);
      const watched: WatchedBot = watchBot(bot);
      const { watcher, findBot }: WatchedBot = watched;
      const [first, second] = POINTS as [GroundVector, GroundVector];

      const { arrival, departure }: Stay = await waitForStay(watched, first);
      await waitUntil(() => isIdleAt(findBot(), second));

      // Half a second is about five snapshots.
      expect(departure - arrival).toBeGreaterThanOrEqual(3);
      for (const players of watcher.snapshots) {
        const player: PlayerState | undefined = findPlayer(
          players,
          bot.playerId,
        );
        if (player === undefined) {
          continue;
        }
        const offset: number = Math.min(
          measureOffset(player, START, first),
          measureOffset(player, first, second),
        );
        expect(offset).toBeLessThan(1e-6);
      }
    },
    TEST_TIMEOUT,
  );

  it(
    'sets out again when it gets nowhere or somewhere else',
    async () => {
      const [first] = POINTS as [GroundVector];
      const ways: (GroundVector[] | null)[] = [
        [{ x: first.x + 1, z: first.z }],
        null,
      ];
      let count = 0;
      const bot: RunningBot = await startTestBot({
        ...PATROL,
        findPath: (from: GroundVector, to: GroundVector) => {
          count++;
          return ways.length > 0 ? (ways.shift() ?? null) : [to];
        },
      });
      const watcher: Watcher = watchServer(url);
      cleanups.push(watcher.close);
      await waitUntil(() =>
        isIdleAt(findPlayer(watcher.snapshots.at(-1), bot.playerId), first),
      );
      expect(count).toBe(3);
    },
    TEST_TIMEOUT,
  );

  it(
    'drinks from the fountain when its health is low, then patrols on',
    async () => {
      const bot: RunningBot = await startTestBot({
        ...PATROL,
        thirstyHealth: PLAYER_HEALTH,
      });
      const { watcher, findBot }: WatchedBot = watchBot(bot);
      const [first] = POINTS as [GroundVector];

      await waitUntil(() => findBot()?.action === 'Drink');
      await waitUntil(() => isIdleAt(findBot(), first));
      const drinks: number = new Set(
        watcher.snapshots
          .map((players: readonly PlayerState[]) =>
            findPlayer(players, bot.playerId),
          )
          .filter(
            (player: PlayerState | undefined) => player?.action === 'Drink',
          )
          .map((player: PlayerState | undefined) => player?.actionCount),
      ).size;
      expect(drinks).toBe(1);
    },
    TEST_TIMEOUT * 2,
  );

  it(
    'says its lines at a point in turn, a second into a longer stay',
    async () => {
      const [first, second] = POINTS as [GroundVector, GroundVector];
      const bot: RunningBot = await startTestBot({
        ...PATROL,
        points: [
          { ...first, lines: [['swordPrice'], ['askEmma', 'askBasil']] },
          second,
        ],
      });
      const watched: WatchedBot = watchBot(bot);
      const { watcher }: WatchedBot = watched;

      const { arrival, departure }: Stay = await waitForStay(watched, first);
      await waitUntil(() => watcher.phrases.length === 2);

      expect(
        watcher.phrases.map(({ player, code }: HeardPhrase) => [player, code]),
      ).toEqual([
        [bot.playerId, 'swordPrice'],
        [bot.playerId, 'askEmma'],
      ]);
      // A second is about ten snapshots, and half a second about five.
      const spoken: number = watcher.phrases[0]?.snapshotCount ?? 0;
      expect(spoken - arrival).toBeGreaterThanOrEqual(7);
      expect(departure - spoken).toBeGreaterThanOrEqual(3);
      for (const players of watcher.snapshots.slice(arrival, spoken)) {
        expect(isIdleAt(findPlayer(players, bot.playerId), first)).toBe(true);
      }
    },
    TEST_TIMEOUT,
  );

  it(
    'says nothing when it does not chance to, and stays no longer',
    async () => {
      const [first, second] = POINTS as [GroundVector, GroundVector];
      const bot: RunningBot = await startTestBot({
        ...PATROL,
        points: [{ ...first, lines: [['swordPrice'], ['askEmma']] }, second],
        drawRandom: () => SPEAK_CHANCE,
      });
      const watched: WatchedBot = watchBot(bot);
      const { watcher, findBot }: WatchedBot = watched;

      const { arrival, departure }: Stay = await waitForStay(watched, first);
      await waitUntil(() => isIdleAt(findBot(), second));
      await waitForStay(watched, first);

      expect(watcher.phrases).toEqual([]);
      // Half a second is about five snapshots, where a bot that speaks
      // stays for about fifteen.
      expect(departure - arrival).toBeLessThanOrEqual(9);
    },
    TEST_TIMEOUT,
  );

  it(
    'starts over as a new player after a random while, and again after',
    async () => {
      const watcher: Watcher = watchServer(url);
      cleanups.push(watcher.close);
      const draws: number[] = [0.25, 0.5];
      const bot: RunningBot = await startTestBot(PATROL, {
        minDelay: 400,
        maxDelay: 1200,
        drawRandom: () => draws.shift() ?? 0.99,
      });
      let since: number = performance.now();
      for (const delay of [600, 800]) {
        const previous: number = bot.playerId;
        await waitUntil(() => bot.playerId !== previous);
        expect(bot.id).toBe(bot.playerId);
        expect(
          countLines('log', matchLine(previous, 'Quit the game.')),
        ).toBe(1);
        expect(
          countLines('log', matchLine(bot.playerId, 'Joined the game.')),
        ).toBe(1);
        const elapsed: number = performance.now() - since;
        since = performance.now();
        expect(elapsed).toBeGreaterThanOrEqual(delay - 100);
        expect(elapsed).toBeLessThan(delay + 500);
        await waitUntil(() => {
          const players: readonly PlayerState[] | undefined =
            watcher.snapshots.at(-1);
          return (
            findPlayer(players, bot.playerId) !== undefined &&
            findPlayer(players, previous) === undefined
          );
        });
      }
    },
    TEST_TIMEOUT,
  );

  it('logs that it joined the game, as its player', async () => {
    const bot: RunningBot = await startTestBot(PATROL);
    expect(bot.peerAddress).toBeNull();
    expect(bot.id).toBe(bot.playerId);
    expect(countLines('log', matchLine(bot.id, 'Joined the game.'))).toBe(1);
  });

  it('leaves the village when stopped', async () => {
    const watcher: Watcher = watchServer(url);
    cleanups.push(watcher.close);
    const bot: RunningBot = await startBot(url, PATROL);
    await waitUntil(
      () => findPlayer(watcher.snapshots.at(-1), bot.playerId) !== undefined,
    );
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
    await waitUntil(
      () => findPlayer(watcher.snapshots.at(-1), bot.playerId) === undefined,
    );
  });

  it('fails once the server disconnects it', async () => {
    const bot: RunningBot = await startBot(url, PATROL);
    await server?.stop();
    server = null;
    await expect(bot.finished).rejects.toThrow('disconnected');
    expect(
      countLines(
        'error',
        matchLine(bot.playerId, 'The server disconnected the bot.'),
      ),
    ).toBe(1);
  });

  it('fails when no server is listening', async () => {
    await server?.stop();
    server = null;
    await expect(startBot(url)).rejects.toThrow();
    expect(
      countLines(
        'error',
        matchLine(null, 'The connection to the server failed.'),
      ),
    ).toBe(1);
  });
});

describe('startBot on a full server', () => {
  let server: RunningServer;
  let url: string;

  beforeEach(async () => {
    server = await startServer(
      0,
      { origin: DEFAULT_DAY_ORIGIN, length: DEFAULT_DAY_LENGTH },
      DEFAULT_PEER_LIMITS,
      1,
    );
    url = `ws://localhost:${String(server.port)}`;
  });

  afterEach(async () => {
    await server.stop();
  });

  it('fails saying the server is full', async () => {
    const bot: RunningBot = await startBot(url, PATROL);
    await expect(startBot(url, PATROL)).rejects.toThrow('The server is full.');
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
  });

  it('starts over, its old player gone before its new one comes', async () => {
    const bot: RunningBot = await startBot(url, PATROL, {
      minDelay: 300,
      maxDelay: 300,
      drawRandom: () => 0,
    });
    const first: number = bot.playerId;
    await Promise.race([
      waitUntil(() => bot.playerId !== first),
      bot.finished,
    ]);
    expect(bot.playerId).not.toBe(first);
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
  });
});

describe('startBot told to stop as it starts over', () => {
  let sockets: WebSocketServer;
  let url: string;

  beforeEach(async () => {
    sockets = new WebSocketServer({ port: 0 });
    await once(sockets, 'listening');
    const address: AddressInfo | string | null = sockets.address();
    if (address === null || typeof address === 'string') {
      throw new TypeError('The server is not listening on a port.');
    }
    url = `ws://localhost:${String(address.port)}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      sockets.close(() => {
        resolve();
      });
    });
  });

  it('finishes normally when it cannot get back in', async () => {
    const holder: { bot: RunningBot | null } = { bot: null };
    let count = 0;
    // The server welcomes the first player, and turns the bot away as it
    // starts over, once it has been told to stop.
    sockets.on('connection', (socket) => {
      count++;
      if (count === 1) {
        const day = { origin: DEFAULT_DAY_ORIGIN, length: DEFAULT_DAY_LENGTH };
        socket.send(
          encodeServerMessage(createWelcomeMessage(1, day, 'A'.repeat(43))),
        );
        return;
      }
      holder.bot?.stop();
      socket.close(SERVER_FULL_CLOSE_CODE, 'The village is full.');
    });
    const bot: RunningBot = await startBot(url, PATROL, {
      minDelay: 200,
      maxDelay: 200,
      drawRandom: () => 0,
    });
    holder.bot = bot;
    await expect(bot.finished).resolves.toBeUndefined();
    expect(count).toBe(2);
  });
});

describe('startBot with a bot key', () => {
  let sockets: WebSocketServer;
  let url: string;
  /** The Authorization headers of the connections, in order. */
  const authorizations: (string | undefined)[] = [];

  beforeEach(async () => {
    authorizations.length = 0;
    sockets = new WebSocketServer({ port: 0 });
    await once(sockets, 'listening');
    const address: AddressInfo | string | null = sockets.address();
    if (address === null || typeof address === 'string') {
      throw new TypeError('The server is not listening on a port.');
    }
    url = `ws://localhost:${String(address.port)}`;
    sockets.on('connection', (socket, request) => {
      authorizations.push(request.headers.authorization);
      const day = { origin: DEFAULT_DAY_ORIGIN, length: DEFAULT_DAY_LENGTH };
      socket.send(
        encodeServerMessage(createWelcomeMessage(1, day, 'A'.repeat(43))),
      );
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      sockets.close(() => {
        resolve();
      });
    });
  });

  it('sends its bot key as a bearer token', async () => {
    const bot: RunningBot = await startBot(
      url,
      PATROL,
      DEFAULT_RESTART,
      'a-secret-key',
    );
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
    expect(authorizations).toEqual(['Bearer a-secret-key']);
  });

  it('sends no Authorization header without a bot key', async () => {
    const bot: RunningBot = await startBot(url, PATROL);
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
    expect(authorizations).toEqual([undefined]);
  });
});

describe('startBot on a Unix socket file', () => {
  let dir: string;
  let socketPath: string;
  let server: RunningServer | null;

  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'clovervale-bots-'));
    socketPath = path.join(dir, 'clovervale.sock');
    server = await startServer(
      socketPath,
      { origin: DEFAULT_DAY_ORIGIN, length: DEFAULT_DAY_LENGTH },
      DEFAULT_PEER_LIMITS,
      DEFAULT_MAX_CONNECTIONS,
    );
  });

  afterEach(async () => {
    await server?.stop();
    rmSync(dir, { recursive: true, force: true });
  });

  it('enters the village through the socket file', async () => {
    const bot: RunningBot = await startBot(`ws+unix:${socketPath}`, PATROL);
    expect(Number.isInteger(bot.playerId)).toBe(true);
    bot.stop();
    await expect(bot.finished).resolves.toBeUndefined();
  });

  it('fails when no server is listening on the socket file', async () => {
    await server?.stop();
    server = null;
    await expect(startBot(`ws+unix:${socketPath}`)).rejects.toThrow();
  });
});

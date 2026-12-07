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
 * @module bots/bot A headless peer of the game server, whose player
 *   patrols the village, says something there now and then, and starts
 *   over every once in a while.
 */

import { WebSocket } from 'ws';

import {
  SERVER_FULL_CLOSE_CODE,
  createQuitMessage,
  decodeServerMessage,
  encodeClientMessage,
  findOwnHealth,
  isCurrentWelcome,
} from '@clovervale/shared';
import type { ClientMessage, ServerMessage } from '@clovervale/shared';
import { log } from '@clovervale/shared/node';
import type { LogSource } from '@clovervale/shared/node';

import { DEFAULT_PATROL, Patroller } from './patroller.ts';
import type { PatrolSettings } from './patroller.ts';

/**
 * A bot connected to a game server, which is the source of its lines in the
 * log.
 */
export interface RunningBot extends LogSource {
  /**
   * The number of the player of the bot, or `null` while it has none, as
   * after its player quits to start over until its new one is welcomed.
   */
  readonly id: number | null;
  /**
   * The address of the peer, which there is none of, as the bot always
   * connects to the one server it is set up for.
   */
  readonly peerAddress: null;
  /** Whether the bot is left out of the log, which it never is. */
  readonly isSilent: false;
  /**
   * The identifier of the player of the bot, which is that of its new
   * player each time it starts over.
   */
  readonly playerId: number;
  /**
   * Settles once the bot has left the server: fulfilled if it was stopped,
   * or rejected if the server disconnected it or misbehaved, or it could
   * not come back as it started over.
   */
  readonly finished: Promise<void>;
  /** Stops the bot, which leaves the server. */
  stop(): void;
}

/** When a bot starts over. */
export interface RestartSettings {
  /**
   * The shortest time the bot plays a player before it starts over, in
   * milliseconds.
   */
  readonly minDelay: number;
  /**
   * The longest time the bot plays a player before it starts over, in
   * milliseconds.
   */
  readonly maxDelay: number;
  /** Gives a random number from 0 up to but not including 1. */
  readonly drawRandom: () => number;
}

/**
 * When a bot starts over unless told otherwise: five to ten minutes after
 * it enters the game, or after it last started over.
 */
export const DEFAULT_RESTART: RestartSettings = {
  minDelay: 5 * 60_000,
  maxDelay: 10 * 60_000,
  drawRandom: Math.random,
};

/** Whom the log of a bot is about, as it learns its player. */
interface BotSource extends LogSource {
  /** The number of the player of the bot, or `null` while it has none. */
  id: number | null;
  /** The address of the peer, which there is none of. */
  readonly peerAddress: null;
  /** Whether the bot is left out of the log, which it never is. */
  readonly isSilent: false;
}

/** A player of a bot, on a connection of its own to a game server. */
interface BotPlayer {
  /** The identifier of the player. */
  readonly playerId: number;
  /**
   * Settles once the connection has closed: fulfilled if the bot closed
   * it, or rejected if the server disconnected it or misbehaved.
   */
  readonly finished: Promise<void>;
  /**
   * Has the player quit the game for good, as a player who starts over
   * does, and closes the connection.
   *
   * @returns {Promise<void>} The promise that settles once the connection
   *   has closed, as {@link BotPlayer.finished}.
   */
  quit(): Promise<void>;
  /** Closes the connection, which leaves the server. */
  close(): void;
}

/**
 * Starts a bot that connects to a game server as a player, and patrols
 * forever, as a {@link Patroller} has it.
 *
 * The bot starts over at a random time between the shortest and the
 * longest delay of its restart settings after it is welcomed, and again
 * each time after it comes back, the way a player starts the game over:
 * its player quits the game for good, and the bot comes back as a new
 * player, with an appearance the server chooses anew.
 *
 * The bot logs as its player joins the game and quits it to start over,
 * and logs its errors, with itself as the source.
 *
 * @param {string} url - The WebSocket URL of the server, or its Unix
 *   socket file as a ws+unix: URL, as in `ws+unix:/run/game.sock`.
 * @param {PatrolSettings} [patrol] - How the bot patrols, or between the
 *   points of interest of the village by default.
 * @param {RestartSettings} [restart] - When the bot starts over, or as
 *   {@link DEFAULT_RESTART} tells by default.
 * @param {string | null} [botKey] - The secret key the bot connects with,
 *   sent as `Authorization: Bearer <key>`, or `null` to send none, by
 *   default.
 * @returns {Promise<RunningBot>} The bot, once the server has welcomed it.
 * @throws {Error} If the bot cannot connect, the server is full, or the
 *   server leaves, speaks another protocol version or misbehaves before it
 *   welcomes the bot.
 */
export async function startBot(
  url: string,
  patrol: PatrolSettings = DEFAULT_PATROL,
  restart: RestartSettings = DEFAULT_RESTART,
  botKey: string | null = null,
): Promise<RunningBot> {
  const source: BotSource = { id: null, peerAddress: null, isSilent: false };
  let player: BotPlayer;
  try {
    player = await joinGame(url, patrol, botKey, source);
  } catch (error: unknown) {
    log('error', error instanceof Error ? error.message : error, source);
    throw error;
  }
  let timer: NodeJS.Timeout | null = null;
  let isStopping = false;
  // The bot can be told to stop at any time, even while it starts over, so
  // whether it has been told to is checked again after each wait.
  const isToldToStop = (): boolean => isStopping;
  const finished: PromiseWithResolvers<void> = Promise.withResolvers();
  // Whoever does not wait for the bot to finish need not hear of it, but
  // the log does.
  finished.promise.catch((error: unknown) => {
    log('error', error instanceof Error ? error.message : error, source);
  });
  const startOver = async (): Promise<void> => {
    try {
      log('info', 'Quit the game.', source);
      const quitting: Promise<void> = player.quit();
      source.id = null;
      await quitting;
      if (isToldToStop()) {
        finished.resolve();
        return;
      }
      const next: BotPlayer = await joinGame(url, patrol, botKey, source);
      if (isToldToStop()) {
        next.close();
        await next.finished;
        finished.resolve();
        return;
      }
      follow(next);
    } catch (error: unknown) {
      // A bot told to stop has left, whether it got back in or failed to.
      if (isToldToStop()) {
        finished.resolve();
      } else {
        finished.reject(error);
      }
    }
  };
  const follow = (current: BotPlayer): void => {
    player = current;
    const { minDelay, maxDelay, drawRandom }: RestartSettings = restart;
    timer = setTimeout(
      () => {
        timer = null;
        void startOver();
      },
      minDelay + drawRandom() * (maxDelay - minDelay),
    );
    void current.finished.then(
      () => {
        if (isStopping) {
          finished.resolve();
        }
      },
      (error: unknown) => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        finished.reject(error);
      },
    );
  };
  follow(player);
  return {
    get id(): number | null {
      return source.id;
    },
    peerAddress: source.peerAddress,
    isSilent: source.isSilent,
    get playerId(): number {
      return player.playerId;
    },
    finished: finished.promise,
    stop: () => {
      isStopping = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      player.close();
    },
  };
}

/**
 * Connects to a game server as a new player, which patrols, as a
 * {@link Patroller} has it, until the connection closes.
 *
 * @param {string} url - The WebSocket URL of the server, or its Unix
 *   socket file as a ws+unix: URL.
 * @param {PatrolSettings} patrol - How the player patrols.
 * @param {string | null} botKey - The secret key the bot connects with, or
 *   `null` if none.
 * @param {BotSource} source - The source of the log of the bot, which
 *   takes the number of the player and logs that it joined the game once
 *   the server has welcomed it.
 * @returns {Promise<BotPlayer>} The player, once the server has welcomed
 *   it.
 * @throws {Error} If the bot cannot connect, the server is full, or the
 *   server leaves, speaks another protocol version or misbehaves before it
 *   welcomes the player.
 */
function joinGame(
  url: string,
  patrol: PatrolSettings,
  botKey: string | null,
  source: BotSource,
): Promise<BotPlayer> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, {
      headers: botKey === null ? {} : { Authorization: `Bearer ${botKey}` },
    });
    let playerId: number | null = null;
    let isStopping = false;
    const finished: PromiseWithResolvers<void> = Promise.withResolvers();
    // Whoever does not wait for the player to finish need not hear of it.
    finished.promise.catch(() => undefined);
    const fail = (error: Error): void => {
      reject(error);
      finished.reject(error);
    };
    const patroller = new Patroller(patrol, (message: ClientMessage) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(encodeClientMessage(message));
      }
    });

    socket.addEventListener('message', (event) => {
      let message: ServerMessage;
      try {
        // The server speaks in text, never in binary messages.
        if (typeof event.data !== 'string') {
          throw new TypeError('The message is not text.');
        }
        message = decodeServerMessage(event.data);
      } catch (error: unknown) {
        fail(new Error('The server misbehaved.', { cause: error }));
        socket.close();
        return;
      }
      if (message.type === 'snapshot') {
        if (playerId !== null) {
          patroller.observe(
            message.own,
            findOwnHealth(message, playerId),
            message.step,
            performance.now(),
          );
        }
        return;
      }
      // A bot does not fight, and learns its health from the snapshots, so
      // what happens does not concern it.  Nor does it ever go into another
      // map, so it is never told of one, nor talk to a villager, nor heed
      // what the players nearby say, nor keep a journal.
      if (
        message.type === 'events' ||
        message.type === 'map' ||
        message.type === 'speech' ||
        message.type === 'said' ||
        message.type === 'phrased' ||
        message.type === 'journal'
      ) {
        return;
      }
      if (!isCurrentWelcome(message)) {
        const version = String(message.protocolVersion);
        fail(new Error(`The server speaks protocol ${version}.`));
        socket.close();
        return;
      }
      playerId = message.playerId;
      source.id = playerId;
      log('info', 'Joined the game.', source);
      resolve({
        playerId,
        finished: finished.promise,
        quit: () => {
          isStopping = true;
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(encodeClientMessage(createQuitMessage()));
          }
          socket.close();
          return finished.promise;
        },
        close: () => {
          isStopping = true;
          socket.close();
        },
      });
    });
    socket.addEventListener('error', () => {
      if (playerId === null) {
        fail(new Error('The connection to the server failed.'));
      }
    });
    socket.addEventListener('close', (event) => {
      patroller.halt();
      if (event.code === SERVER_FULL_CLOSE_CODE) {
        fail(new Error('The server is full.'));
      } else if (playerId === null) {
        fail(new Error('The server left without a welcome.'));
      } else if (isStopping) {
        finished.resolve();
      } else {
        fail(new Error('The server disconnected the bot.'));
      }
    });
  });
}

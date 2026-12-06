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
 * @module server/sessions The players the server holds for its peers, each
 *   with the token its peer has it back with, and those whose peers have
 *   dropped, kept for a while.
 */

import { randomBytes } from 'node:crypto';

/** The number of random bytes a token is made of. */
const TOKEN_BYTES = 32;

/** A player the server holds, and the token its peer has it back with. */
interface Session {
  /** The token, which no other player has. */
  readonly token: string;
  /**
   * Lets the player go once its peer has been away too long, or `null`
   * while its peer is connected.
   */
  readonly timer: NodeJS.Timeout | null;
}

/**
 * The players the server holds, whether their peers are connected or have
 * dropped, each with the token its peer has it back with: random, so that
 * no other peer can guess it, and given to its peer alone.  A player whose
 * peer has dropped is held for a while, and then released.
 */
export class Sessions {
  /** How long a player whose peer has dropped is held, in milliseconds. */
  readonly #window: number;
  /** Lets a player go, once its peer has been away too long. */
  readonly #expire: (id: number) => void;
  /** The players held, by their identifiers. */
  readonly #sessions = new Map<number, Session>();
  /** The identifiers of the players held, by their tokens. */
  readonly #ids = new Map<string, number>();

  /**
   * Starts without players.
   *
   * @param {number} window - How long a player whose peer has dropped is
   *   held, in milliseconds; at 0 or less, it is released at once.
   * @param {(id: number) => void} expire - Lets a player go, once its peer
   *   has been away too long, by its identifier.
   */
  constructor(window: number, expire: (id: number) => void) {
    this.#window = window;
    this.#expire = expire;
  }

  /**
   * The number of players held, whether their peers are connected or have
   * dropped.
   *
   * @returns {number} The number of players.
   */
  get size(): number {
    return this.#sessions.size;
  }

  /**
   * Gives a player connected to a peer a new token, which the token it had
   * before, if any, no longer stands for.
   *
   * @param {number} id - The identifier of the player.
   * @returns {string} The token, 43 characters of base64url.
   */
  issue(id: number): string {
    this.#forgetToken(id);
    const token: string = randomBytes(TOKEN_BYTES).toString('base64url');
    this.#sessions.set(id, { token, timer: null });
    this.#ids.set(token, id);
    return token;
  }

  /**
   * Finds the player a token stands for, for a peer that hands it back,
   * which no longer has to be released if its peer had dropped.
   *
   * @param {string | null} token - The token, or `null` if the peer hands
   *   back none.
   * @returns {number | null} The identifier of the player, or `null` if
   *   the token stands for none, as it never does once its player is let
   *   go, or once the player has been given another.
   */
  claim(token: string | null): number | null {
    const id: number | undefined =
      token === null ? undefined : this.#ids.get(token);
    const session: Session | undefined =
      id === undefined ? undefined : this.#sessions.get(id);
    if (id === undefined || session === undefined) {
      return null;
    }
    if (session.timer !== null) {
      clearTimeout(session.timer);
      this.#sessions.set(id, { token: session.token, timer: null });
    }
    return id;
  }

  /**
   * Holds a player whose peer has dropped for as long as the server holds
   * such players, and then lets it go, unless a peer has claimed it by then.
   * A server that holds them for no time lets it go at once.
   *
   * @param {number} id - The identifier of the player.
   */
  park(id: number): void {
    const session: Session | undefined = this.#sessions.get(id);
    if (session === undefined) {
      return;
    }
    if (this.#window <= 0) {
      this.#letGo(id);
      return;
    }
    const timer: NodeJS.Timeout = setTimeout(() => {
      this.#letGo(id);
    }, this.#window);
    this.#sessions.set(id, { token: session.token, timer });
  }

  /**
   * Lets a player go at once, its token with it, as its peer leaves the
   * game for good, whether its peer is connected or has dropped.
   *
   * @param {number} id - The identifier of the player.
   * @throws {Error} If the player is not held.
   */
  remove(id: number): void {
    const session: Session | undefined = this.#sessions.get(id);
    if (session === undefined) {
      throw new Error(`Player ${String(id)} is not held.`);
    }
    if (session.timer !== null) {
      clearTimeout(session.timer);
    }
    this.#letGo(id);
  }

  /**
   * Releases every player held without calling for any to be released, as
   * the server stops.
   */
  clear(): void {
    for (const { timer } of this.#sessions.values()) {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
    this.#sessions.clear();
    this.#ids.clear();
  }

  /**
   * Lets a player go, its token with it.
   *
   * @param {number} id - The identifier of the player.
   */
  #letGo(id: number): void {
    this.#forgetToken(id);
    this.#sessions.delete(id);
    this.#expire(id);
  }

  /**
   * Has the token of a player stand for it no more, if it has one.
   *
   * @param {number} id - The identifier of the player.
   */
  #forgetToken(id: number): void {
    const session: Session | undefined = this.#sessions.get(id);
    if (session !== undefined) {
      this.#ids.delete(session.token);
    }
  }
}

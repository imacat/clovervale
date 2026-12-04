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
 * @module client/netcode/reconnection Connecting the page to its game server,
 *   and connecting it again whenever it loses the connection.
 */

/**
 * Why the notice of the connection is open: `full` while the server has
 * turned the page away for being full, or `lost` while the page has lost
 * its connection and is connecting again.
 */
export type NoticeReason = 'full' | 'lost';

/**
 * How long the page waits after it loses its connection before it tries to
 * connect again, in milliseconds.
 */
export const RECONNECT_DELAY = 5000;

/** What the page does as its connection comes and goes. */
export interface ReconnectionHooks {
  /**
   * Shows the page disconnected from the server, with the notice of the
   * connection open over the game for a reason, or with none.
   *
   * @param {NoticeReason | null} reason - Why the notice opens, or `null`
   *   for none to.
   */
  readonly showDisconnected: (reason: NoticeReason | null) => void;
  /** Closes the notice that the connection is lost, if it is open. */
  readonly closeNotice: () => void;
  /** Reloads the page. */
  readonly reload: () => void;
  /**
   * Closes the connection for good, with nothing from the server heard
   * from then on, nor that the connection has closed.
   */
  readonly closeConnection: () => void;
}

/**
 * The connection of the page to its game server, as it comes and goes.
 * Once the page loses its connection, it tells so in the notice of the
 * connection and connects again {@link RECONNECT_DELAY} milliseconds
 * later, and so on until a server welcomes it, which closes the notice;
 * a server that still keeps the player of the page welcomes it back with
 * that player.  A server that turns the page away for being full has the
 * notice tell so, and the page tries no more.  A server whose protocol
 * does not match the page has the page close the connection to it and stay
 * as it is, or, once the page has played on another, reload, for the
 * client of that server.  An address that names no server a page can
 * connect to leaves the page disconnected for good.
 */
export class Reconnection {
  /** What the page does as its connection comes and goes. */
  readonly #hooks: ReconnectionHooks;
  /** Opens a connection to the server, once the page has started. */
  #connect: (() => void) | null = null;
  /** Whether a server whose protocol matches has welcomed the page. */
  #isPlayed = false;
  /** Whether the page tries to connect no more. */
  #isStopped = false;
  /** Whether the page is reloading. */
  #isReloading = false;

  /**
   * Starts with no connection.
   *
   * @param {ReconnectionHooks} hooks - What the page does as its
   *   connection comes and goes.
   */
  constructor(hooks: ReconnectionHooks) {
    this.#hooks = hooks;
  }

  /**
   * Connects the page to its server for the first time.
   *
   * @param {() => void} connect - Opens a connection to the server, which
   *   throws a `SyntaxError` if the address of the server is unusable; it
   *   is called again each time the page connects again.
   */
  start(connect: () => void): void {
    this.#connect = connect;
    this.#tryConnecting();
  }

  /**
   * Takes note that a server has welcomed the page, which closes the
   * notice that the connection is lost.  A server whose protocol does not
   * match has the page close the connection to it, trying no more, or
   * reloads the page if a server whose protocol matched has welcomed it
   * before.
   *
   * @param {boolean} isCompatible - Whether the protocol of the server
   *   matches that of the page.
   */
  noticeWelcome(isCompatible: boolean): void {
    if (isCompatible) {
      this.#isPlayed = true;
    } else if (this.#isPlayed) {
      this.#isStopped = true;
      this.#isReloading = true;
      this.#hooks.reload();
      return;
    } else {
      this.#isStopped = true;
    }
    this.#hooks.closeNotice();
    if (!isCompatible) {
      this.#hooks.closeConnection();
    }
  }

  /**
   * Takes note that the connection has closed: the page shows the village
   * is full, trying no more, if the server turned it away for that, or
   * else that the connection is lost, and connects again
   * {@link RECONNECT_DELAY} milliseconds later, unless it tries no more,
   * when it shows itself disconnected without a notice.  Nothing comes of
   * it while the page reloads.
   *
   * @param {boolean} isFull - Whether the server turned the page away for
   *   being full.
   */
  noticeClose(isFull: boolean): void {
    if (this.#isReloading) {
      return;
    }
    if (isFull) {
      this.#isStopped = true;
      this.#hooks.showDisconnected('full');
      return;
    }
    if (this.#isStopped) {
      this.#hooks.showDisconnected(null);
      return;
    }
    this.#hooks.showDisconnected('lost');
    setTimeout(() => {
      this.#tryConnecting();
    }, RECONNECT_DELAY);
  }

  /**
   * Opens a connection to the server, unless the page tries no more, and
   * shows the page disconnected for good if the address is unusable.
   */
  #tryConnecting(): void {
    if (this.#isStopped || this.#connect === null) {
      return;
    }
    try {
      this.#connect();
    } catch {
      this.#isStopped = true;
      this.#hooks.showDisconnected(null);
    }
  }
}

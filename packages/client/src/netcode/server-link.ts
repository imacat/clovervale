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
 * @module client/netcode/server-link The connection of the page to the game
 *   server, which holds the messages each way back as the panel is set.
 */

import {
  SERVER_FULL_CLOSE_CODE,
  createQuitMessage,
  createResumeProtocol,
  createSayMessage,
  encodeClientMessage,
} from '@clovervale/shared';
import type { ClientMessage } from '@clovervale/shared';

import { SayQueue } from '../speech/say-queue.ts';
import { DelayLine } from './network-delay.ts';

/**
 * How long the page waits for the server to close the connection as its
 * player leaves the game, in milliseconds.
 */
export const LEAVE_WAIT = 2000;

/** The connection the owner has the page pretend to have. */
export interface NetworkSettings {
  /**
   * How long every message of the page is held back for, each way, in
   * milliseconds.
   */
  delay: number;
}

/**
 * The connection to the game server, once the page has opened it.  It
 * holds back the messages each way as the panel is set, and keeps the
 * lines the player of the page is yet to say, each in its turn.
 */
export class ServerLink {
  /** How long the panel has the messages held back. */
  readonly #network: Readonly<NetworkSettings>;
  /** The connection, once the page has opened it. */
  #socket: WebSocket | null = null;
  /** What the page sends the server, held back. */
  readonly #outgoing: DelayLine<string>;
  /** What the server sends the page, held back. */
  readonly #incoming: DelayLine<string>;
  /** The lines the player of the page is yet to say, each in its turn. */
  readonly #sayQueue = new SayQueue();
  /** Handles a message from the server, once the page has connected. */
  #receive: ((data: string) => void) | null = null;
  /**
   * Whether the page is done with the server: its player has left the
   * game, or the page has closed the connection for good.
   */
  #hasLeft = false;

  /**
   * Starts without a connection.
   *
   * @param {Readonly<NetworkSettings>} network - How long the panel has the
   *   messages held back, as set whenever one is sent or received.
   */
  constructor(network: Readonly<NetworkSettings>) {
    this.#network = network;
    this.#outgoing = new DelayLine<string>((data: string) => {
      if (this.isOpen) {
        this.#socket?.send(data);
      }
    });
    this.#incoming = new DelayLine<string>((data: string) => {
      this.#receive?.(data);
    });
  }

  /**
   * Whether the connection is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#socket?.readyState === WebSocket.OPEN;
  }

  /**
   * Opens the connection to a game server, in place of any closed before,
   * handing back the token a server last welcomed the page with, if any,
   * for the server to give the page its player back.  Once the player of
   * the page has left the game, or the page has closed the connection for
   * good, nothing is opened.
   *
   * @param {string} url - The address of the server.
   * @param {string | null} resumeToken - The token, or `null` if the page
   *   has none.
   * @param {(data: string) => void} receive - Handles a message from the
   *   server, once it has been held back.
   * @param {(isFull: boolean) => void} close - Called once the connection
   *   closes, told whether the server turned the page away for being full,
   *   unless by then the player of the page has left the game, or the page
   *   has closed the connection for good.
   * @throws {SyntaxError} If the address names no server a page can
   *   connect to.
   */
  connect(
    url: string,
    resumeToken: string | null,
    receive: (data: string) => void,
    close: (isFull: boolean) => void,
  ): void {
    if (this.#hasLeft) {
      return;
    }
    this.#receive = receive;
    const socket = new WebSocket(
      url,
      resumeToken === null ? [] : [createResumeProtocol(resumeToken)],
    );
    this.#socket = socket;
    socket.addEventListener('message', (event: MessageEvent<unknown>) => {
      this.#incoming.send(String(event.data), this.#network.delay);
    });
    socket.addEventListener('close', (event: CloseEvent) => {
      if (!this.#hasLeft) {
        close(event.code === SERVER_FULL_CLOSE_CODE);
      }
    });
  }

  /**
   * Tells the server the player of the page leaves the game for good, at
   * once, without the messages held back, for the server to let it go
   * rather than keep it for the page to have it back.  Every message held
   * back either way is dropped, and from then on the page neither connects
   * nor hears that the connection has closed.
   *
   * @returns {Promise<void>} A promise settled once the server has closed
   *   the connection, or after {@link LEAVE_WAIT} at the most.
   */
  leave(): Promise<void> {
    this.#hasLeft = true;
    this.forget();
    const socket: WebSocket | null = this.#socket;
    if (socket === null || !this.isOpen) {
      return Promise.resolve();
    }
    socket.send(encodeClientMessage(createQuitMessage()));
    return new Promise<void>((resolve) => {
      const timer: ReturnType<typeof setTimeout> = setTimeout(
        resolve,
        LEAVE_WAIT,
      );
      socket.addEventListener('close', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /**
   * Closes the connection for good, if it is open.  Every message held
   * back either way is dropped, and from then on the page neither connects
   * nor hears from the server, nor hears that the connection has closed.
   */
  close(): void {
    this.#hasLeft = true;
    this.forget();
    this.#socket?.close();
  }

  /**
   * Sends the server a message, held back as the panel is set, if the
   * connection is open once it is due.
   *
   * @param {ClientMessage} message - The message.
   */
  send(message: ClientMessage): void {
    this.#outgoing.send(encodeClientMessage(message), this.#network.delay);
  }

  /**
   * Has the player of the page say a line: at once, or, sent too soon
   * after the line before it for the server to take it, as soon as it can
   * be, after any lines still waiting, as {@link SayQueue} tells.
   *
   * @param {string} line - The line.
   */
  say(line: string): void {
    this.#sayQueue.add(line);
    this.sendDueSay();
  }

  /**
   * Sends the server the next line the player of the page is yet to say,
   * if its turn has come.
   */
  sendDueSay(): void {
    const line: string | null = this.#sayQueue.takeDue(performance.now());
    if (line !== null) {
      this.send(createSayMessage(line));
    }
  }

  /**
   * Drops every message held back either way, and every line the player of
   * the page is yet to say, as the page disconnects.
   */
  forget(): void {
    this.#incoming.clear();
    this.#outgoing.clear();
    this.#sayQueue.clear();
  }
}

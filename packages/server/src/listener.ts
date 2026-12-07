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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/5
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/listener The HTTP server a game server listens through,
 *   on a TCP port or on a Unix socket file.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { chmodSync, lstatSync, unlinkSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { STATUS_CODES, createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { connect } from 'node:net';
import type { Socket } from 'node:net';

/** The HTTP status code for a request that is not a WebSocket handshake. */
const UPGRADE_REQUIRED = 426;

/** The permissions of a socket file: its owner and its group may connect. */
const SOCKET_FILE_MODE = 0o660;

/**
 * Starts an HTTP server listening, which refuses every request that is not
 * a WebSocket handshake.
 *
 * A Unix socket file is created for its owner and its group to connect to.
 * A socket file that nothing listens on anymore is replaced.
 *
 * @param {number | string} target - The TCP port to listen on, or 0 for any
 *   free port, or the path of the Unix socket file to listen on.
 * @returns {Promise<Server>} The HTTP server, listening.
 * @throws {Error} If the server cannot listen there: the port is taken,
 *   another server is listening on the socket file, or the path of the
 *   socket file is taken by something that is not a socket.
 */
export async function openListener(target: number | string): Promise<Server> {
  if (typeof target === 'string') {
    await removeStaleSocket(target);
  }
  const listener: Server = createServer(refuseRequest);
  await listen(listener, target);
  if (typeof target === 'string') {
    chmodSync(target, SOCKET_FILE_MODE);
  }
  return listener;
}

/**
 * Removes a Unix socket file that nothing listens on anymore.
 *
 * @param {string} socketPath - The path of the socket file, which need not
 *   exist.
 * @returns {Promise<void>} A promise settled once the path is free.
 * @throws {Error} If the path is taken by something that is not a socket,
 *   or by a socket that something is listening on.
 */
async function removeStaleSocket(socketPath: string): Promise<void> {
  let stats: Stats;
  try {
    stats = lstatSync(socketPath);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }
    throw error;
  }
  if (!stats.isSocket()) {
    throw new Error(`${socketPath} exists and is not a socket file.`);
  }
  if (await isSocketAnswering(socketPath)) {
    throw new Error(`Another server is listening on ${socketPath}.`);
  }
  unlinkSync(socketPath);
}

/**
 * Tells whether something is listening on a Unix socket file.
 *
 * @param {string} socketPath - The path of the socket file.
 * @returns {Promise<boolean>} Whether a connection to it is accepted.
 * @throws {Error} If that cannot be told, as when the file may not be
 *   connected to.
 */
function isSocketAnswering(socketPath: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const socket: Socket = connect(socketPath);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'ECONNREFUSED') {
        resolve(false);
      } else {
        reject(error);
      }
    });
  });
}

/**
 * Reads the address of the client a request comes from.
 *
 * It is the address a proxy added last to the X-Forwarded-For header, as
 * Apache does, so any address a client sent along is passed over.  A
 * request without the header comes from the other end of the connection,
 * whose address is unknown on a Unix socket file.
 *
 * @param {IncomingMessage} request - The request.
 * @returns {string | null} The address, or `null` if it is not known.
 */
export function readPeerAddress(request: IncomingMessage): string | null {
  const forwarded: string = [request.headers['x-forwarded-for'] ?? []]
    .flat()
    .join(',');
  const last: string = forwarded.split(',').at(-1)?.trim() ?? '';
  if (last !== '') {
    return last;
  }
  return request.socket.remoteAddress ?? null;
}

/**
 * Tells whether a request comes from a bot, by the secret key the bots
 * connect with.
 *
 * @param {IncomingMessage} request - The request.
 * @param {string | null} botKey - The secret key the bots connect with, or
 *   `null` if none.
 * @returns {boolean} Whether there is a key and the Authorization header of
 *   the request is `Bearer <key>`.  The time it takes tells nothing of the
 *   key.
 */
export function isBotRequest(
  request: IncomingMessage,
  botKey: string | null,
): boolean {
  const header: string | undefined = request.headers.authorization;
  if (botKey === null || header === undefined) {
    return false;
  }
  // Digests of the same length can be compared in constant time.
  return timingSafeEqual(
    createHash('sha256').update(header).digest(),
    createHash('sha256').update(`Bearer ${botKey}`).digest(),
  );
}

/**
 * Refuses an HTTP request that is not a WebSocket handshake.
 *
 * @param {IncomingMessage} _request - The request.
 * @param {ServerResponse} response - The response to the request.
 */
function refuseRequest(
  _request: IncomingMessage,
  response: ServerResponse,
): void {
  const body: string = STATUS_CODES[UPGRADE_REQUIRED] ?? '';
  response
    .writeHead(UPGRADE_REQUIRED, {
      'Content-Length': body.length,
      'Content-Type': 'text/plain',
    })
    .end(body);
}

/**
 * Starts an HTTP server listening.
 *
 * A Unix socket file is never created with looser permissions than
 * {@link SOCKET_FILE_MODE}.
 *
 * @param {Server} listener - The HTTP server.
 * @param {number | string} target - The TCP port to listen on, or 0 for any
 *   free port, or the path of the Unix socket file to listen on.
 * @returns {Promise<void>} A promise settled once the server is listening.
 */
function listen(listener: Server, target: number | string): Promise<void> {
  return new Promise((resolve, reject) => {
    listener.once('error', reject);
    // The socket file is created within the call to listen itself.
    const umask: number | null =
      typeof target === 'string'
        ? process.umask(0o777 & ~SOCKET_FILE_MODE)
        : null;
    try {
      listener.listen(target, () => {
        listener.off('error', reject);
        resolve();
      });
    } finally {
      if (umask !== null) {
        process.umask(umask);
      }
    }
  });
}

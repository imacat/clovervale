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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/6
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/tests/listener Tests for the HTTP server a game server
 *   listens through.
 */

import type { IncomingMessage } from 'node:http';

import { describe, expect, it } from 'vitest';

import { readPeerAddress } from '../src/listener.ts';

/**
 * Makes a request as it reaches the server.
 *
 * @param {string | undefined} remoteAddress - The address of the other end
 *   of the connection, or `undefined` on a Unix socket file.
 * @param {string} [forwardedFor] - The X-Forwarded-For header, if any.
 * @returns {IncomingMessage} The request.
 */
function makeRequest(
  remoteAddress: string | undefined,
  forwardedFor?: string,
): IncomingMessage {
  return {
    socket: { remoteAddress },
    headers:
      forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
  } as unknown as IncomingMessage;
}

describe('readPeerAddress', () => {
  it('reads the address a proxy on the socket file forwards', () => {
    expect(readPeerAddress(makeRequest(undefined, '203.0.113.5'))).toBe(
      '203.0.113.5',
    );
  });

  it('reads the address the proxy added last after any a peer sent', () => {
    expect(
      readPeerAddress(makeRequest(undefined, '198.51.100.7, 203.0.113.5')),
    ).toBe('203.0.113.5');
  });

  it('knows no address on the socket file without a forwarded one', () => {
    expect(readPeerAddress(makeRequest(undefined))).toBeNull();
  });

  it('reads the address a proxy on a TCP port forwards', () => {
    expect(readPeerAddress(makeRequest('192.0.2.9', '203.0.113.5'))).toBe(
      '203.0.113.5',
    );
  });

  it('reads the address of a peer on a TCP port that forwards none', () => {
    expect(readPeerAddress(makeRequest('192.0.2.9'))).toBe('192.0.2.9');
  });
});

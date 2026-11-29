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
 * @module client/tests/netcode/reconnection Tests for connecting the page to
 *   its game server again once it has lost the connection.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RECONNECT_DELAY,
  Reconnection,
} from '../../src/netcode/reconnection.ts';
import type { NoticeReason } from '../../src/overlays/connection-notice.ts';

describe('a reconnection', () => {
  /** What the reconnection has had the page do, in order. */
  let done: string[];
  /** Whether the next connection finds the address of the server unusable. */
  let isUnusable: boolean;
  let reconnection: Reconnection;

  /** Connects the page, as the page does. */
  const connect = (): void => {
    if (isUnusable) {
      throw new SyntaxError('The address is malformed.');
    }
    done.push('connect');
  };

  beforeEach(() => {
    vi.useFakeTimers();
    done = [];
    isUnusable = false;
    reconnection = new Reconnection({
      showDisconnected: (reason: NoticeReason | null) => {
        done.push(`disconnected ${String(reason)}`);
      },
      closeNotice: () => {
        done.push('close notice');
      },
      reload: () => {
        done.push('reload');
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('connects at once as it starts', () => {
    reconnection.start(connect);
    expect(done).toEqual(['connect']);
  });

  it('tells a lost connection, and connects again five seconds on', () => {
    reconnection.start(connect);
    reconnection.noticeWelcome(true);
    done = [];
    reconnection.noticeClose(false);
    expect(done).toEqual(['disconnected lost']);
    vi.advanceTimersByTime(4999);
    expect(done).toEqual(['disconnected lost']);
    vi.advanceTimersByTime(1);
    expect(done).toEqual(['disconnected lost', 'connect']);
  });

  it('goes on trying for as long as the server turns it down', () => {
    reconnection.start(connect);
    done = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      reconnection.noticeClose(false);
      vi.advanceTimersByTime(RECONNECT_DELAY);
    }
    expect(done).toEqual([
      'disconnected lost',
      'connect',
      'disconnected lost',
      'connect',
      'disconnected lost',
      'connect',
    ]);
  });

  it('closes the notice once a server welcomes it again', () => {
    reconnection.start(connect);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    done = [];
    reconnection.noticeWelcome(true);
    expect(done).toEqual(['close notice']);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['close notice']);
  });

  it('tries again after a connection that came back is lost', () => {
    reconnection.start(connect);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    reconnection.noticeWelcome(true);
    done = [];
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    expect(done).toEqual(['disconnected lost', 'connect']);
  });

  it('tells the village is full, and stops trying', () => {
    reconnection.start(connect);
    done = [];
    reconnection.noticeClose(true);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['disconnected full']);
  });

  it('turns to the village being full as it tries again', () => {
    reconnection.start(connect);
    reconnection.noticeWelcome(true);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    done = [];
    reconnection.noticeClose(true);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['disconnected full']);
  });

  it('tells an unusable address disconnected, and does not try again', () => {
    isUnusable = true;
    reconnection.start(connect);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['disconnected null']);
  });

  it('stays on an incompatible server it first connects to', () => {
    reconnection.start(connect);
    done = [];
    reconnection.noticeWelcome(false);
    expect(done).toEqual(['close notice']);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['close notice', 'disconnected null']);
  });

  it('stops on an incompatible server it has never played on', () => {
    reconnection.start(connect);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    done = [];
    reconnection.noticeWelcome(false);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['close notice', 'disconnected null']);
  });

  it('reloads the page on an incompatible server it comes back to', () => {
    reconnection.start(connect);
    reconnection.noticeWelcome(true);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY);
    done = [];
    reconnection.noticeWelcome(false);
    expect(done).toEqual(['reload']);
    reconnection.noticeClose(false);
    vi.advanceTimersByTime(RECONNECT_DELAY * 3);
    expect(done).toEqual(['reload']);
  });
});

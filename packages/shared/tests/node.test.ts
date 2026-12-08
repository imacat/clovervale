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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module shared/tests/node Tests for the Node-only interface of the shared
 *   package.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnonymousSource, log, readSettingsFile } from '../src/node.ts';

describe('readSettingsFile', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'clovervale-shared-'));
    file = path.join(dir, '.env');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('has no values when there is no file', () => {
    expect(readSettingsFile(file)).toEqual({});
  });

  it('reads the values of the file', () => {
    writeFileSync(file, '# The settings.\nBOT_COUNT=7\nMAX_CONNECTIONS=12\n');
    expect(readSettingsFile(file)).toEqual({
      BOT_COUNT: '7',
      MAX_CONNECTIONS: '12',
    });
  });

  it('refuses a file that cannot be read', () => {
    expect(() => readSettingsFile(dir)).toThrow(dir);
  });
});

describe('log', () => {
  const zone: string | undefined = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = 'Asia/Taipei';
    vi.useFakeTimers({ now: new Date(2026, 11, 7, 9, 5, 3) });
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    if (zone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = zone;
    }
  });

  it('says a line on the standard output after the local time', () => {
    log('info', 'The server is listening.');
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 - - The server is listening.',
    );
    expect(console.error).not.toHaveBeenCalled();
  });

  it('says an error on the standard error after the local time', () => {
    log('error', 'The server failed.');
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 - - The server failed.',
    );
    expect(console.log).not.toHaveBeenCalled();
  });

  it('puts the IP address and the number of the player after the time', () => {
    log('info', 'Disconnected.', {
      id: 7,
      peerAddress: '203.0.113.5',
      isSilent: false,
    });
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 203.0.113.5 Player#7 Disconnected.',
    );
  });

  it('puts a dash for the number of a peer with no player', () => {
    log('info', 'Turned away.', new AnonymousSource('203.0.113.5'));
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 203.0.113.5 - Turned away.',
    );
  });

  it('puts a dash for the IP address of a player without one', () => {
    log('info', 'Disconnected.', {
      id: 7,
      peerAddress: null,
      isSilent: false,
    });
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 - Player#7 Disconnected.',
    );
  });

  it('says nothing about a silent source', () => {
    log('info', 'Disconnected.', {
      id: 7,
      peerAddress: '203.0.113.5',
      isSilent: true,
    });
    log('error', 'Turned away.', new AnonymousSource('203.0.113.5', true));
    expect(console.log).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it('puts the same start before every line', () => {
    log('error', 'The options are wrong.\nUsage: server', {
      id: 7,
      peerAddress: '203.0.113.5',
      isSilent: false,
    });
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03+08:00 203.0.113.5 Player#7 ' +
        'The options are wrong.\n' +
        '2026-12-07 09:05:03+08:00 203.0.113.5 Player#7 Usage: server',
    );
  });

  it('puts a negative offset after a time behind UTC', () => {
    process.env.TZ = 'America/St_Johns';
    vi.setSystemTime(new Date(2026, 11, 7, 9, 5, 3));
    log('info', 'The server is listening.');
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      '2026-12-07 09:05:03-03:30 - - The server is listening.',
    );
  });
});

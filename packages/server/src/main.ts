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
 * @module server/main The entry point of the game server program.
 */

import { readFileSync } from 'node:fs';

import type { DayCycle } from '@clovervale/shared';
import { log } from '@clovervale/shared/node';

import {
  SETTINGS_FILE,
  USAGE,
  parseDayCycle,
  parseBotKey,
  parseListenTarget,
  parseMaxConnections,
  readServerSettings,
} from './options.ts';
import type { ServerSettings } from './options.ts';
import { DEFAULT_PEER_LIMITS, startServer } from './server.ts';
import type { RunningServer } from './server.ts';

/**
 * The version of the program, set when the program is built, or
 * `undefined` when it runs from source.
 */
declare const CLOVERVALE_VERSION: string | undefined;

/**
 * Returns the version of the program.
 *
 * @returns {string} The version set when the program was built, or else
 *   the version in the package.json of the package.
 */
function readVersion(): string {
  if (typeof CLOVERVALE_VERSION === 'string') {
    return CLOVERVALE_VERSION;
  }
  const file: URL = new URL('../package.json', import.meta.url);
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as {
    version: string;
  };
  return manifest.version;
}

/**
 * Runs the game server until the program is asked to stop.
 *
 * The server listens on the Unix socket file of the `--socket` option, or
 * else on the TCP port of the `--port` option, or else on the default port,
 * and stops on SIGTERM and SIGINT, saying so once it has.  Its day lasts as
 * many minutes as the `--day-length` option tells, or the default length,
 * and starts at the
 * default time of day, unless the `--hold-time` option holds the clock of
 * the world at a fixed time of day.  It takes as many peers at once as the
 * `MAX_CONNECTIONS` setting tells, or the default number, and turns every
 * peer away as full when the setting is 0.  It leaves the bots that connect
 * with the secret key of the `BOT_KEY` setting out of the log.  A setting is an environment
 * variable, or else a line of the `.env` file in the working directory, if
 * there is one.  When the options or the settings are wrong,
 * the program says why and how to use it, and fails without listening.
 *
 * @param {string[]} args - The command-line arguments, without the program
 *   itself.
 * @returns {Promise<void>} A promise settled once the server is listening.
 */
async function runServer(args: string[]): Promise<void> {
  let target: number | string;
  let day: DayCycle;
  let maxConnections: number;
  let botKey: string | null;
  try {
    target = parseListenTarget(args);
    day = parseDayCycle(args);
    const settings: ServerSettings = readServerSettings(
      SETTINGS_FILE,
      process.env,
    );
    maxConnections = parseMaxConnections(settings);
    botKey = parseBotKey(settings);
  } catch (error: unknown) {
    log('error', error instanceof Error ? error.message : error);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const server: RunningServer = await startServer(
    target,
    day,
    DEFAULT_PEER_LIMITS,
    maxConnections,
    botKey,
  );
  const stop = (): void => {
    server.stop().then(
      () => {
        log('info', 'Clovervale server shut down.');
      },
      (error: unknown) => {
        log('error', error);
        process.exitCode = 1;
      },
    );
  };
  // Be ready to stop before saying so, as a signal may follow at once.
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  const place: string =
    server.socketPath === null
      ? `port ${String(server.port)}`
      : `socket ${server.socketPath}`;
  const version: string = readVersion();
  log('info', `Clovervale server ${version} listening on ${place}.`);
}

try {
  await runServer(process.argv.slice(2));
} catch (error: unknown) {
  log('error', error);
  process.exitCode = 1;
}

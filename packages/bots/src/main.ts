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
 * @module bots/main The entry point of the bots program.
 */

import { readFileSync } from 'node:fs';

import { log } from '@clovervale/shared/node';

import { DEFAULT_RESTART, startBot } from './bot.ts';
import type { RunningBot } from './bot.ts';
import {
  SETTINGS_FILE,
  USAGE,
  parseBotKey,
  parseBotsOptions,
  readBotsSettings,
} from './options.ts';
import type { BotsOptions, BotsSettings } from './options.ts';
import { DEFAULT_PATROL } from './patroller.ts';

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
 * Runs the bots until the program is asked to stop.
 *
 * As many bots as the `--count` option tells, or else the `BOT_COUNT`
 * setting, or else the default number, connect one after another.  They
 * connect to the server of the `--server` option, or else of the
 * `SERVER_URL` setting, or else to the default server.  They patrol the
 * village, each starting over now and then, as {@link startBot} tells.
 * They connect with the secret key of the `BOT_KEY` setting, if it is set.  A
 * setting is an environment variable, or else a line of the `.env` file in
 * the working directory, if there is one.  The bots leave on SIGTERM and
 * SIGINT.  The program logs its version and the server as it starts, before
 * any bot connects.  A bot the server disconnects says so, and makes the
 * program fail once every bot has left.  When the options or the settings
 * are wrong, the program says why and how to use it, and fails without
 * connecting.  When a bot cannot connect, the program says why, and fails,
 * the bots that did connect leaving at once.
 *
 * @param {string[]} args - The command-line arguments, without the program
 *   itself.
 * @returns {Promise<void>} A promise settled once every bot has connected,
 *   or one could not.
 */
async function runBots(args: string[]): Promise<void> {
  let options: BotsOptions;
  let botKey: string | null;
  try {
    const settings: BotsSettings = readBotsSettings(SETTINGS_FILE, process.env);
    options = parseBotsOptions(args, settings);
    botKey = parseBotKey(settings);
  } catch (error: unknown) {
    log('error', error instanceof Error ? error.message : error);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const { count, serverUrl } = options;
  const bots: RunningBot[] = [];
  // Whether the bots are told to stop, which they can be at any time.
  const stopping = { isAsked: false };
  const stop = (): void => {
    stopping.isAsked = true;
    for (const bot of bots) {
      bot.stop();
    }
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  const version: string = readVersion();
  log('info', `Clovervale bots ${version} connecting to ${serverUrl}.`);
  try {
    for (let index = 0; index < count; index++) {
      const bot: RunningBot = await startBot(
        serverUrl,
        DEFAULT_PATROL,
        DEFAULT_RESTART,
        botKey,
      );
      bots.push(bot);
      // The bot logs its own errors.
      bot.finished.catch(() => {
        process.exitCode = 1;
      });
      if (stopping.isAsked) {
        bot.stop();
        break;
      }
    }
  } catch {
    // The bot that could not connect has logged why.
    process.exitCode = 1;
    stop();
    return;
  }
}

await runBots(process.argv.slice(2));

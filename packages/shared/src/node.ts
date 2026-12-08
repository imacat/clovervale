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
 * @module shared/node The Node-only interface of the shared package, for
 *   the server and the bots but never the browser client.
 */

import { readFileSync } from 'node:fs';
import { format, parseEnv } from 'node:util';

/**
 * Reads a settings file.
 *
 * @param {string} file - The path of the settings file, in .env format.
 * @returns {NodeJS.Dict<string>} The values in the file, by their names,
 *   or nothing if there is no such file.
 * @throws {Error} If the file is there but cannot be read.
 */
export function readSettingsFile(file: string): NodeJS.Dict<string> {
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return {};
    }
    throw new Error(`The settings file ${file} cannot be read.`, {
      cause: error,
    });
  }
  return parseEnv(content);
}

/** Whom a line of the log is about: a player, or a peer with no player. */
export interface LogSource {
  /** The number of the player, or `null` if there is none. */
  readonly id: number | null;
  /** The IP address it connects from, or `null` if it is unknown. */
  readonly peerAddress: string | null;
  /** Whether it is left out of the log. */
  readonly isSilent: boolean;
}

/** A peer with no player, known only by its IP address. */
export class AnonymousSource implements LogSource {
  /** The number of the player, which there is none of. */
  readonly id: null = null;
  /** The IP address the peer connects from, or `null` if it is unknown. */
  readonly peerAddress: string | null;
  /** Whether the peer is left out of the log. */
  readonly isSilent: boolean;

  /**
   * Starts a peer with no player.
   *
   * @param {string | null} peerAddress - The IP address it connects from,
   *   or `null` if it is unknown.
   * @param {boolean} [isSilent] - Whether it is left out of the log, not by
   *   default.
   */
  constructor(peerAddress: string | null, isSilent = false) {
    this.peerAddress = peerAddress;
    this.isSilent = isSilent;
  }
}

/**
 * Says something in the log.  Every line starts with the local date, the
 * local time with its UTC offset, the IP address, and the number of the
 * player, as `YYYY-MM-DD HH:MM:SS+HH:MM <IP> Player#<number> `.  Either
 * of the last two is `-` when it is missing.  Nothing is said about a silent source.
 *
 * @param {'info' | 'error'} level - Whether it is information, which goes
 *   to the standard output, or an error, which goes to the standard error.
 * @param {unknown} message - What to say, as the console would show it.
 * @param {LogSource} [source] - Whom it is about.  Without it, both the IP
 *   address and the number of the player are missing.
 */
export function log(
  level: 'info' | 'error',
  message: unknown,
  source: LogSource = new AnonymousSource(null),
): void {
  if (source.isSilent) {
    return;
  }
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const offset: number = -now.getTimezoneOffset();
  const zone: string =
    `${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:` +
    pad(Math.abs(offset) % 60);
  const time: string =
    `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-` +
    `${pad(now.getDate())} ${pad(now.getHours())}:` +
    `${pad(now.getMinutes())}:${pad(now.getSeconds())}${zone}`;
  const address: string = source.peerAddress ?? '-';
  const id: string = source.id === null ? '-' : `Player#${String(source.id)}`;
  const prefix = `${time} ${address} ${id}`;
  const text: string = format(message)
    .split('\n')
    .map((line: string): string => `${prefix} ${line}`)
    .join('\n');
  if (level === 'info') {
    console.log(text);
  } else {
    console.error(text);
  }
}

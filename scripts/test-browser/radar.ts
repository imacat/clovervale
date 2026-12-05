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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/3
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/test-browser/radar Checks the radar: shown and hidden
 *   with M, marking the figures around the player, and still shown once
 *   the connection drops and comes back.
 */

import type {
  PlottedMark,
  RadarDescription,
} from '@clovervale/client/debug-contract';

import type { BidiSession } from './bidi.ts';
import type { ClientServer } from './client-server.ts';
import { startRelay } from './connection.ts';
import type { Relay } from './connection.ts';
import { ACTION_TIMEOUT, MONSTER_TIMEOUT, PAGE_TIMEOUT } from './constants.ts';
import {
  evaluateInPage,
  loadClient,
  readPageState,
  tapKey,
  waitFor,
} from './page.ts';
import { startGameServer } from './processes.ts';

/** How a page shows its radar, and its connection. */
interface RadarLook {
  /** The radar, as the page describes it. */
  readonly radar: RadarDescription;
  /** Whether the canvas of the radar is shown. */
  readonly isDrawn: boolean;
  /** The status of the server in the panel. */
  readonly server: string;
}

/**
 * Reads how a page shows its radar, and its connection.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<RadarLook>} How the page shows them.
 */
async function readRadarLook(
  session: BidiSession,
  context: string,
): Promise<RadarLook> {
  const [radar, isDrawn, state] = await Promise.all([
    evaluateInPage(
      session,
      context,
      'JSON.stringify(window.clovervale.describeRadar())',
    ),
    evaluateInPage(
      session,
      context,
      `String((() => {
        const radar = document.querySelector('.radar');
        return radar !== null && !radar.hidden &&
          radar.getBoundingClientRect().width > 0;
      })())`,
    ),
    readPageState(session, context),
  ]);
  return {
    radar: JSON.parse(radar) as RadarDescription,
    isDrawn: isDrawn === 'true',
    server: state.panel.server ?? '',
  };
}

/**
 * Tells whether a page shows its radar with the wild dog and the player of
 * the other page on it: a red triangle and a white square.
 *
 * @param {RadarLook} look - How the page shows its radar.
 * @returns {boolean} Whether it does.
 */
function isMarking(look: RadarLook): boolean {
  const { isOpen, marks } = look.radar;
  const has = (color: string, shape: string): boolean =>
    marks.some(
      (mark: PlottedMark) => mark.color === color && mark.shape === shape,
    );
  return (
    isOpen && look.isDrawn && has('red', 'triangle') && has('white', 'square')
  );
}

/**
 * Describes how a page shows its radar, for an error message.
 *
 * @param {RadarLook} look - How the page shows it.
 * @returns {string} The description.
 */
function describeRadarLook(look: RadarLook): string {
  const marks: string = look.radar.marks
    .map((mark: PlottedMark) => `${mark.color} ${mark.shape}`)
    .join(', ');
  return (
    `its radar ${look.radar.isOpen ? 'open' : 'closed'}, ` +
    `${look.isDrawn ? '' : 'not '}drawn, marking [${marks}], and its ` +
    `server status "${look.server}"`
  );
}

/**
 * Checks the radar of a page: hidden at first; shown with M, with the wild
 * dog, hostile, as a red triangle and the player of another page as a white
 * square on it; still shown, with them on it again, once the page has lost
 * its connection and connected again; and hidden again with M.
 *
 * The pages connect through a relay that cuts their connections off.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {ClientServer} clientServer - The server of the client.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show its radar so in time.
 */
export async function checkRadar(
  session: BidiSession,
  clientServer: ClientServer,
): Promise<void> {
  const relay: Relay = await startRelay(await startGameServer([]));
  const url: string = clientServer.addSite(
    'radar',
    `ws://127.0.0.1:${String(relay.port)}`,
  );
  const contexts: string[] = await Promise.all(
    ['the page of the radar', 'the page beside it'].map(
      async (name: string): Promise<string> => {
        const created = (await session.send('browsingContext.create', {
          type: 'window',
        })) as { context: string };
        await loadClient(session, created.context, url, name);
        return created.context;
      },
    ),
  );
  const [context] = contexts;
  if (context === undefined) {
    throw new Error('The check of the radar opened no page.');
  }
  const name = 'the page of the radar';
  const look = (): Promise<RadarLook> => readRadarLook(session, context);
  const describe =
    (what: string) =>
    (seen: RadarLook): string =>
      `${what}, ${name} shows ${describeRadarLook(seen)}.`;

  const first: RadarLook = await look();
  if (first.radar.isOpen || first.isDrawn) {
    throw new Error(describe('Once loaded')(first));
  }
  await tapKey(session, context, 'm');
  await waitFor(
    look,
    isMarking,
    MONSTER_TIMEOUT,
    describe('With M pressed'),
  );

  relay.drop();
  await waitFor(
    look,
    (seen: RadarLook) => seen.server === 'disconnected',
    ACTION_TIMEOUT,
    describe('Once its connection has dropped'),
  );
  await waitFor(
    look,
    (seen: RadarLook) => seen.server.startsWith('connected') && isMarking(seen),
    PAGE_TIMEOUT,
    describe('Once it has connected again'),
  );

  await tapKey(session, context, 'm');
  await waitFor(
    look,
    (seen: RadarLook) =>
      !seen.radar.isOpen && !seen.isDrawn && seen.radar.marks.length === 0,
    ACTION_TIMEOUT,
    describe('With M pressed again'),
  );
  await Promise.all(
    contexts.map((each: string) =>
      session.send('browsingContext.close', { context: each }),
    ),
  );
}

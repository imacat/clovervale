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
 * @module scripts/test-browser Checks the built client in headless Chromium.
 */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { checkApothecary } from './test-browser/apothecary.ts';
import { BidiSession } from './test-browser/bidi.ts';
import { checkCamera, checkCameraKeys } from './test-browser/camera.ts';
import { checkCave } from './test-browser/cave.ts';
import { checkChat } from './test-browser/chat.ts';
import { startClientServer } from './test-browser/client-server.ts';
import type { ClientServer } from './test-browser/client-server.ts';
import {
  checkDroppedConnection,
  checkFullServer,
  checkLostServer,
  checkTrailingWalk,
  checkUnusableServer,
} from './test-browser/connection.ts';
import {
  ACTION_TIMEOUT,
  HELD_TIME,
  HELP_PAGE_COUNT,
  RUNNING_DAY_MINUTES,
  clientDir,
  rootDir,
  serverFile,
} from './test-browser/constants.ts';
import { checkDayAgreement, checkNight } from './test-browser/day.ts';
import {
  checkCreditsByTouch,
  checkEnding,
} from './test-browser/ending.ts';
import { checkFarmFields } from './test-browser/farm-field.ts';
import { checkFountain } from './test-browser/fountain.ts';
import { checkGamepad } from './test-browser/gamepad.ts';
import {
  checkHelp,
  describeHelpLook,
  readHelpLook,
} from './test-browser/help.ts';
import type { HelpLook } from './test-browser/help.ts';
import { checkInventory } from './test-browser/inventory.ts';
import { checkLanguage } from './test-browser/language.ts';
import { checkLook } from './test-browser/look.ts';
import { checkMartha } from './test-browser/martha.ts';
import { checkMonster } from './test-browser/monster.ts';
import {
  checkCompensation,
  checkMotion,
  checkObstacle,
  checkPrediction,
  checkSlash,
  checkWalk,
} from './test-browser/movement.ts';
import {
  findFigure,
  loadClient,
  readPageState,
  setControl,
  waitFor,
} from './test-browser/page.ts';
import type { PageState } from './test-browser/page.ts';
import { checkPanelFolded } from './test-browser/panel.ts';
import { cleanUp, startGameServer } from './test-browser/processes.ts';
import { checkRadar } from './test-browser/radar.ts';
import { checkSpeechEdges, checkTalk } from './test-browser/talk.ts';
import { checkTobyQuest } from './test-browser/toby-quest.ts';
import {
  checkToby,
  checkTobyExclamation,
  checkTobyFind,
} from './test-browser/toby.ts';
import { checkTouch } from './test-browser/touch.ts';

/**
 * A step of the browser check, run in turn after the pages connect.
 */
interface Step {
  /**
   * What the clients are found to do once the step passes, worded to
   * follow "two clients" in the success message.
   */
  description: string;
  /**
   * Runs the step.
   *
   * @returns {Promise<void>} A promise settled once the step has passed.
   */
  run: () => Promise<void>;
}

/**
 * Checks the built client in two pages connected to one server, and in
 * further pages and servers where a step needs its own, with each step in
 * turn.
 *
 * @returns {Promise<string[]>} A promise of what the clients were found to
 * do, one description per step, in the order the steps ran.
 * @throws {Error} If the client fails the check, or the check cannot run.
 */
async function checkClient(): Promise<string[]> {
  for (const built of [clientDir, serverFile]) {
    if (!existsSync(built)) {
      const missing: string = path.relative(rootDir, built);
      throw new Error(`${missing} is missing.  Run "npm run build" first.`);
    }
  }
  const serverPort: number = await startGameServer(['--hold-time', HELD_TIME]);
  const clientServer: ClientServer = await startClientServer();
  const session: BidiSession = await BidiSession.launch();

  const url: string = clientServer.addSite(
    'held',
    `ws://127.0.0.1:${String(serverPort)}`,
  );
  try {
    const openPage = async (): Promise<string> => {
      const created = (await session.send('browsingContext.create', {
        type: 'window',
      })) as { context: string };
      return created.context;
    };
    const first: string = await openPage();
    await loadClient(session, first, url, 'The first page');
    const second: string = await openPage();
    await loadClient(session, second, url, 'The second page');
    // The checks walk the players with the keys along the ways of the world
    // they move them in under a camera that keeps its heading.
    await Promise.all(
      [first, second].map((page: string) =>
        setControl(session, page, 'Trailing camera', false),
      ),
    );

    const isPair = (state: PageState): boolean =>
      state.figures.length === 2 && state.panel.players === '2';
    const describePair = (name: string) => (state: PageState) =>
      `With two pages connected, ${name} shows ` +
      `${String(state.figures.length)} players, and its panel counts ` +
      `"${state.panel.players ?? ''}".`;
    const own: PageState = await waitFor(
      () => readPageState(session, first),
      isPair,
      ACTION_TIMEOUT,
      describePair('the first page'),
    );
    await waitFor(
      () => readPageState(session, second),
      isPair,
      ACTION_TIMEOUT,
      describePair('the second page'),
    );
    const id = Number(/^#(\d+)/.exec(own.panel.player ?? '')?.[1]);
    if (findFigure(own, id) === undefined) {
      throw new Error(
        'The panel of the first page tells its player is ' +
          `"${own.panel.player ?? ''}", which the page does not show.`,
      );
    }

    let otherId = Number.NaN;
    const steps: Step[] = [
      {
        description: 'fold and unfold their panels',
        run: () => checkPanelFolded(session, first),
      },
      {
        description: 'show the controls',
        run: () => checkHelp(session, first, second, id),
      },
      {
        description: 'choose a look close up',
        run: () => checkLook(session, first, second, id),
      },
      {
        description: 'say a line typed in a bubble',
        run: () => checkChat(session, first, id),
      },
      {
        description: 'show Toby going around and finding a clover alike',
        run: async () => {
          await checkToby(session, first, second);
          await checkTobyFind(session, first, second);
        },
      },
      {
        description: 'darken at night and preview a time of day on their own',
        run: () => checkNight(session, first, second),
      },
      {
        description: 'show each other what their players do',
        run: async () => {
          await checkWalk(session, first, second, id);
          await checkMotion(session, first, second, id, false, 'd');
          await checkMotion(session, first, second, id, true, 'a');
        },
      },
      {
        description: 'have their slashes judged on what they showed',
        run: async () => {
          await checkSlash(session, first, second, id);
          await checkCompensation(session, first);
        },
      },
      {
        description: 'predict their own players',
        run: async () => {
          await checkPrediction(session, first, second, id, false, 'd');
          await checkPrediction(session, first, second, id, true, 'a');
        },
      },
      {
        description: 'stop their players at obstacles',
        run: () => checkObstacle(session, first, second, id),
      },
      {
        description: 'hurt the monster and show each hit once',
        run: () => checkMonster(session, first, second, id),
      },
      {
        description: 'heal at the fountain',
        run: () => checkFountain(session, first, second, id),
      },
      {
        description: 'hear what Nancy says',
        run: async () => {
          await checkTalk(session, first, second, id);
          await checkSpeechEdges(session, first, id);
        },
      },
      {
        description: 'speak the language chosen',
        run: () => checkLanguage(session, first),
      },
      {
        description: 'pick, carry and put down a clover',
        run: async () => {
          const other: PageState = await readPageState(session, second);
          otherId = Number(/^#(\d+)/.exec(other.panel.player ?? '')?.[1]);
          await checkInventory(session, first, second, id, otherId);
        },
      },
      {
        description:
          'go down into a cave of their own, kill its two wild dogs, talk ' +
          'to the prisoner through his bars, and on after a reload, loot ' +
          'the store rooms, count the silver coins of a barrel in the bag, ' +
          'use a healing potion and climb back up',
        run: () => checkCave(session, first, second, id),
      },
      {
        description: 'have Martha come over, talk with her and beat her',
        run: () => checkMartha(session, first, second, id),
      },
      {
        description:
          'show her token to the gate guard to be let through, reach the ' +
          'ending, see the credits and be let back in',
        run: () => checkEnding(session, first, id),
      },
      {
        description: 'show what Toby exclaims only while he is on screen',
        run: () => checkTobyExclamation(session, first, id),
      },
      {
        description: "take Martha's ointment to a hurt Toby",
        run: () => checkTobyQuest(session, first, id),
      },
      {
        description: 'buy healing potions from Basil until short of silver',
        run: () => checkApothecary(session, first, id),
      },
      {
        description:
          'walk into the farm fields behind the houses through their gates',
        run: () => checkFarmFields(session, first, id),
      },
      {
        description: 'have the camera follow another player',
        run: () => checkCamera(session, first, id, second, otherId),
      },
      {
        description: 'turn the camera with the arrow keys',
        run: () => checkCameraKeys(session, first, id),
      },
      {
        description: 'play with a gamepad',
        run: () => checkGamepad(session, first, id),
      },
      {
        description:
          'play by touch on a phone held either way, the credits included',
        run: async () => {
          await checkCreditsByTouch(session, first);
          await checkTouch(session, url);
        },
      },
      {
        description:
          'tell they are disconnected from a server they cannot connect to',
        run: () => checkUnusableServer(session, clientServer),
      },
      {
        description:
          'tell the village is full on a server that turns them away',
        run: () => checkFullServer(session, clientServer),
      },
      {
        description: 'connect again to a server that comes back',
        run: () => checkLostServer(session, clientServer),
      },
      {
        description: 'have their players back once their connections drop',
        run: () => checkDroppedConnection(session, clientServer),
      },
      {
        description: 'show their radars with M',
        run: () => checkRadar(session, clientServer),
      },
      {
        description: 'stay connected while walking under the trailing camera',
        run: () => checkTrailingWalk(session, clientServer),
      },
      {
        description: 'agree on the time of day',
        run: async () => {
          const dayPort: number = await startGameServer([
            '--day-length',
            String(RUNNING_DAY_MINUTES),
          ]);
          const later: string = await openPage();
          const dayUrl: string = clientServer.addSite(
            'day',
            `ws://127.0.0.1:${String(dayPort)}`,
          );
          await checkDayAgreement(session, first, later, dayUrl);
          const reloaded: HelpLook = await readHelpLook(session, first);
          if (reloaded.dotCount !== HELP_PAGE_COUNT) {
            throw new Error(
              'Loaded again, the first page tells ' +
                `${describeHelpLook(reloaded)}, before any ending.`,
            );
          }
        },
      },
    ];
    for (const step of steps) {
      await step.run();
    }
    return steps.map((step: Step) => step.description);
  } catch (error: unknown) {
    const reason: string =
      error instanceof Error ? error.message : String(error);
    const logged: string[] = session.pageErrors.map(
      (text: string) => `A page logged an error: ${text}`,
    );
    throw new Error([reason, ...logged].join('\n'), { cause: error });
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.once(signal, () => {
    void cleanUp().finally(() => {
      process.exit(1);
    });
  });
}

try {
  const passed: string[] = await checkClient();
  const last: string = passed.pop() ?? '';
  const steps: string = [...passed, `and ${last}`].join(', ');
  console.log(
    'Browser check passed: two clients draw their scenes, connect, ' +
      `${steps}.`,
  );
} catch (error: unknown) {
  const reason: string = error instanceof Error ? error.message : String(error);
  console.error(`Browser check failed: ${reason}`);
  process.exitCode = 1;
} finally {
  await cleanUp();
}

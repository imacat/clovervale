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
 * @module scripts/test-browser/ending Checks the ending sheet and the credits.
 */

import { setTimeout as sleep } from 'node:timers/promises';

import {
  GATE_INSIDE_STAND,
  GATE_OUTSIDE_STAND,
  PALISADE_GATE_HALF_DEPTH,
  PLAYER_RADIUS,
  VILLAGE_BOUNDARY,
  findCorridorMouth,
  findPlacement,
} from '@clovervale/shared';
import type { GroundVector } from '@clovervale/shared';
import {
  ROLL_DURATION,
  ROLL_PAUSE,
  ROLL_SPEED,
} from '@clovervale/client/debug-contract';
import type {
  DialogueShown,
  FigureView,
} from '@clovervale/client/debug-contract';

import type { BidiSession } from './bidi.ts';
import {
  ACTION_TIMEOUT,
  CREDITS_PAGE,
  DIALOGUE_HOLD_DURATION,
  ENDING_WORDS,
  EN_NAME,
  GAME_VERSION,
  HELP_PAGE_COUNT,
  KEYS,
  LANDSCAPE_VIEWPORT,
  PHONE_PIXEL_RATIO,
  POLL_INTERVAL,
  PORTRAIT_VIEWPORT,
  STANDING_DRIFT,
  TOUCH_TAP_DURATION,
  VIEW_SETTLE_DURATION,
  YAW_TOLERANCE,
  ZH_TW_NAME,
  ZOOM_DELTA,
} from './constants.ts';
import { checkBrowserKeys, describeHelpLook, readHelpLook } from './help.ts';
import type { HelpLook } from './help.ts';
import { chooseLanguage } from './language.ts';
import {
  evaluateInPage,
  readPageJson,
  saveView,
  sendKey,
  tapKey,
  waitFor,
} from './page.ts';
import type { SpeechWordsView } from './page.ts';
import {
  describeQuestLook,
  faceInVillage,
  readQuestLook,
  turnCameraTo,
  walkInVillage,
} from './village-walk.ts';
import type { QuestLook } from './village-walk.ts';

/** How a page shows its ending sheet. */
interface EndingLook {
  /** Whether the sheet is open. */
  readonly isOpen: boolean;
  /** What it shows: `ending`, `credits`, or nothing while it is closed. */
  readonly content: string;
  /**
   * How it moves: `unrolling`, `shown`, `rolling`, or nothing while it is
   * closed.
   */
  readonly motion: string;
  /**
   * The tops and the bottoms of its top roller, of as much of its
   * parchment as the reel lets show, and of its bottom roller, in pixels,
   * or `null` while it is closed.
   */
  readonly edges: {
    readonly top: readonly [number, number];
    readonly paper: readonly [number, number];
    readonly bottom: readonly [number, number];
  } | null;
  /** The end of the story. */
  readonly text: string;
  /** The words under the end of the story. */
  readonly end: string;
  /** The title of the credits. */
  readonly title: string;
  /** The lines of the credits, headings included, in order. */
  readonly lines: readonly string[];
  /** All the words of the sheet. */
  readonly words: string;
  /** How far the credits are scrolled, in pixels. */
  readonly scrollTop: number;
  /** How much taller the credits are than the sheet shows, in pixels. */
  readonly overflow: number;
  /** Whether the help sheet is open. */
  readonly isHelpOpen: boolean;
  /** Whether the bag is open. */
  readonly isBagOpen: boolean;
  /** The way the camera looks, in degrees, as the yaw of a player. */
  readonly heading: number;
  /** The players the page shows. */
  readonly figures: readonly FigureView[];
}

/** The page of touch of the help sheet, from 0. */
const TOUCH_PAGE = 2;
/** The expression that tells how a page shows its ending sheet, as JSON. */
const ENDING_EXPRESSION = `(() => {
  const sheet = document.querySelector('.ending-scroll');
  const roll = document.querySelector('.ending-roll');
  const help = document.querySelector('.help-sheet');
  const bag = document.querySelector('.bag-window');
  const read = (selector) =>
    document.querySelector(selector)?.textContent ?? '';
  return JSON.stringify({
    isOpen: sheet !== null && !sheet.hidden,
    content: sheet?.dataset.content ?? '',
    motion: sheet?.dataset.motion ?? '',
    edges: sheet === null || sheet.hidden
      ? null
      : (() => {
          const measure = (selector) => {
            const box = document.querySelector(selector)
              .getBoundingClientRect();
            return [box.top, box.bottom];
          };
          const paper = measure('.ending-paper');
          const reel = measure('.ending-reel');
          return {
            top: measure('.ending-roller.is-top'),
            paper: [
              Math.max(paper[0], reel[0]),
              Math.min(paper[1], reel[1]),
            ],
            bottom: measure('.ending-roller.is-bottom'),
          };
        })(),
    text: read('.ending-text'),
    end: read('.ending-end'),
    title: read('.ending-scroll .credits-title'),
    lines: [
      ...document.querySelectorAll(
        '.ending-scroll :is(.credits-name, .credits-version, ' +
          '.credits-heading, .credits-line)',
      ),
    ].map((line) => line.textContent),
    words: sheet?.textContent ?? '',
    scrollTop: roll?.scrollTop ?? 0,
    overflow: roll === null ? 0 : roll.scrollHeight - roll.clientHeight,
    isHelpOpen: help !== null && !help.hidden,
    isBagOpen: bag !== null && !bag.hidden,
    heading: window.clovervale.describeHeading(),
    figures: window.clovervale.describeFigures(),
  });
})()`;
/** The words of the ending sheet in Traditional Chinese. */
const ZH_TW_ENDING_WORDS = {
  text: '你帶著證物和情報，前往王國首都。',
  end: '（完）',
  title: '製作名單',
  lines: [
    '四葉谷',
    `${GAME_VERSION} 版`,
    '作者',
    '依瑪貓',
    'AI 輔助',
    'Claude Code (Anthropic)',
    'Gemini (Google)',
    '音樂',
    '〈Embers on the Flagstone〉',
    'Kaazoom 作品，取自 Pixabay',
    'Pixabay Content License',
    '函式庫',
    'three.js — MIT License',
    'lil-gui — MIT License',
    '授權',
    '本遊戲專案以 Apache License 2.0 授權；音樂和函式庫依各自的授權。',
  ],
} as const;
/** The size of the view of a desktop the ending sheet is checked at. */
const DESKTOP_VIEWPORT = { width: 1280, height: 800 } as const;
/**
 * How long the credits that do not fit are watched to roll, after they
 * have stood still for a moment, in milliseconds.
 */
const ROLL_WATCH_DURATION = 3000;
/**
 * The least the credits roll up while they are watched, in pixels, at a
 * comfortable pace for reading.
 */
const LEAST_ROLL = 30;
/**
 * How far along the mountain road it leaves the valley, in meters: the
 * farther one of the corners where the edge of the valley meets the sides of
 * the road, at the palisade gate across its mouth.
 */
const MOUTH_Z: number =
  VILLAGE_BOUNDARY.z +
  Math.max(
    findCorridorMouth(VILLAGE_BOUNDARY, 1).z,
    findCorridorMouth(VILLAGE_BOUNDARY, -1).z,
  );
/**
 * How far back down the mountain road from the mouth of the valley a
 * player walking to or from the gate guard passes on the way, in meters:
 * partway down the valley, so that each walk is short enough.
 */
const MOUTH_SETBACK = 40;
/** A point on the mountain road partway down the valley from its mouth. */
const INSIDE_MOUTH: GroundVector = {
  x: VILLAGE_BOUNDARY.x,
  z: MOUTH_Z - MOUTH_SETBACK,
};
/** Where the gate guard stands, before the palisade gate. */
const GUARD_SPOT: GroundVector = findPlacement('guard');
/** Where a player stands before the gate guard to talk to her. */
const BEFORE_GUARD: GroundVector = { x: GUARD_SPOT.x, z: GUARD_SPOT.z - 1 };
/** Where the palisade gate stands across the mountain road. */
const GATE_SPOT: GroundVector = findPlacement('palisade-gate');
/**
 * Where a player walks on the road beyond the palisade gate to look up it
 * toward the pass: partway along it toward the shore of the mountain lake.
 */
const PAST_GATE_SPOT: GroundVector = { x: GATE_SPOT.x, z: GATE_SPOT.z + 8 };
/**
 * How near a player any page draws must come to the middle of the palisade
 * gate along the road to be drawn in it, in meters: nearer than a player
 * can stand on either side of it.
 */
const GATE_BAND: number = PALISADE_GATE_HALF_DEPTH + PLAYER_RADIUS - 0.01;
/**
 * The farthest a player moved by the gate guard may stand from where she
 * moves it, in meters, as the page draws it and as the server tells.
 */
const STAND_NEARNESS = 0.05;
/** The prompt to talk to the gate guard. */
const GUARD_TALK_PROMPT = 'Press Space to talk to the gate guard';
/**
 * The dialogue box as the gate guard turns back a player who carries both
 * the message and the token.
 */
const GUARD_HALT: DialogueShown = {
  name: 'Gate Guard',
  line: "Sorry, king's orders. Nobody gets through this gate.",
  replies: [
    "Wait, look at this token! The village chief's an enemy spy, and " +
      "I've got an urgent message for the king.",
  ],
  cursor: 0,
};
/** The dialogue box as the gate guard lets the player through. */
const GUARD_PASS: DialogueShown = {
  name: 'Gate Guard',
  line:
    "That's the enemy's mark, all right! The chief's a spy? Then the " +
    "king's got to hear about this. Go on through, and hurry!",
  replies: [],
  cursor: 0,
};
/**
 * What the gate guard says in passing as she lets a player back in from
 * the road beyond the palisade gate.
 */
const GUARD_WELCOME_BACK: SpeechWordsView = {
  name: 'Gate Guard',
  line: "Oh, it's you. Come on in.",
};
/**
 * What the gate guard says in passing as she lets a player who has reached
 * the end of the story through the palisade gate.
 */
const GUARD_FAREWELL: SpeechWordsView = {
  name: 'Gate Guard',
  line: "The road's still long. Take care.",
};

/** How the gate guard moves a player to the other side of the gate. */
interface GateCrossing {
  /** What the player faces to talk to her. */
  readonly faced: GroundVector;
  /** What she says in passing. */
  readonly speech: SpeechWordsView;
  /** Where she moves the player. */
  readonly stand: GroundVector;
  /** What is done to the page, for the error messages. */
  readonly what: string;
}

/** How the gate guard lets a player back in from the road beyond. */
const LET_BACK_IN: GateCrossing = {
  faced: GATE_SPOT,
  speech: GUARD_WELCOME_BACK,
  stand: GATE_INSIDE_STAND,
  what: 'the gate guard called to through the palisade gate',
};

/** How the gate guard sees off a player who has reached the ending. */
const SEEN_OFF: GateCrossing = {
  faced: GUARD_SPOT,
  speech: GUARD_FAREWELL,
  stand: GATE_OUTSIDE_STAND,
  what: 'the gate guard talked to after the ending',
};

/**
 * Tells whether a page shows its ending sheet.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<boolean>} Whether it is open.
 */
export async function isEndingShown(
  session: BidiSession,
  context: string,
): Promise<boolean> {
  return (await readEndingLook(session, context)).isOpen;
}

/**
 * Walks the player of a page out of the valley and up the mountain road to
 * before the gate guard.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {number} id - The identifier of the player of the page.
 * @returns {Promise<void>} A promise settled once the player has stopped
 *   there.
 * @throws {Error} If the player does not get there.
 */
async function walkToGuard(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  await walkInVillage(
    session,
    context,
    id,
    INSIDE_MOUTH,
    'onto the mountain road',
  );
  await walkInVillage(
    session,
    context,
    id,
    BEFORE_GUARD,
    'up the mountain road to the gate guard',
  );
}

/**
 * Measures how far apart two points on the ground are.
 *
 * @param {GroundVector} a - One point.
 * @param {GroundVector} b - The other.
 * @returns {number} The distance, in meters.
 */
function measureApart(a: GroundVector, b: GroundVector): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Waits until a page shows what is awaited, with its player moved by the
 * gate guard to where she moves it, both as the page draws it and as the
 * server tells, and checks at every look that the page never draws the
 * player in the palisade gate, as it would if the player slid through it
 * rather than jumping.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {number} id - The identifier of the player of the page.
 * @param {(seen: QuestLook) => boolean} isAwaited - Tells whether the page
 *   shows what else is awaited.
 * @param {GroundVector} stand - Where the guard moves the player.
 * @param {string} what - What is done to the page, for the error messages.
 * @returns {Promise<QuestLook>} How the page shows the player then.
 * @throws {Error} If the page draws the player in the gate, or does not
 *   show it so in time.
 */
async function expectMoved(
  session: BidiSession,
  context: string,
  id: number,
  isAwaited: (seen: QuestLook) => boolean,
  stand: GroundVector,
  what: string,
): Promise<QuestLook> {
  const deadline: number = Date.now() + ACTION_TIMEOUT;
  for (;;) {
    const seen: QuestLook = await readQuestLook(session, context, id);
    const { drawn, own } = seen;
    if (drawn !== null && Math.abs(drawn.z - GATE_SPOT.z) < GATE_BAND) {
      throw new Error(
        `With ${what}, the first page draws its player in the palisade ` +
          `gate: it tells ${describeQuestLook(seen)}.`,
      );
    }
    if (
      isAwaited(seen) &&
      drawn !== null &&
      own !== null &&
      measureApart(drawn, stand) <= STAND_NEARNESS &&
      measureApart(own, stand) <= STAND_NEARNESS
    ) {
      return seen;
    }
    if (Date.now() > deadline) {
      throw new Error(
        `With ${what}, the first page tells ${describeQuestLook(seen)}.`,
      );
    }
    await sleep(POLL_INTERVAL / 4);
  }
}

/**
 * Has the player of a page, standing before the gate guard and carrying
 * both the message and the token, talk to her.  The player faces her and
 * is prompted to talk to her.  Talked to, she says that nobody gets
 * through, and the player is offered the reply that shows her the token.
 * Enter chooses it, and she says she lets the player through, which stays
 * where it is, and no ending shows, while the dialogue is open.  Enter ends
 * it, and the page shows the player jump to the road beyond the palisade
 * gate, never drawn in the gate.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {number} id - The identifier of the player of the page.
 * @returns {Promise<void>} A promise settled once Enter has ended the
 *   dialogue, and the player stands beyond the gate.
 * @throws {Error} If the page does not show the talk so.
 */
async function talkToGuard(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  const look = (): Promise<QuestLook> => readQuestLook(session, context, id);
  const isShowing = (seen: QuestLook, shown: DialogueShown): boolean =>
    JSON.stringify(seen.dialogue) === JSON.stringify(shown) &&
    seen.speech === null;
  await faceInVillage(session, context, id, GUARD_SPOT);
  await waitFor(
    look,
    (seen: QuestLook) => seen.prompt === GUARD_TALK_PROMPT,
    ACTION_TIMEOUT,
    (seen: QuestLook) =>
      `Before the gate guard, the first page tells ` +
      `${describeQuestLook(seen)}.`,
  );
  await tapKey(session, context, ' ');
  await waitFor(
    look,
    (seen: QuestLook) => isShowing(seen, GUARD_HALT),
    ACTION_TIMEOUT,
    (seen: QuestLook) =>
      `With the space bar pressed before the gate guard, the first page ` +
      `tells ${describeQuestLook(seen)}.`,
  );
  await tapKey(session, context, KEYS.enter);
  await waitFor(
    look,
    (seen: QuestLook) => isShowing(seen, GUARD_PASS),
    ACTION_TIMEOUT,
    (seen: QuestLook) =>
      `With the token shown to the gate guard, the first page tells ` +
      `${describeQuestLook(seen)}.`,
  );
  await sleep(DIALOGUE_HOLD_DURATION);
  const held: QuestLook = await look();
  if (
    !isShowing(held, GUARD_PASS) ||
    held.own === null ||
    measureApart(held.own, GATE_OUTSIDE_STAND) <= STAND_NEARNESS
  ) {
    throw new Error(
      `As the gate guard lets its player through, before it answers her, ` +
        `the first page tells ${describeQuestLook(held)}.`,
    );
  }
  if (await isEndingShown(session, context)) {
    throw new Error(
      'As the gate guard lets its player through, the first page shows ' +
        'the ending over the dialogue.',
    );
  }
  await tapKey(session, context, KEYS.enter);
  await expectMoved(
    session,
    context,
    id,
    (seen: QuestLook) => seen.dialogue === null,
    GATE_OUTSIDE_STAND,
    'the gate guard answered as she lets its player through',
  );
}

/**
 * Has the player of a page talk to the gate guard, who says something in
 * passing and moves it to the other side of the palisade gate.  The
 * player faces what it is to face and is prompted to talk to her.  Talked
 * to, she says what she is to say, and the page shows the player jump to
 * where she moves it, never drawn in the gate, with no dialogue and no
 * ending.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {number} id - The identifier of the player of the page.
 * @param {GateCrossing} crossing - How the player crosses the gate.
 * @returns {Promise<void>} A promise settled once the player has crossed.
 * @throws {Error} If the page does not show it so.
 */
async function crossGate(
  session: BidiSession,
  context: string,
  id: number,
  { faced, speech, stand, what }: GateCrossing,
): Promise<void> {
  await faceInVillage(session, context, id, faced);
  await waitFor(
    () => readQuestLook(session, context, id),
    (seen: QuestLook) => seen.prompt === GUARD_TALK_PROMPT,
    ACTION_TIMEOUT,
    (seen: QuestLook) =>
      `Before ${what}, the first page tells ${describeQuestLook(seen)}.`,
  );
  await tapKey(session, context, ' ');
  await expectMoved(
    session,
    context,
    id,
    (seen: QuestLook) =>
      seen.dialogue === null &&
      JSON.stringify(seen.speech) === JSON.stringify(speech),
    stand,
    what,
  );
  if (await isEndingShown(session, context)) {
    throw new Error(`With ${what}, the first page shows the ending.`);
  }
}

/**
 * Reads how a page shows its ending sheet.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<EndingLook>} How the page shows it.
 */
async function readEndingLook(
  session: BidiSession,
  context: string,
): Promise<EndingLook> {
  return (await readPageJson(
    session,
    context,
    ENDING_EXPRESSION,
  )) as EndingLook;
}

/**
 * Describes how a page shows its ending sheet, for an error message.
 *
 * @param {EndingLook} look - How the page shows it.
 * @returns {string} The description.
 */
function describeEndingLook(look: EndingLook): string {
  const { figures, heading, ...rest } = look;
  return (
    `the ending sheet ${JSON.stringify({ ...rest, words: undefined })}, ` +
    'the camera at ' +
    `${heading.toFixed(1)} degrees and the players ${JSON.stringify(figures)}`
  );
}

/**
 * Tells whether a page shows its ending sheet unrolled, at the end of the
 * story or at the credits, with the words of a language.
 *
 * @param {EndingLook} look - How the page shows it.
 * @param {typeof ENDING_WORDS | typeof ZH_TW_ENDING_WORDS} words - The
 *   words of the language.
 * @param {string} content - What it is to show: `ending` or `credits`.
 * @returns {boolean} Whether it does.
 */
function isEndingWorded(
  look: EndingLook,
  words: typeof ENDING_WORDS | typeof ZH_TW_ENDING_WORDS,
  content: 'ending' | 'credits',
): boolean {
  const isWorded: boolean =
    content === 'ending'
      ? look.text === words.text && look.end === words.end
      : look.title === words.title &&
        JSON.stringify(look.lines) === JSON.stringify(words.lines);
  return (
    look.isOpen &&
    look.content === content &&
    look.motion === 'shown' &&
    isWorded &&
    !look.isHelpOpen &&
    !look.isBagOpen
  );
}

/**
 * Sets the size of the view of a page, and waits for it to settle.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {Readonly<{ width: number; height: number }> | null} viewport - The
 *   size, or `null` for that of its window.
 * @param {number | null} pixelRatio - The pixels to a CSS pixel, or `null`
 *   for those of the screen.
 * @returns {Promise<void>} A promise settled once the view has settled.
 */
async function setViewSize(
  session: BidiSession,
  context: string,
  viewport: Readonly<{ width: number; height: number }> | null,
  pixelRatio: number | null,
): Promise<void> {
  await session.send('browsingContext.setViewport', {
    context,
    viewport,
    devicePixelRatio: pixelRatio,
  });
  await sleep(VIEW_SETTLE_DURATION);
}

/**
 * Drags the mouse up across the middle of the view of a page, as far as a
 * share of its height.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {Readonly<{ width: number; height: number }>} viewport - The size
 *   of the view.
 * @returns {Promise<void>} A promise settled once the mouse is released.
 */
async function dragUp(
  session: BidiSession,
  context: string,
  viewport: Readonly<{ width: number; height: number }>,
): Promise<void> {
  const x: number = Math.round(viewport.width / 2);
  const y: number = Math.round(viewport.height / 2);
  await session.send('input.performActions', {
    context,
    actions: [
      {
        type: 'pointer',
        id: 'mouse',
        parameters: { pointerType: 'mouse' },
        actions: [
          { type: 'pointerMove', x, y: y + 40 },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerMove', x, y: y - 40, duration: 300 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ],
  });
  await session.send('input.releaseActions', { context });
}

/**
 * Watches the scroll of the ending sheet of a page as it moves, until it
 * stands unrolled or closes, and checks at every look that the parchment
 * moves as one with the rollers: its top under the top roller and its
 * bottom under the bottom roller, without a gap or parchment beyond them.
 * A few of the views are saved if the environment names a directory for
 * them, each named after the motion and the look.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} prefix - What the names of the views saved start with.
 * @returns {Promise<readonly string[]>} The motions seen, one for each
 *   look.
 * @throws {Error} If the parchment and the rollers part.
 */
async function watchScroll(
  session: BidiSession,
  context: string,
  prefix: string,
): Promise<readonly string[]> {
  const seen: string[] = [];
  const deadline: number = Date.now() + ROLL_DURATION * 3 + ACTION_TIMEOUT;
  for (;;) {
    const look: EndingLook = await readEndingLook(session, context);
    if (!look.isOpen || look.motion === 'shown' || Date.now() > deadline) {
      return seen;
    }
    const { edges } = look;
    const isUnder = (
      edge: number,
      roller: readonly [number, number],
    ): boolean => edge >= roller[0] - 1 && edge <= roller[1] + 1;
    if (
      edges === null ||
      !isUnder(edges.paper[0], edges.top) ||
      !isUnder(edges.paper[1], edges.bottom)
    ) {
      throw new Error(
        `As its scroll moves, the first page draws the rollers and the ` +
          `parchment at ${JSON.stringify(edges)}: ` +
          `${describeEndingLook(look)}.`,
      );
    }
    seen.push(look.motion);
    if (seen.length % 3 === 1) {
      await saveView(
        session,
        context,
        `${prefix}-${look.content}-${look.motion}-` +
          `${String(seen.length).padStart(2, '0')}.png`,
      );
    }
    await sleep(POLL_INTERVAL / 2);
  }
}

/**
 * Waits until a page shows its ending sheet as awaited.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {(seen: EndingLook) => boolean} isAwaited - Tells whether the page
 *   shows it as awaited.
 * @param {string} what - What is done to the page, for the error message.
 * @returns {Promise<EndingLook>} How the page shows it then.
 * @throws {Error} If the page does not show it so in time.
 */
function expectEndingLook(
  session: BidiSession,
  context: string,
  isAwaited: (seen: EndingLook) => boolean,
  what: string,
): Promise<EndingLook> {
  return waitFor(
    () => readEndingLook(session, context),
    isAwaited,
    ACTION_TIMEOUT,
    (seen: EndingLook) =>
      `With ${what}, the first page tells ${describeEndingLook(seen)}.`,
  );
}

/**
 * Saves the view of the scroll of the ending sheet of a page half unrolled,
 * if it is caught so, and if the environment names a directory for the
 * views.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} name - The file name to save the view under.
 * @returns {Promise<void>} A promise settled once the scroll unrolls or
 *   stands unrolled, and the view is saved if it is to be.
 * @throws {Error} If the scroll does not unroll in time.
 */
async function saveUnrolling(
  session: BidiSession,
  context: string,
  name: string,
): Promise<void> {
  const unrolling: EndingLook = await waitFor(
    () => readEndingLook(session, context),
    (seen: EndingLook) =>
      seen.motion === 'unrolling' || seen.motion === 'shown',
    ACTION_TIMEOUT,
    (seen: EndingLook) =>
      `Before ${name}, the first page tells ${describeEndingLook(seen)}.`,
  );
  if (unrolling.motion === 'unrolling') {
    await sleep(ROLL_DURATION / 3);
    await saveView(session, context, name);
  }
}

/**
 * Checks the end of the story on the ending sheet of a page, as
 * {@link checkEnding} tells: how the sheet opens by itself once the gate
 * guard has let the player through, the keys it takes and the keys it
 * leaves to the browser, and how it looks in both languages and on a
 * phone.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, whose player
 *   holds both items in the village.
 * @param {number} id - The identifier of the player of the page.
 * @returns {Promise<void>} A promise settled once the page has passed,
 *   showing the end of the story in Traditional Chinese on a desktop.
 * @throws {Error} If the page does not show its ending sheet so.
 */
async function checkEndingStory(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  const look = (): Promise<EndingLook> => readEndingLook(session, context);
  await walkToGuard(session, context, id);
  // The view is a desktop's before the scroll unrolls, as the gate guard
  // lets the player through.
  await session.send('browsingContext.setViewport', {
    context,
    viewport: DESKTOP_VIEWPORT,
    devicePixelRatio: null,
  });
  await talkToGuard(session, context, id);
  await saveUnrolling(session, context, 'ending-unrolling.png');
  await watchScroll(session, context, 'scroll-open');
  const opened: EndingLook = await expectEndingLook(
    session,
    context,
    (seen: EndingLook) => isEndingWorded(seen, ENDING_WORDS, 'ending'),
    'the gate guard letting its player through',
  );
  if (opened.words.includes('@')) {
    throw new Error(
      `The ending sheet of the first page tells an address: "${opened.words}".`,
    );
  }
  const was: FigureView | undefined = opened.figures.find(
    (figure: FigureView) => figure.id === id,
  );
  for (const key of ['d', KEYS.left]) {
    await sendKey(session, context, 'keyDown', key);
  }
  await sleep(DIALOGUE_HOLD_DURATION);
  for (const key of ['d', KEYS.left]) {
    await sendKey(session, context, 'keyUp', key);
  }
  await tapKey(session, context, 'i');
  await sleep(VIEW_SETTLE_DURATION);
  const held: EndingLook = await look();
  const is: FigureView | undefined = held.figures.find(
    (figure: FigureView) => figure.id === id,
  );
  if (
    was === undefined ||
    is === undefined ||
    Math.hypot(is.x - was.x, is.z - was.z) > STANDING_DRIFT ||
    Math.abs(held.heading - opened.heading) > YAW_TOLERANCE ||
    !isEndingWorded(held, ENDING_WORDS, 'ending')
  ) {
    throw new Error(
      'With D and the left arrow held down, and I pressed, on the ' +
        `ending sheet, the first page moves its player from ` +
        `${JSON.stringify(was)} to ${JSON.stringify(is)}, and tells ` +
        `${describeEndingLook(held)}.`,
    );
  }
  await checkBrowserKeys(session, context, 'the ending sheet');
  await saveView(session, context, 'ending-desktop-en.png');
  await chooseLanguage(session, context, ZH_TW_NAME);
  await expectEndingLook(
    session,
    context,
    (seen: EndingLook) => isEndingWorded(seen, ZH_TW_ENDING_WORDS, 'ending'),
    `"${ZH_TW_NAME}" chosen on the ending sheet`,
  );
  await sleep(VIEW_SETTLE_DURATION);
  await saveView(session, context, 'ending-desktop-zh-tw.png');
  await setViewSize(session, context, LANDSCAPE_VIEWPORT, PHONE_PIXEL_RATIO);
  await saveView(session, context, 'ending-landscape.png');
  await setViewSize(session, context, PORTRAIT_VIEWPORT, PHONE_PIXEL_RATIO);
  await saveView(session, context, 'ending-portrait.png');
  await setViewSize(session, context, DESKTOP_VIEWPORT, null);
}

/**
 * Checks that Space rolls up the end of the story on the ending sheet of a
 * page and that it unrolls again with the credits, which fit on a desktop,
 * as {@link checkEnding} tells.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, which shows
 *   the end of the story in Traditional Chinese on a desktop.
 * @returns {Promise<void>} A promise settled once the page has passed,
 *   showing the credits in English on a desktop.
 * @throws {Error} If the page does not show its ending sheet so.
 */
async function checkEndingCredits(
  session: BidiSession,
  context: string,
): Promise<void> {
  // Space rolls the scroll up, and Esc, pressed as it does, skips nothing.
  await tapKey(session, context, ' ');
  await expectEndingLook(
    session,
    context,
    (seen: EndingLook) =>
      seen.content === 'ending' && seen.motion === 'rolling',
    'Space pressed on the end of the story',
  );
  await tapKey(session, context, KEYS.escape);
  const turned: readonly string[] = await watchScroll(
    session,
    context,
    'scroll-turn',
  );
  if (!turned.includes('rolling') || !turned.includes('unrolling')) {
    throw new Error(
      'Going on from the end of the story to the credits, the scroll of ' +
        `the first page moves through ${JSON.stringify(turned)}.`,
    );
  }
  await expectEndingLook(
    session,
    context,
    (seen: EndingLook) => isEndingWorded(seen, ZH_TW_ENDING_WORDS, 'credits'),
    'the scroll unrolled again after the end of the story',
  );
  await sleep(VIEW_SETTLE_DURATION);
  await saveView(session, context, 'credits-desktop-zh-tw.png');
  await chooseLanguage(session, context, EN_NAME);
  await expectEndingLook(
    session,
    context,
    (seen: EndingLook) => isEndingWorded(seen, ENDING_WORDS, 'credits'),
    `"${EN_NAME}" chosen again on the credits`,
  );
  await sleep(ROLL_PAUSE + VIEW_SETTLE_DURATION);
  const desktop: EndingLook = await readEndingLook(session, context);
  if (desktop.overflow > 0) {
    throw new Error(
      'On a desktop, the credits of the first page do not stand still: ' +
        `it tells ${describeEndingLook(desktop)}.`,
    );
  }
  await saveView(session, context, 'credits-desktop-en.png');
}

/**
 * Checks that the credits on the ending sheet of a page do not fit on a
 * phone held on its side, and roll up by themselves, until the wheel
 * scrolls them, and that a drag of the mouse scrolls them too, as
 * {@link checkEnding} tells.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, which shows
 *   the credits in English on a desktop.
 * @returns {Promise<void>} A promise settled once the page has passed, at
 *   the size of its window.
 * @throws {Error} If the page does not show the credits so.
 */
async function checkCreditsRoll(
  session: BidiSession,
  context: string,
): Promise<void> {
  const look = (): Promise<EndingLook> => readEndingLook(session, context);
  await setViewSize(session, context, LANDSCAPE_VIEWPORT, PHONE_PIXEL_RATIO);
  const unrolled: EndingLook = await look();
  if (unrolled.overflow <= 0 || unrolled.scrollTop !== 0) {
    throw new Error(
      'On a phone held on its side, the credits of the first page tell ' +
        `${describeEndingLook(unrolled)}.`,
    );
  }
  await saveView(session, context, 'credits-landscape.png');
  await sleep(ROLL_PAUSE + ROLL_WATCH_DURATION);
  const rolled: EndingLook = await look();
  if (
    rolled.scrollTop < LEAST_ROLL ||
    rolled.scrollTop > (ROLL_SPEED * (ROLL_WATCH_DURATION + 1000)) / 1000
  ) {
    throw new Error(
      'On a phone held on its side, the credits of the first page roll ' +
        `from ${describeEndingLook(unrolled)} to ` +
        `${describeEndingLook(rolled)}.`,
    );
  }
  await saveView(session, context, 'credits-landscape-rolled.png');
  await session.send('input.performActions', {
    context,
    actions: [
      {
        type: 'wheel',
        id: 'wheel',
        actions: [
          {
            type: 'scroll',
            x: Math.round(LANDSCAPE_VIEWPORT.width / 2),
            y: Math.round(LANDSCAPE_VIEWPORT.height / 2),
            deltaX: 0,
            deltaY: -ZOOM_DELTA * 10,
          },
        ],
      },
    ],
  });
  await sleep(VIEW_SETTLE_DURATION);
  const scrolled: EndingLook = await look();
  await sleep(ROLL_PAUSE);
  const stopped: EndingLook = await look();
  if (
    scrolled.scrollTop >= rolled.scrollTop ||
    stopped.scrollTop !== scrolled.scrollTop ||
    !isEndingWorded(stopped, ENDING_WORDS, 'credits')
  ) {
    throw new Error(
      'With the wheel turned on the rolling credits, the first page tells ' +
        `${describeEndingLook(scrolled)}, and then ` +
        `${describeEndingLook(stopped)}.`,
    );
  }
  await dragUp(session, context, LANDSCAPE_VIEWPORT);
  await sleep(VIEW_SETTLE_DURATION);
  const dragged: EndingLook = await look();
  if (
    dragged.scrollTop <= stopped.scrollTop ||
    !isEndingWorded(dragged, ENDING_WORDS, 'credits')
  ) {
    throw new Error(
      'With the mouse dragged up the credits, the first page tells ' +
        `${describeEndingLook(stopped)}, and then ` +
        `${describeEndingLook(dragged)}.`,
    );
  }
  await setViewSize(session, context, PORTRAIT_VIEWPORT, PHONE_PIXEL_RATIO);
  await saveView(session, context, 'credits-portrait.png');
  await setViewSize(session, context, null, null);
}

/**
 * Checks that a click around the ending sheet of a page rolls it up and
 * closes it.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, which shows
 *   the credits.
 * @returns {Promise<void>} A promise settled once the sheet is closed.
 * @throws {Error} If the page does not show the sheet so.
 */
async function checkEndingClosed(
  session: BidiSession,
  context: string,
): Promise<void> {
  await evaluateInPage(
    session,
    context,
    `(() => {
      document.querySelector('.ending')?.click();
      return '';
    })()`,
  );
  const closing: readonly string[] = await watchScroll(
    session,
    context,
    'scroll-close',
  );
  if (!closing.includes('rolling')) {
    throw new Error(
      'With the page around the credits clicked, the scroll of the first ' +
        `page moves through ${JSON.stringify(closing)}.`,
    );
  }
  await expectEndingLook(
    session,
    context,
    (seen: EndingLook) => !seen.isOpen,
    'the credits rolled up',
  );
}

/**
 * Checks that once the ending sheet of a page has been shown, the help
 * sheet, opening at its first page as ever, has a last page of the
 * credits, which the right arrow turns to.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, whose ending
 *   sheet has been shown and closed.
 * @returns {Promise<void>} A promise settled once the help sheet is closed.
 * @throws {Error} If the page does not show the help sheet so.
 */
async function checkHelpCredits(
  session: BidiSession,
  context: string,
): Promise<void> {
  const readHelp = (): Promise<HelpLook> => readHelpLook(session, context);
  // Esc opens the settings menu, at the help sheet, which Enter opens.
  await tapKey(session, context, KEYS.escape);
  await tapKey(session, context, KEYS.enter);
  await waitFor(
    readHelp,
    (seen: HelpLook) =>
      seen.isOpen && seen.page === 0 && seen.dotCount === HELP_PAGE_COUNT + 1,
    ACTION_TIMEOUT,
    (seen: HelpLook) =>
      `With the help sheet chosen in the settings menu after the ending, ` +
      `the first page tells ${describeHelpLook(seen)}.`,
  );
  for (let turn = 0; turn <= HELP_PAGE_COUNT; turn++) {
    await tapKey(session, context, KEYS.right);
  }
  await waitFor(
    readHelp,
    (seen: HelpLook) =>
      seen.page === CREDITS_PAGE &&
      seen.subtitle === ENDING_WORDS.title &&
      JSON.stringify(seen.creditsLines) ===
        JSON.stringify(ENDING_WORDS.lines),
    ACTION_TIMEOUT,
    (seen: HelpLook) =>
      `With the right arrow pressed to the last page after the ending, the ` +
      `first page tells ${describeHelpLook(seen)}.`,
  );
  await sleep(VIEW_SETTLE_DURATION);
  await saveView(session, context, 'help-credits.png');
  // Esc leaves the sheet for the settings menu, where Enter opens it again.
  await tapKey(session, context, KEYS.escape);
  await tapKey(session, context, KEYS.enter);
  await waitFor(
    readHelp,
    (seen: HelpLook) => seen.isOpen && seen.page === 0,
    ACTION_TIMEOUT,
    (seen: HelpLook) =>
      `With the help sheet chosen again after the credits, the first page ` +
      `tells ${describeHelpLook(seen)}.`,
  );
  await tapKey(session, context, KEYS.escape);
  await tapKey(session, context, KEYS.escape);
  await waitFor(
    readHelp,
    (seen: HelpLook) => !seen.isOpen && !seen.isMenuOpen,
    ACTION_TIMEOUT,
    (seen: HelpLook) =>
      `With Esc pressed on the help sheet and on the settings menu, the ` +
      `first page tells ${describeHelpLook(seen)}.`,
  );
}

/**
 * Checks the ending sheet, which a page opens by itself once its player,
 * holding both the message from Clovervale and the token of the spy, walks
 * up the mountain road to the gate guard, shows her the token, and is let
 * through, as {@link talkToGuard} tells: a scroll whose rollers
 * part from the middle as it unrolls, the parchment between them at every
 * look as {@link watchScroll} tells, which tells the end of the story and
 * "The End" alone, in English and in Traditional Chinese; that while it
 * is open a walking key and an arrow held down neither walk the player nor
 * turn the camera, I does not open the bag, and the keys of the browser
 * are left to it; that Space rolls it up, a press of Esc meanwhile doing
 * nothing, and it unrolls again with the credits, with the version of the
 * game from its package, its author without an address, the AI that
 * assisted, the music, the libraries and the licenses; that on a desktop
 * the credits fit and stand still, while on a phone held on its side they
 * do not, and roll up by themselves after a moment, until the wheel
 * scrolls them, which stops them, and a drag of the mouse scrolls them
 * too, neither leaving the sheet; that a click around it rolls it up and
 * closes it; that once it has been shown, the help sheet, opening at its
 * first page as ever, has a last page of the credits, which the right
 * arrow turns to; and that the player, left on the road beyond the gate,
 * goes up it, and back and forth through the gate with the guard, without
 * the ending showing again, as {@link checkGateAfterEnding} tells.  If the
 * environment names a directory for the views, the view of the sheet as it
 * unrolls is saved.  So are the views of the end of the story and of the
 * credits on a desktop, in both languages, and on a phone held on its side
 * and upright.  So are the views of the page of the credits of the help
 * sheet and up the road beyond the gate.  The sheets are left closed, the
 * page in English at the size of its window, and the player a little way
 * inside the mouth of the road.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, whose player
 *   holds both items in the village.
 * @param {number} id - The identifier of the player of the page.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show its ending sheet so.
 */
export async function checkEnding(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  await checkEndingStory(session, context, id);
  await checkEndingCredits(session, context);
  await checkCreditsRoll(session, context);
  await checkEndingClosed(session, context);
  await checkHelpCredits(session, context);
  await checkGateAfterEnding(session, context, id);
}

/**
 * Checks that once the ending of a page has been shown and closed, its
 * player still stands on the road beyond the palisade gate, where the gate
 * guard let it through, walks partway up the road toward the shore of the
 * mountain lake, and is let back in by the guard through the gate; that
 * talked to again from the
 * valley, she only bids it farewell in passing and lets it through, and
 * lets it back in once more; and that the page shows the ending no more,
 * as {@link crossGate} tells.  The view up
 * the road from there, toward the lake and the pass, is saved if the
 * environment names a directory for the views.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, whose ending
 *   has been shown and closed.
 * @param {number} id - The identifier of the player of the page.
 * @returns {Promise<void>} A promise settled once the player is back in
 *   the valley, a little way inside the mouth of the road.
 * @throws {Error} If the player does not stand or walk so, or the page
 *   shows the ending again.
 */
async function checkGateAfterEnding(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  const closed: QuestLook = await readQuestLook(session, context, id);
  if (
    closed.own === null ||
    measureApart(closed.own, GATE_OUTSIDE_STAND) > STAND_NEARNESS
  ) {
    throw new Error(
      'Once the ending is closed, the first page has its player at ' +
        `${JSON.stringify(closed.own)}, not beyond the palisade gate.`,
    );
  }
  await walkInVillage(
    session,
    context,
    id,
    PAST_GATE_SPOT,
    'up the road beyond the palisade gate',
  );
  await turnCameraTo(session, context, id, 0);
  await saveView(session, context, 'beyond-gate.png');
  await turnCameraTo(session, context, id, closed.heading);
  await walkInVillage(
    session,
    context,
    id,
    GATE_OUTSIDE_STAND,
    'back down the road to the palisade gate',
  );
  await crossGate(session, context, id, LET_BACK_IN);
  await walkInVillage(
    session,
    context,
    id,
    BEFORE_GUARD,
    'back to the gate guard',
  );
  await crossGate(session, context, id, SEEN_OFF);
  await sleep(VIEW_SETTLE_DURATION);
  if (await isEndingShown(session, context)) {
    throw new Error(
      'Seen off by the gate guard after the ending, the first page shows ' +
        'the ending again.',
    );
  }
  await crossGate(session, context, id, LET_BACK_IN);
  await walkInVillage(
    session,
    context,
    id,
    INSIDE_MOUTH,
    'back into the valley',
  );
}

/**
 * Checks the page of the credits of the help sheet by touch on a phone:
 * that once the page is used by touch, the help sheet its item in the
 * settings menu opens, at the page of touch, turns on to the credits with
 * its arrow tapped, which do not fit the sheet on the phone held on its
 * side and scroll inside it; and that the button at its foot leaves it for
 * the settings menu, whose cross closes it.  The views of the page of the
 * credits on the phone held on its side and upright are saved if the
 * environment names a directory for them.  The page is left used by
 * touch, at the size of its window, the sheet and the menu closed.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page, whose ending
 *   has been shown.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show the credits so.
 */
export async function checkCreditsByTouch(
  session: BidiSession,
  context: string,
): Promise<void> {
  const look = (): Promise<HelpLook> => readHelpLook(session, context);
  const tap = async (x: number, y: number): Promise<void> => {
    await session.send('input.performActions', {
      context,
      actions: [
        {
          type: 'pointer',
          id: 'finger',
          parameters: { pointerType: 'touch' },
          actions: [
            { type: 'pointerMove', x, y },
            { type: 'pointerDown', button: 0 },
            { type: 'pause', duration: TOUCH_TAP_DURATION },
            { type: 'pointerUp', button: 0 },
          ],
        },
      ],
    });
  };
  const tapElement = async (selector: string): Promise<void> => {
    const [x, y] = (await readPageJson(
      session,
      context,
      `(() => {
        const box = document.querySelector(${JSON.stringify(selector)})
          .getBoundingClientRect();
        return JSON.stringify([
          Math.round(box.left + box.width / 2),
          Math.round(box.top + box.height / 2),
        ]);
      })()`,
    )) as [number, number];
    await tap(x, y);
  };
  const expectLook = (
    isAwaited: (seen: HelpLook) => boolean,
    what: string,
  ): Promise<HelpLook> =>
    waitFor(
      look,
      isAwaited,
      ACTION_TIMEOUT,
      (seen: HelpLook) =>
        `With ${what}, the page used by touch tells ` +
        `${describeHelpLook(seen)}.`,
    );

  await setViewSize(session, context, LANDSCAPE_VIEWPORT, PHONE_PIXEL_RATIO);
  // A first tap on the scene has the page lay itself out for touch, which
  // moves the settings button.
  await tap(
    Math.round(LANDSCAPE_VIEWPORT.width / 3),
    Math.round(LANDSCAPE_VIEWPORT.height / 3),
  );
  await sleep(VIEW_SETTLE_DURATION);
  await tapElement('.settings-button');
  await expectLook(
    (seen: HelpLook) => seen.isMenuOpen,
    'the settings button tapped after the ending',
  );
  await tapElement('.settings-item.is-help');
  await expectLook(
    (seen: HelpLook) => seen.isOpen && seen.page === TOUCH_PAGE,
    'the help sheet in the settings menu tapped after the ending',
  );
  await tapElement('.help-next');
  await expectLook(
    (seen: HelpLook) =>
      seen.page === CREDITS_PAGE &&
      JSON.stringify(seen.creditsLines) ===
        JSON.stringify(ENDING_WORDS.lines),
    'the arrow to the next page tapped on the page of touch',
  );
  const overflow = Number(
    await evaluateInPage(
      session,
      context,
      `(() => {
        const sheet = document.querySelector('.help-sheet');
        return String(sheet.scrollHeight - sheet.clientHeight);
      })()`,
    ),
  );
  if (overflow <= 0) {
    throw new Error(
      'Used by touch on a phone held on its side, the page of the credits ' +
        `of the help sheet is ${String(overflow)} pixels taller than it.`,
    );
  }
  await saveView(session, context, 'help-credits-touch-landscape.png');
  await setViewSize(session, context, PORTRAIT_VIEWPORT, PHONE_PIXEL_RATIO);
  await saveView(session, context, 'help-credits-touch-portrait.png');
  await tapElement('.help-ok');
  await expectLook(
    (seen: HelpLook) => !seen.isOpen && seen.isMenuOpen,
    'the button at the foot of the credits tapped',
  );
  await tapElement('.settings-close');
  await expectLook(
    (seen: HelpLook) => !seen.isMenuOpen,
    'the cross of the settings menu tapped',
  );
  await setViewSize(session, context, null, null);
}

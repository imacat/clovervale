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
 * @module scripts/test-browser/language Checks the language the page speaks.
 */

import type { SpeechView } from '@clovervale/client/debug-contract';

import type { BidiSession } from './bidi.ts';
import {
  ACTION_TIMEOUT,
  EN_NAME,
  NANCY_WELCOME,
  PAGE_LANGUAGE,
  SPEECH_TIMEOUT,
  TALK_KEY,
  TALK_PROMPT,
  ZH_TW_NAME,
} from './constants.ts';
import { evaluateInPage, tapKey, waitFor } from './page.ts';

/** What a page shows in words, in the language it speaks. */
interface LanguageLook {
  /** The language of the page, as its document tells. */
  readonly lang: string;
  /** The title of the page. */
  readonly title: string;
  /** The titles of the panel and of its folders, in order. */
  readonly titles: readonly string[];
  /** The values the panel displays, by their names. */
  readonly panel: Readonly<Record<string, string>>;
  /** The prompt the page shows, or `null` if it shows none. */
  readonly prompt: string | null;
  /** The bubble the page shows, or `null` if it shows none. */
  readonly speech: SpeechView | null;
}

/** What Nancy says, either line of hers. */
const NANCY_LINES: ReadonlySet<string> = new Set([
  NANCY_WELCOME,
  'There are wild dogs at the village gate, and no one can go out. What ' +
    'are we going to do?',
]);
/**
 * The languages the settings menu offers, by their own names, in the code
 * point order of those names.
 */
const LANGUAGE_NAMES: readonly string[] = [
  'English',
  'Español',
  '日本語',
  '正體中文',
  '简体中文',
];
/**
 * The key values WebDriver gives the keys that work the settings menu: Esc,
 * the down arrow and the right arrow.
 */
const MENU_KEYS = {
  escape: '',
  down: '',
  right: '',
} as const;
/** The title of the page and of the panel in Traditional Chinese. */
const ZH_TW_TITLE = '四葉谷';
/** The title of the folder of the latest snapshot in the panel. */
const SNAPSHOT_FOLDER = 'Latest snapshot';
/** That title in Traditional Chinese. */
const ZH_TW_SNAPSHOT_FOLDER = '最新快照';
/** The name of the space bar readout of the panel in Traditional Chinese. */
const ZH_TW_SPACE_KEY = '空白鍵';
/** What that readout tells by Nancy, facing her, in Traditional Chinese. */
const ZH_TW_TALK_KEY = '與南茜交談';
/** The prompt by Nancy, facing her, in Traditional Chinese. */
const ZH_TW_TALK_PROMPT = '按空白鍵與南茜交談';
/** The name of the server status of the panel in Traditional Chinese. */
const ZH_TW_SERVER = '伺服器';
/** The start of the status of a connected page in Traditional Chinese. */
const ZH_TW_CONNECTED = '已連線';
/** The name of Nancy in Traditional Chinese. */
const ZH_TW_NANCY = '南茜';
/** What Nancy says in Traditional Chinese, either line of hers. */
const ZH_TW_NANCY_LINES: ReadonlySet<string> = new Set([
  '歡迎來到四葉谷！有事可以找村長，她住在後面最大的那間房子。',
  '村口有野狗，大家都沒辦法出門，怎麼辦？',
]);

/** Reads what a page shows in words, as JSON. */
const LANGUAGE_LOOK_EXPRESSION = `(() => {
  const panel = {};
  for (const input of document.querySelectorAll('input[aria-labelledby]')) {
    const labelId = input.getAttribute('aria-labelledby');
    const label = document.getElementById(labelId)?.textContent;
    if (label) {
      panel[label] = input.value;
    }
  }
  const prompt = document.querySelector('.interaction-prompt');
  return JSON.stringify({
    lang: document.documentElement.lang,
    title: document.title,
    titles: [...document.querySelectorAll('.panel-title, .panel-folder-title')]
      .map((title) => title.textContent),
    panel,
    prompt: prompt === null || prompt.hidden ? null : prompt.textContent,
    speech: window.clovervale.describeSpeech(),
  });
})()`;

/**
 * Reads what a page shows in words.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<LanguageLook>} What the page shows.
 */
async function readLanguageLook(
  session: BidiSession,
  context: string,
): Promise<LanguageLook> {
  return JSON.parse(
    await evaluateInPage(session, context, LANGUAGE_LOOK_EXPRESSION),
  ) as LanguageLook;
}

/**
 * Describes what a page shows in words, for the error messages.
 *
 * @param {LanguageLook} look - What the page shows.
 * @returns {string} The description.
 */
function describeLanguageLook(look: LanguageLook): string {
  const panel: string = Object.entries(look.panel)
    .map(([name, value]: [string, string]) => `${name}: "${value}"`)
    .join(', ');
  const prompt: string =
    look.prompt === null ? 'no prompt' : `the prompt "${look.prompt}"`;
  const bubble: string =
    look.speech === null
      ? 'no bubble'
      : `a bubble of ${look.speech.name} saying "${look.speech.line}"`;
  return (
    `the language "${look.lang}", the title "${look.title}", the panel ` +
    `titles "${look.titles.join('", "')}", ${prompt}, ${bubble}, and ` +
    `the panel values ${panel}`
  );
}

/**
 * Has a page speak a language, as choosing it in its settings menu does,
 * but with whatever is open on the page, through its debug hook.  The
 * settings menu itself is checked by {@link checkLanguage}.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} choice - The name of the language to choose.
 * @returns {Promise<void>} A promise settled once it is chosen.
 * @throws {Error} If the page does not come to speak the language.
 */
export async function chooseLanguage(
  session: BidiSession,
  context: string,
  choice: string,
): Promise<void> {
  const chosen: string = await evaluateInPage(
    session,
    context,
    `window.clovervale.chooseLanguage(${JSON.stringify(choice)})`,
  );
  if (chosen !== choice) {
    throw new Error(
      `With "${choice}" chosen, the page speaks "${chosen}".`,
    );
  }
}

/**
 * Reads the language the settings menu of a page shows, by its own name.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<string>} The name, or an empty string if none is shown.
 */
async function readMenuLanguage(
  session: BidiSession,
  context: string,
): Promise<string> {
  return evaluateInPage(
    session,
    context,
    `document.querySelector('.settings-menu:not([hidden]) ` +
      `.settings-item.is-language .settings-value')?.textContent ?? ''`,
  );
}

/**
 * Turns the language in the settings menu of a page with the right arrow,
 * the menu opened with Esc and the cursor moved down to the language, until
 * the menu shows a language, and closes the menu with Esc.  Each language
 * the menu turns to on the way is told.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} choice - The name of the language to turn to.
 * @returns {Promise<string[]>} The names of the languages the menu showed,
 *   the first as it opened and the last the one turned to.
 * @throws {Error} If the menu does not come to show the language.
 */
async function turnMenuLanguage(
  session: BidiSession,
  context: string,
  choice: string,
): Promise<string[]> {
  await tapKey(session, context, MENU_KEYS.escape);
  await tapKey(session, context, MENU_KEYS.down);
  const shown: string[] = [
    await waitFor(
      () => readMenuLanguage(session, context),
      (name: string) => name !== '',
      ACTION_TIMEOUT,
      () => 'With Esc pressed, the page shows no settings menu.',
    ),
  ];
  while (shown.at(-1) !== choice && shown.length <= LANGUAGE_NAMES.length) {
    const before: string = shown.at(-1) ?? '';
    await tapKey(session, context, MENU_KEYS.right);
    shown.push(
      await waitFor(
        () => readMenuLanguage(session, context),
        (name: string) => name !== before,
        ACTION_TIMEOUT,
        (name: string) =>
          `With the right arrow pressed on "${before}" in its settings ` +
          `menu, the page shows "${name}".`,
      ),
    );
  }
  await tapKey(session, context, MENU_KEYS.escape);
  if (shown.at(-1) !== choice) {
    throw new Error(
      `Turning the language in its settings menu, the page shows ` +
        `"${shown.join('", "')}".`,
    );
  }
  return shown;
}

/**
 * Checks that a page speaks English at first, and that once Traditional
 * Chinese is chosen in its settings menu, which offers every language in
 * order, round, it words its panel, its title and its prompt in it at
 * once, and that Nancy speaks it when the player talks to her, and that
 * once English is chosen again, it words them all in English again at
 * once, the bubble too while it is shown.
 *
 * The player stands by Nancy, facing her, as {@link checkTalk} leaves it.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not word its text so.
 */
export async function checkLanguage(
  session: BidiSession,
  context: string,
): Promise<void> {
  const look = (): Promise<LanguageLook> => readLanguageLook(session, context);
  const isEnglish = (seen: LanguageLook): boolean =>
    seen.lang === PAGE_LANGUAGE &&
    seen.title === 'Clovervale' &&
    seen.titles[0] === 'Clovervale' &&
    seen.titles.includes(SNAPSHOT_FOLDER) &&
    (seen.panel.Server ?? '').startsWith('connected') &&
    seen.panel['Space key'] === TALK_KEY &&
    seen.prompt === TALK_PROMPT &&
    (seen.speech === null ||
      (seen.speech.name === 'Nancy' && NANCY_LINES.has(seen.speech.line)));
  const before: LanguageLook = await look();
  if (!isEnglish(before)) {
    throw new Error(
      `Standing by Nancy and pinned to English, the first page tells ` +
        `${describeLanguageLook(before)}.`,
    );
  }

  const turned: string[] = await turnMenuLanguage(session, context, ZH_TW_NAME);
  const expected: readonly string[] = LANGUAGE_NAMES.slice(
    0,
    LANGUAGE_NAMES.indexOf(ZH_TW_NAME) + 1,
  );
  if (turned.join('\n') !== expected.join('\n')) {
    throw new Error(
      `Turning the language in its settings menu from English, the first ` +
        `page shows "${turned.join('", "')}".`,
    );
  }
  const isChinese = (seen: LanguageLook): boolean =>
    seen.lang === 'zh-TW' &&
    seen.title === ZH_TW_TITLE &&
    seen.titles[0] === ZH_TW_TITLE &&
    seen.titles.includes(ZH_TW_SNAPSHOT_FOLDER) &&
    (seen.panel[ZH_TW_SERVER] ?? '').startsWith(ZH_TW_CONNECTED) &&
    seen.panel[ZH_TW_SPACE_KEY] === ZH_TW_TALK_KEY &&
    seen.prompt === ZH_TW_TALK_PROMPT;
  await waitFor(
    look,
    isChinese,
    ACTION_TIMEOUT,
    (seen: LanguageLook) =>
      `With "${ZH_TW_NAME}" chosen in its settings menu by Nancy, the ` +
      `first page tells ${describeLanguageLook(seen)}.`,
  );
  await tapKey(session, context, ' ');
  await waitFor(
    look,
    (seen: LanguageLook) =>
      seen.speech?.name === ZH_TW_NANCY &&
      ZH_TW_NANCY_LINES.has(seen.speech.line),
    ACTION_TIMEOUT,
    (seen: LanguageLook) =>
      `Standing by Nancy, with the space bar pressed in "${ZH_TW_NAME}", ` +
      `the first page tells ${describeLanguageLook(seen)}.`,
  );

  await chooseLanguage(session, context, EN_NAME);
  const after: LanguageLook = await waitFor(
    look,
    isEnglish,
    ACTION_TIMEOUT,
    (seen: LanguageLook) =>
      `With "${EN_NAME}" chosen again, the first page tells ` +
      `${describeLanguageLook(seen)}.`,
  );
  if (after.speech === null) {
    throw new Error(
      `With "${EN_NAME}" chosen while Nancy speaks, the first page tells ` +
        `${describeLanguageLook(after)}.`,
    );
  }
  await waitFor(
    look,
    (seen: LanguageLook) => seen.speech === null,
    SPEECH_TIMEOUT,
    (seen: LanguageLook) =>
      `A while after its player talked to Nancy again, the first page ` +
      `tells ${describeLanguageLook(seen)}.`,
  );
}

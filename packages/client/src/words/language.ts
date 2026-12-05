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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/words/language The languages the page speaks, and choosing
 *   the one it speaks to the person at it.
 */

import type { MessageTable } from '../messages/en.ts';
import type { PageStorage } from '../page/page-storage.ts';

/** A language the page speaks, by its language tag. */
export type LanguageCode = 'en' | 'es' | 'ja' | 'zh-TW' | 'zh-CN';

/**
 * A language the page speaks, of a given language tag.
 *
 * @template Code
 */
export interface LanguageOf<Code extends LanguageCode> {
  /** The language tag of the language. */
  readonly code: Code;
  /** The name of the language, in the language itself. */
  readonly name: string;
  /**
   * The fonts to draw text of the language in, as a CSS font family list,
   * so that its characters take the forms the language gives them.
   */
  readonly fontFamily: string;
  /**
   * Tells whether a language tag, as the browser tells it, asks for the
   * language.
   *
   * @param {string} primary - The primary subtag, in lower case.
   * @param {readonly string[]} rest - The subtags after it, in lower case.
   * @returns {boolean} Whether the tag asks for the language.
   */
  readonly matches: (primary: string, rest: readonly string[]) => boolean;
  /**
   * Loads the text of the page in the language, or `null` for the default
   * language, whose text the page always has.
   *
   * @returns {Promise<MessageTable>} The text, by message.
   */
  readonly loadMessages: Code extends typeof DEFAULT_LANGUAGE
    ? null
    : () => Promise<MessageTable>;
}

/** A language the page speaks. */
export type Language = {
  [Code in LanguageCode]: LanguageOf<Code>;
}[LanguageCode];

/** The regions whose Chinese is written in Traditional characters. */
const TRADITIONAL_REGIONS: ReadonlySet<string> = new Set(['tw', 'hk', 'mo']);

/** The regions whose Chinese is written in Simplified characters. */
const SIMPLIFIED_REGIONS: ReadonlySet<string> = new Set(['cn', 'sg']);

/**
 * Tells whether the subtags after `zh` ask for Traditional Chinese.
 *
 * @param {readonly string[]} rest - The subtags, in lower case.
 * @returns {boolean} Whether they name Traditional characters, or else,
 *   unless they name Simplified characters, a region whose Chinese is
 *   written in Traditional characters.
 */
function isTraditionalChinese(rest: readonly string[]): boolean {
  if (rest.includes('hant')) {
    return true;
  }
  if (rest.includes('hans')) {
    return false;
  }
  return TRADITIONAL_REGIONS.has(rest[0] ?? '');
}

/**
 * Tells whether the subtags after `zh` ask for Simplified Chinese.
 *
 * @param {readonly string[]} rest - The subtags, in lower case.
 * @returns {boolean} Whether, without naming Traditional characters, they
 *   name Simplified characters, say nothing more, or name a region whose
 *   Chinese is written in Simplified characters.
 */
function isSimplifiedChinese(rest: readonly string[]): boolean {
  if (rest.includes('hant')) {
    return false;
  }
  if (rest.includes('hans') || rest.length === 0) {
    return true;
  }
  return SIMPLIFIED_REGIONS.has(rest[0] ?? '');
}

/**
 * The languages the page speaks, by their language tags, in the code point
 * order of their names.
 */
const LANGUAGE_TABLE: {
  readonly [Code in LanguageCode]: LanguageOf<Code>;
} = {
  en: {
    code: 'en',
    name: 'English',
    fontFamily: 'sans-serif',
    matches: (primary: string) => primary === 'en',
    loadMessages: null,
  },
  es: {
    code: 'es',
    name: 'Español',
    fontFamily: 'sans-serif',
    matches: (primary: string) => primary === 'es',
    loadMessages: async () => (await import('../messages/es.ts')).ES_MESSAGES,
  },
  ja: {
    code: 'ja',
    name: '日本語',
    fontFamily:
      '"Noto Sans CJK JP", "Noto Sans JP", "Source Han Sans JP", ' +
      '"Hiragino Sans", "Yu Gothic", Meiryo, sans-serif',
    matches: (primary: string) => primary === 'ja',
    loadMessages: async () => (await import('../messages/ja.ts')).JA_MESSAGES,
  },
  'zh-TW': {
    code: 'zh-TW',
    name: '正體中文',
    fontFamily:
      '"Noto Sans CJK TC", "Noto Sans TC", "Source Han Sans TC", ' +
      '"PingFang TC", "Microsoft JhengHei", sans-serif',
    matches: (primary: string, rest: readonly string[]) =>
      primary === 'zh' && isTraditionalChinese(rest),
    loadMessages: async () =>
      (await import('../messages/zh-tw.ts')).ZH_TW_MESSAGES,
  },
  'zh-CN': {
    code: 'zh-CN',
    name: '简体中文',
    fontFamily:
      '"Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", ' +
      '"PingFang SC", "Microsoft YaHei", sans-serif',
    matches: (primary: string, rest: readonly string[]) =>
      primary === 'zh' && isSimplifiedChinese(rest),
    loadMessages: async () =>
      (await import('../messages/zh-cn.ts')).ZH_CN_MESSAGES,
  },
};

/**
 * The languages the page speaks, in the code point order of their names.
 */
export const LANGUAGES: readonly Language[] = Object.values(LANGUAGE_TABLE);

/** The language the page speaks without anything else to go by. */
export const DEFAULT_LANGUAGE = 'en' satisfies LanguageCode;

/** The key the choice of a language is remembered by. */
const STORAGE_KEY = 'clovervale.language';

/**
 * Finds a language the page speaks.
 *
 * @param {Code} code - The language tag of the language.
 * @returns {LanguageOf<Code>} The language.
 * @template Code
 */
export function findLanguage<Code extends LanguageCode>(
  code: Code,
): LanguageOf<Code> {
  return LANGUAGE_TABLE[code];
}

/**
 * Finds the language the page speaks for a language tag.
 *
 * @param {string} tag - The language tag, as the browser tells it, in any
 *   case.
 * @returns {LanguageCode | null} Traditional Chinese for the Chinese of
 *   Taiwan, Hong Kong and Macau or in Traditional characters, and
 *   Simplified Chinese for the Chinese of China and Singapore, in
 *   Simplified characters or without more said.  It is Japanese for any
 *   Japanese, Spanish for any Spanish, English for any English, and `null`
 *   for anything else.
 */
export function matchLanguage(tag: string): LanguageCode | null {
  const [primary = '', ...rest] = tag.toLowerCase().split('-');
  const matched: Language | undefined = LANGUAGES.find(
    (language: Language) => language.matches(primary, rest),
  );
  return matched?.code ?? null;
}

/**
 * Chooses the language the page speaks.
 *
 * @param {LanguageCode | null} saved - The language the person chose
 *   before, if any.
 * @param {readonly string[]} preferred - The language tags the browser
 *   prefers, the most preferred first.
 * @returns {LanguageCode} The language chosen before, if any, or else the
 *   first preferred that the page speaks, as
 *   {@link matchLanguage} finds, or else English.
 */
export function chooseLanguage(
  saved: LanguageCode | null,
  preferred: readonly string[],
): LanguageCode {
  if (saved !== null) {
    return saved;
  }
  for (const tag of preferred) {
    const matched: LanguageCode | null = matchLanguage(tag);
    if (matched !== null) {
      return matched;
    }
  }
  return DEFAULT_LANGUAGE;
}

/**
 * Reads the language the person chose before.
 *
 * @param {PageStorage | null} storage - Where the choice is remembered, or
 *   `null` if nowhere.
 * @returns {LanguageCode | null} The language, or `null` if none is
 *   remembered, the storage cannot be read, or the page does not speak it.
 */
export function readSavedLanguage(
  storage: PageStorage | null,
): LanguageCode | null {
  let saved: string | null;
  try {
    saved = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
  const found: Language | undefined = LANGUAGES.find(
    (language: Language) => language.code === saved,
  );
  return found?.code ?? null;
}

/**
 * Remembers the language the person chooses, if it can.
 *
 * @param {PageStorage | null} storage - Where to remember it, or `null` if
 *   nowhere.
 * @param {LanguageCode} code - The language.
 */
export function saveLanguage(
  storage: PageStorage | null,
  code: LanguageCode,
): void {
  try {
    storage?.setItem(STORAGE_KEY, code);
  } catch {
    // The page works the same, only without remembering.
  }
}

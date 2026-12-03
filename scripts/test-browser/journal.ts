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
 * @module scripts/test-browser/journal Checks the journal of the quests:
 *   opened with J, listing the quests of the player and showing what was
 *   said in one, the reply the player chose included, and marking the
 *   quests the player has not read, and its button while there is any,
 *   with a red dot until the player reads them, before and after the page
 *   is loaded again.
 */

import type { BidiSession } from './bidi.ts';
import { ACTION_TIMEOUT, KEYS, PAGE_TIMEOUT } from './constants.ts';
import { evaluateInPage, setControl, tapKey, waitFor } from './page.ts';
import { readQuestLook, turnCameraTo } from './village-walk.ts';
import type { QuestLook } from './village-walk.ts';

/** A quest as the journal of a page lists it. */
interface ListedLook {
  /** The title of the quest. */
  readonly title: string;
  /** Whether it is marked done. */
  readonly isDone: boolean;
  /** Whether it is marked unread with a red dot. */
  readonly isNew: boolean;
}

/** Something said in a quest, as the journal of a page shows it. */
interface EntryLook {
  /** Who said it. */
  readonly speaker: string;
  /** What was said. */
  readonly text: string;
  /** Whether it is shown as a reply the player chose. */
  readonly isReply: boolean;
}

/** How a page shows its journal. */
interface JournalLook {
  /** Whether the button of the journal shows the red dot of something new. */
  readonly isButtonNew: boolean;
  /** Whether the sheet of the journal is shown. */
  readonly isOpen: boolean;
  /** The title of the sheet. */
  readonly title: string;
  /** The quests listed, none while a quest is shown. */
  readonly quests: readonly ListedLook[];
  /** What was said in the quest shown, or `null` while the list is. */
  readonly entries: readonly EntryLook[] | null;
}

/** The title of the quest of Toby, hurt, in English. */
const TOBY_QUEST_TITLE = 'Toby Takes a Tumble';

/**
 * What the journal shows was said in the quest of Toby, hurt, once he has
 * told of his fall and the player has promised to ask the village chief.
 */
const TOBY_FALL_ENTRIES: readonly EntryLook[] = [
  {
    speaker: 'Toby',
    text:
      'Waaah… I fell down just now and it really hurts. Mommy and Daddy ' +
      "have both gone to the fields. Mommy said if anything's wrong, I can " +
      'go to the village chief…',
    isReply: false,
  },
  {
    speaker: 'You',
    text:
      "I'll go ask the village chief. You wait here, and don't wander off.",
    isReply: true,
  },
];

/** The expression that tells how a page shows its journal, as JSON. */
const JOURNAL_EXPRESSION = `JSON.stringify((() => {
  const sheet = document.querySelector('.journal-sheet');
  const list = document.querySelector('.journal-list');
  const said = document.querySelector('.journal-entries');
  const dot = document.querySelector('.journal-button .journal-new');
  const read = (element, selector) =>
    element.querySelector(selector)?.textContent ?? '';
  return {
    isButtonNew: dot !== null && !dot.hidden,
    isOpen: sheet !== null && !sheet.hidden,
    title: sheet === null ? '' : read(sheet, '.journal-title'),
    quests:
      list === null || list.hidden
        ? []
        : [...list.querySelectorAll('.journal-quest')].map((quest) => ({
            title: read(quest, '.journal-quest-title'),
            isDone: quest.classList.contains('is-done'),
            isNew: quest.querySelector('.journal-quest-new') !== null,
          })),
    entries:
      said === null || said.hidden
        ? null
        : [...said.querySelectorAll('.journal-entry')].map((entry) => ({
            speaker: read(entry, '.journal-speaker'),
            text: read(entry, '.journal-text'),
            isReply: entry.classList.contains('is-reply'),
          })),
  };
})())`;

/**
 * Reads how a page shows its journal.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @returns {Promise<JournalLook>} How the page shows it.
 */
async function readJournalLook(
  session: BidiSession,
  context: string,
): Promise<JournalLook> {
  return JSON.parse(
    await evaluateInPage(session, context, JOURNAL_EXPRESSION),
  ) as JournalLook;
}

/**
 * Tells whether a page lists the quest of Toby, hurt, first and not done,
 * and every other quest after it done, as the journal lists the quests
 * still on before those done.
 *
 * @param {JournalLook} look - How the page shows its journal.
 * @returns {boolean} Whether it does.
 */
function isListingToby(look: JournalLook): boolean {
  const [first, ...rest] = look.quests;
  return (
    look.isOpen &&
    look.entries === null &&
    first?.title === TOBY_QUEST_TITLE &&
    !first.isDone &&
    rest.every((quest: ListedLook) => quest.isDone)
  );
}

/**
 * Tells whether a page lists the quest of Toby, hurt, first, as
 * {@link isListingToby} tells, marked unread, as the button of the journal
 * is.
 *
 * @param {JournalLook} look - How the page shows its journal.
 * @returns {boolean} Whether it does.
 */
function isListingTobyNew(look: JournalLook): boolean {
  return (
    isListingToby(look) && look.isButtonNew && look.quests[0]?.isNew === true
  );
}

/**
 * Tells whether a page lists the quest of Toby, hurt, first, as
 * {@link isListingToby} tells, with no quest marked unread, nor the button
 * of the journal.
 *
 * @param {JournalLook} look - How the page shows its journal.
 * @returns {boolean} Whether it does.
 */
function isListingAllRead(look: JournalLook): boolean {
  return (
    isListingToby(look) &&
    !look.isButtonNew &&
    look.quests.every((quest: ListedLook) => !quest.isNew)
  );
}

/**
 * Tells whether a page shows what was said in the quest of Toby, hurt,
 * once he has told of his fall.
 *
 * @param {JournalLook} look - How the page shows its journal.
 * @returns {boolean} Whether it does.
 */
function isShowingTobyFall(look: JournalLook): boolean {
  return (
    look.isOpen &&
    look.title === TOBY_QUEST_TITLE &&
    JSON.stringify(look.entries) === JSON.stringify(TOBY_FALL_ENTRIES)
  );
}

/**
 * Has a page open its journal with J, and checks that it lists the quest
 * of Toby, hurt, first, still on, and every other quest after it done;
 * that Enter shows what was said in that quest, under its title, his fall
 * as he told it and the promise the player chose; that Esc goes back to
 * the list; and that Esc closes the journal there.  On a page whose player
 * has just opened the quest, it also checks that the button of the journal
 * shows the red dot of something new before the journal opens, that the
 * quest is marked unread in the list until Enter shows it, and that once
 * every other quest marked unread has been shown too, neither the list nor
 * the button shows any red dot, even after the journal closes; on a page
 * whose player has read every quest so before, it checks that neither the
 * list nor the button shows any red dot.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {string} when - When the page is checked, for the error messages.
 * @param {boolean} isFresh - Whether the player of the page has just opened
 *   the quest of Toby, hurt, and has read no quest yet.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show its journal so in time.
 */
async function readTobyFall(
  session: BidiSession,
  context: string,
  when: string,
  isFresh: boolean,
): Promise<void> {
  const look = (): Promise<JournalLook> => readJournalLook(session, context);
  const describe =
    (after: string) =>
    (seen: JournalLook): string =>
      `${when}, with ${after}, the page shows its journal as ` +
      `${JSON.stringify(seen)}.`;
  if (isFresh) {
    await waitFor(
      look,
      (seen: JournalLook) => !seen.isOpen && seen.isButtonNew,
      ACTION_TIMEOUT,
      describe('the journal closed'),
    );
  }
  await tapKey(session, context, 'j');
  const listed: JournalLook = await waitFor(
    look,
    isFresh ? isListingTobyNew : isListingAllRead,
    ACTION_TIMEOUT,
    describe('J pressed'),
  );
  await tapKey(session, context, KEYS.enter);
  await waitFor(
    look,
    isShowingTobyFall,
    ACTION_TIMEOUT,
    describe('Enter pressed on the quest of Toby'),
  );
  await tapKey(session, context, KEYS.escape);
  await waitFor(
    look,
    (seen: JournalLook) =>
      isListingToby(seen) && seen.quests[0]?.isNew === false,
    ACTION_TIMEOUT,
    describe('Esc pressed on the quest of Toby'),
  );
  if (isFresh) {
    // Shows every other quest in turn, down the list, so that none is left
    // unread.
    for (let index = 1; index < listed.quests.length; index++) {
      await tapKey(session, context, KEYS.down);
      await tapKey(session, context, KEYS.enter);
      await waitFor(
        look,
        (seen: JournalLook) => seen.entries !== null,
        ACTION_TIMEOUT,
        describe(`Enter pressed on quest ${String(index + 1)} of the list`),
      );
      await tapKey(session, context, KEYS.escape);
      await waitFor(
        look,
        isListingToby,
        ACTION_TIMEOUT,
        describe(`Esc pressed on quest ${String(index + 1)} of the list`),
      );
    }
    await waitFor(
      look,
      isListingAllRead,
      ACTION_TIMEOUT,
      describe('every quest shown'),
    );
  }
  await tapKey(session, context, KEYS.escape);
  await waitFor(
    look,
    (seen: JournalLook) => !seen.isOpen && !seen.isButtonNew,
    ACTION_TIMEOUT,
    describe('Esc pressed on the list'),
  );
}

/**
 * Checks the journal of a page whose player has just heard Toby tell of
 * his fall and promised to ask the village chief, as
 * {@link readTobyFall} tells, reading every quest it lists, and again once
 * the page is loaded again and has its player back, with every quest left
 * read, which leaves the camera of the page as it looked.
 *
 * @param {BidiSession} session - The session with the browser.
 * @param {string} context - The browsing context of the page.
 * @param {number} id - The identifier of the player.
 * @returns {Promise<void>} A promise settled once the page has passed.
 * @throws {Error} If the page does not show its journal so in time.
 */
export async function checkJournal(
  session: BidiSession,
  context: string,
  id: number,
): Promise<void> {
  await readTobyFall(session, context, 'After the fall of Toby', true);
  const { heading } = await readQuestLook(session, context, id);
  await session.send('browsingContext.reload', { context, wait: 'complete' });
  // The page cannot be looked at until it has set itself up again.
  const lookOnceReady = async (): Promise<QuestLook | null> => {
    try {
      return await readQuestLook(session, context, id);
    } catch {
      return null;
    }
  };
  await waitFor(
    lookOnceReady,
    (seen: QuestLook | null) => seen !== null && seen.own !== null,
    PAGE_TIMEOUT,
    () => 'Reloaded after the fall of Toby, the page never has its player.',
  );
  // The reloaded page has its camera trail its player again, as it does by
  // default.
  await setControl(session, context, 'Trailing camera', false);
  await turnCameraTo(session, context, id, heading);
  await readTobyFall(
    session,
    context,
    'Reloaded after the fall of Toby',
    false,
  );
}

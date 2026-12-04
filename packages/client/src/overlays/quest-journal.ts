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
 * @module client/overlays/quest-journal The journal the person at the page
 *   opens to look back on the quests its player has opened: the list of
 *   them, and what was said in each.
 */

import type { Quest, QuestId } from '@clovervale/shared';

import { JOURNAL_KEY, isGameKey } from '../input/player-input.ts';

/** A quest as the journal lists it. */
export interface ListedQuest {
  /** The quest. */
  readonly id: QuestId;
  /** Whether the player has done it. */
  readonly isDone: boolean;
  /** Whether the player has not read it yet. */
  readonly isUnread: boolean;
}

/** What the journal makes of a key. */
export interface JournalResponse {
  /**
   * Whether the journal took the key, which is then for nothing else on
   * the page, or `null` for a key it does not take while it is closed.
   */
  readonly isHandled: boolean | null;
  /**
   * How far the key scrolls what was said in the quest shown, in steps,
   * down positive, or 0 for not at all.
   */
  readonly scroll: number;
}

/** The keys that open the quest the cursor is on. */
const ENTER_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter']);

/** A key the journal takes but does nothing more with. */
const IGNORED: JournalResponse = { isHandled: true, scroll: 0 };

/** A key the journal does not take while it is closed. */
const PASSED: JournalResponse = { isHandled: null, scroll: 0 };

/**
 * Lists the quests a player has opened as the journal lists them: those it
 * is still on first, in the order it opened them, and then those it has
 * done, the last done first.
 *
 * @param {readonly Quest[]} quests - The quests, as the server tells them:
 *   those the player is still on, in the order it opened them, and then
 *   those it has done, in the order it did them.
 * @returns {ListedQuest[]} The quests as listed.
 */
export function listQuests(quests: readonly Quest[]): ListedQuest[] {
  const listed: ListedQuest[] = quests.map(
    (quest: Quest): ListedQuest => ({
      id: quest.id,
      isDone: quest.isDone,
      isUnread: !quest.isRead,
    }),
  );
  return [
    ...listed.filter((quest: ListedQuest) => !quest.isDone),
    ...listed.filter((quest: ListedQuest) => quest.isDone).reverse(),
  ];
}

/**
 * The journal of the quests of the player of the page: whether it is open,
 * the quest its cursor is on in the list, and whether it shows what was
 * said in that quest instead of the list.
 *
 * The journal opens and closes with the J key or a click on its button,
 * opening on the list, its cursor on the first quest.  While it shows the
 * list, the up and down arrows move its cursor over the quests, stopping
 * at the ends, Enter or a click on a quest shows what was said in it, and
 * Esc closes the journal.  While it shows a quest, the up and down arrows
 * scroll what was said, and Esc goes back to the list, the cursor on the
 * quest.  The J key and Esc held down and repeating do nothing.  While the
 * journal is open, it takes every other key of the game too, so that
 * nothing else on the page does anything with it, and leaves every other
 * key to the browser.
 *
 * Once the journal shows what was said in an unread quest, the player has
 * read it: the journal lists it as read at once, before the server tells
 * so, and tells its caller, once.
 */
export class QuestJournal {
  #isOpen = false;
  #cursor = 0;
  #isReading = false;
  #quests: readonly ListedQuest[] = [];
  /** Tells the caller the player has read a quest. */
  readonly #noteRead: (id: QuestId) => void;
  /** The quests read here that the server has yet to tell are read. */
  readonly #readHere = new Set<QuestId>();

  /**
   * Starts the journal, closed and listing no quest.
   *
   * @param {(id: QuestId) => void} noteRead - Called with a quest once the
   *   player has read it, as the journal shows what was said in it for the
   *   first time while it is unread.
   */
  constructor(noteRead: (id: QuestId) => void) {
    this.#noteRead = noteRead;
  }

  /**
   * Whether the journal is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /**
   * The quests the journal lists, in the order it lists them.
   *
   * @returns {readonly ListedQuest[]} The quests.
   */
  get quests(): readonly ListedQuest[] {
    return this.#quests;
  }

  /**
   * Whether any quest the journal lists is unread.
   *
   * @returns {boolean} Whether one is.
   */
  get hasUnread(): boolean {
    return this.#quests.some((quest: ListedQuest) => quest.isUnread);
  }

  /**
   * The place of the quest the cursor of the list is on.
   *
   * @returns {number} The place among the {@link quests}, from 0.
   */
  get cursor(): number {
    return this.#cursor;
  }

  /**
   * The quest the open journal shows what was said in.
   *
   * @returns {QuestId | null} The quest, or `null` while the journal shows
   *   the list or is closed.
   */
  get shownQuest(): QuestId | null {
    if (!this.#isOpen || !this.#isReading) {
      return null;
    }
    return this.#quests[this.#cursor]?.id ?? null;
  }

  /**
   * Takes in the quests the journal lists now.  The cursor stays on the
   * quest it was on, wherever that is listed now, and the journal goes on
   * showing that quest if it was; for a quest no longer listed, the cursor
   * stays at its place, or moves back to the last quest if it was past it,
   * and the journal shows the list.  A quest the player has read here is
   * listed as read, even while the server still tells it is unread.
   *
   * @param {readonly ListedQuest[]} quests - The quests, in the order the
   *   journal lists them, each unread as the server tells.
   */
  noticeQuests(quests: readonly ListedQuest[]): void {
    const id: QuestId | undefined = this.#quests[this.#cursor]?.id;
    const index: number = quests.findIndex(
      (quest: ListedQuest) => quest.id === id,
    );
    for (const read of this.#readHere) {
      if (
        !quests.some(
          (quest: ListedQuest) => quest.id === read && quest.isUnread,
        )
      ) {
        this.#readHere.delete(read);
      }
    }
    this.#quests = quests.map(
      (quest: ListedQuest): ListedQuest =>
        quest.isUnread && this.#readHere.has(quest.id)
          ? { ...quest, isUnread: false }
          : quest,
    );
    if (index >= 0) {
      this.#cursor = index;
      return;
    }
    this.#cursor = Math.max(Math.min(this.#cursor, quests.length - 1), 0);
    this.#isReading = false;
  }

  /**
   * Takes a key pressed, if it is for the journal.
   *
   * @param {string} code - The code of the key, as in a keyboard event.
   * @param {boolean} isRepeat - Whether the key is held down and repeats.
   * @returns {JournalResponse} Whether the journal took the key, and how
   *   far it scrolls what was said.
   */
  pressKey(code: string, isRepeat: boolean): JournalResponse {
    if (code === JOURNAL_KEY) {
      if (!isRepeat) {
        this.toggle();
      }
      return IGNORED;
    }
    if (!this.#isOpen) {
      return PASSED;
    }
    if (code === 'Escape') {
      if (isRepeat) {
        return IGNORED;
      }
      if (this.#isReading) {
        this.goBack();
      } else {
        this.close();
      }
      return IGNORED;
    }
    const step: number | null = findStep(code);
    if (this.#isReading) {
      if (step === null) {
        return { isHandled: isGameKey(code), scroll: 0 };
      }
      return { isHandled: true, scroll: step };
    }
    if (ENTER_KEYS.has(code)) {
      this.clickQuest(this.#cursor);
      return IGNORED;
    }
    if (step === null) {
      return { isHandled: isGameKey(code), scroll: 0 };
    }
    this.#cursor = Math.max(
      Math.min(this.#cursor + step, this.#quests.length - 1),
      0,
    );
    return IGNORED;
  }

  /**
   * Opens the journal on the list, its cursor on the first quest, if it is
   * closed, and closes it if open.
   */
  toggle(): void {
    this.#isOpen = !this.#isOpen;
    this.#isReading = false;
    if (this.#isOpen) {
      this.#cursor = 0;
    }
  }

  /**
   * Puts the cursor of the open journal on a quest, and shows what was
   * said in it, which has the player have read it.
   *
   * @param {number} index - The place of the quest among the
   *   {@link quests}, from 0; nothing happens for a place with no quest.
   */
  clickQuest(index: number): void {
    const quest: ListedQuest | undefined = this.#quests[index];
    if (!this.#isOpen || quest === undefined) {
      return;
    }
    this.#cursor = index;
    this.#isReading = true;
    if (quest.isUnread) {
      this.#readHere.add(quest.id);
      this.#quests = this.#quests.map(
        (listed: ListedQuest, place: number): ListedQuest =>
          place === index ? { ...listed, isUnread: false } : listed,
      );
      this.#noteRead(quest.id);
    }
  }

  /**
   * Puts the cursor of the open journal on a quest in the list, as the
   * mouse moves over it.  A closed journal, or one that shows what was said
   * in a quest, leaves its cursor where it is.
   *
   * @param {number} index - The place of the quest among the
   *   {@link quests}, from 0; nothing happens for a place with no quest.
   * @returns {boolean} Whether the cursor moved.
   */
  pointAtQuest(index: number): boolean {
    if (
      !this.#isOpen ||
      this.#isReading ||
      index === this.#cursor ||
      this.#quests[index] === undefined
    ) {
      return false;
    }
    this.#cursor = index;
    return true;
  }

  /** Has the open journal show the list again, the cursor on its quest. */
  goBack(): void {
    this.#isReading = false;
  }

  /** Closes the journal, if it is open. */
  close(): void {
    this.#isOpen = false;
    this.#isReading = false;
  }
}

/**
 * Finds the step an arrow key moves the cursor of the list, or scrolls
 * what was said.
 *
 * @param {string} code - The code of the key, as in a keyboard event.
 * @returns {number | null} -1 for the up arrow, 1 for the down arrow, or
 *   `null` for any other key.
 */
function findStep(code: string): number | null {
  if (code === 'ArrowUp') {
    return -1;
  }
  if (code === 'ArrowDown') {
    return 1;
  }
  return null;
}

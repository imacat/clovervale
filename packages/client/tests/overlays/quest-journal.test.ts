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
 * @module client/tests/overlays/quest-journal Tests for the journal the
 *   person at the page opens to look back on the quests of its player.
 */

import { describe, expect, it } from 'vitest';

import { ClovervaleQuest, TobyQuest } from '@clovervale/shared';

import { QuestJournal, listQuests } from '../../src/overlays/quest-journal.ts';
import type { ListedQuest } from '../../src/overlays/quest-journal.ts';

/** Both quests, still on, the main plot first. */
const BOTH_ON: readonly ListedQuest[] = [
  { id: 'clovervale', isDone: false },
  { id: 'toby-hurt', isDone: false },
];

/**
 * Opens a journal that lists quests.
 *
 * @param {readonly ListedQuest[]} quests - The quests, as listed.
 * @returns {QuestJournal} The open journal.
 */
function openJournal(quests: readonly ListedQuest[]): QuestJournal {
  const journal = new QuestJournal();
  journal.noticeQuests(quests);
  journal.toggle();
  return journal;
}

describe('listQuests', () => {
  it('lists the quests still on in the order opened', () => {
    expect(
      listQuests([new ClovervaleQuest(), new TobyQuest('supplied')]),
    ).toEqual(BOTH_ON);
  });

  it('lists the quests done after those still on', () => {
    expect(
      listQuests([new TobyQuest('done'), new ClovervaleQuest('token')]),
    ).toEqual([
      { id: 'clovervale', isDone: false },
      { id: 'toby-hurt', isDone: true },
    ]);
  });

  it('lists the quests done in the order opened too', () => {
    expect(
      listQuests([new ClovervaleQuest('done'), new TobyQuest('done')]),
    ).toEqual([
      { id: 'clovervale', isDone: true },
      { id: 'toby-hurt', isDone: true },
    ]);
  });
});

describe('a quest journal', () => {
  it('opens on the list with J and closes with J again', () => {
    const journal = new QuestJournal();
    expect(journal.pressKey('KeyJ', false).isHandled).toBe(true);
    expect(journal.isOpen).toBe(true);
    expect(journal.shownQuest).toBeNull();
    journal.pressKey('KeyJ', false);
    expect(journal.isOpen).toBe(false);
  });

  it('neither opens nor closes with J held down', () => {
    const journal = new QuestJournal();
    expect(journal.pressKey('KeyJ', true).isHandled).toBe(true);
    expect(journal.isOpen).toBe(false);
  });

  it('takes no other key while closed', () => {
    const journal = new QuestJournal();
    for (const code of ['Escape', 'Enter', 'ArrowDown', 'KeyW']) {
      expect(journal.pressKey(code, false).isHandled).toBeNull();
    }
  });

  it('shows the quest the cursor is on with Enter', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.pressKey('ArrowDown', false);
    journal.pressKey('Enter', false);
    expect(journal.shownQuest).toBe('toby-hurt');
  });

  it('keeps the cursor among the quests', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.pressKey('ArrowUp', false);
    expect(journal.cursor).toBe(0);
    for (let count = 0; count < 3; count++) {
      journal.pressKey('ArrowDown', false);
    }
    expect(journal.cursor).toBe(1);
  });

  it('shows a quest clicked', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(1);
    expect(journal.shownQuest).toBe('toby-hurt');
    journal.clickQuest(2);
    expect(journal.shownQuest).toBe('toby-hurt');
  });

  it('scrolls a quest shown with the up and down arrows', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(0);
    expect(journal.pressKey('ArrowDown', false)).toEqual({
      isHandled: true,
      scroll: 1,
    });
    expect(journal.pressKey('ArrowUp', false)).toEqual({
      isHandled: true,
      scroll: -1,
    });
    expect(journal.shownQuest).toBe('clovervale');
  });

  it('goes back to the list with Esc, and closes with Esc there', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(1);
    journal.pressKey('Escape', false);
    expect(journal.isOpen).toBe(true);
    expect(journal.shownQuest).toBeNull();
    expect(journal.cursor).toBe(1);
    journal.pressKey('Escape', false);
    expect(journal.isOpen).toBe(false);
  });

  it('does nothing with Esc held down', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(1);
    journal.pressKey('Escape', true);
    expect(journal.shownQuest).toBe('toby-hurt');
  });

  it('opens with the cursor on the first quest', () => {
    const journal = new QuestJournal();
    journal.noticeQuests([{ id: 'clovervale', isDone: true }]);
    journal.noticeQuests([
      { id: 'toby-hurt', isDone: false },
      { id: 'clovervale', isDone: true },
    ]);
    expect(journal.cursor).toBe(1);
    journal.pressKey('KeyJ', false);
    expect(journal.cursor).toBe(0);
    journal.pressKey('Enter', false);
    expect(journal.shownQuest).toBe('toby-hurt');
    journal.pressKey('KeyJ', false);
    journal.pressKey('KeyJ', false);
    expect(journal.cursor).toBe(0);
  });

  it('opens on the list again after closing on a quest', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(1);
    journal.pressKey('KeyJ', false);
    journal.pressKey('KeyJ', false);
    expect(journal.isOpen).toBe(true);
    expect(journal.shownQuest).toBeNull();
  });

  it('takes the keys of play while open, and leaves the others', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    for (const code of ['KeyW', 'Space', 'KeyI', 'KeyM']) {
      expect(journal.pressKey(code, false).isHandled).toBe(true);
    }
    for (const code of ['F5', 'Tab', 'KeyQ']) {
      expect(journal.pressKey(code, false).isHandled).toBe(false);
    }
    expect(journal.isOpen).toBe(true);
  });

  it('goes on showing a quest that moves down the list as it is done', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(0);
    journal.noticeQuests([
      { id: 'toby-hurt', isDone: false },
      { id: 'clovervale', isDone: true },
    ]);
    expect(journal.shownQuest).toBe('clovervale');
    expect(journal.cursor).toBe(1);
  });

  it('shows the list once the quest shown is listed no more', () => {
    const journal: QuestJournal = openJournal(BOTH_ON);
    journal.clickQuest(1);
    journal.noticeQuests([]);
    expect(journal.isOpen).toBe(true);
    expect(journal.shownQuest).toBeNull();
  });
});

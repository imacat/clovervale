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
 * @module server/tests/told-journals Tests for how much of the journal of
 *   its player each peer has been told.
 */

import { describe, expect, it } from 'vitest';

import { ClovervaleQuest, TobyQuest } from '@clovervale/shared';
import type { JournalEntry, Quest } from '@clovervale/shared';

import { ToldJournals } from '../src/told-journals.ts';

/** Toby telling of his fall. */
const FALL: JournalEntry = {
  type: 'line',
  quest: 'toby-hurt',
  villager: 'toby',
  line: 'dialogue.toby.hurt',
};

/** The promise to ask the village chief for help. */
const PROMISE: JournalEntry = {
  type: 'reply',
  quest: 'toby-hurt',
  villager: 'toby',
  reply: 'dialogue.toby.promise',
};

/** Edwin pleading for help. */
const PLEA: JournalEntry = {
  type: 'line',
  quest: 'clovervale',
  villager: 'edwin',
  line: 'dialogue.edwin.plea',
};

describe('the journals told to the peers', () => {
  it('tells a peer the whole journal first, even with nothing in it', () => {
    const told = new ToldJournals();
    expect(told.tell(1, [], [])).toEqual({
      type: 'journal',
      entries: [],
      isWhole: true,
    });
  });

  it('tells a peer only what is added after that, once', () => {
    const told = new ToldJournals();
    const quests: Quest[] = [new TobyQuest()];
    told.tell(1, quests, [FALL]);
    expect(told.tell(1, quests, [FALL])).toBeNull();
    expect(told.tell(1, quests, [FALL, PROMISE])).toEqual({
      type: 'journal',
      entries: [PROMISE],
      isWhole: false,
    });
    expect(told.tell(1, quests, [FALL, PROMISE])).toBeNull();
  });

  it('tells a peer nothing of a quest its player has not opened', () => {
    const told = new ToldJournals();
    expect(told.tell(1, [new ClovervaleQuest()], [FALL, PLEA])).toEqual({
      type: 'journal',
      entries: [PLEA],
      isWhole: true,
    });
    expect(told.tell(1, [new ClovervaleQuest()], [FALL, PLEA])).toBeNull();
  });

  it('tells a peer what came before of a quest as its player opens it', () => {
    const told = new ToldJournals();
    told.tell(1, [], [FALL]);
    expect(told.tell(1, [new TobyQuest()], [FALL, PROMISE])).toEqual({
      type: 'journal',
      entries: [FALL, PROMISE],
      isWhole: true,
    });
  });

  it('tells a peer the whole journal, in order, as a quest opens late', () => {
    const told = new ToldJournals();
    const main: Quest = new ClovervaleQuest();
    told.tell(1, [], [FALL]);
    expect(told.tell(1, [main], [FALL, PLEA])).toEqual({
      type: 'journal',
      entries: [PLEA],
      isWhole: true,
    });
    expect(
      told.tell(1, [main, new TobyQuest()], [FALL, PLEA, PROMISE]),
    ).toEqual({
      type: 'journal',
      entries: [FALL, PLEA, PROMISE],
      isWhole: true,
    });
  });

  it('tells each peer of its own player alone', () => {
    const told = new ToldJournals();
    told.tell(1, [new TobyQuest()], [FALL]);
    expect(told.tell(2, [], [])).toEqual({
      type: 'journal',
      entries: [],
      isWhole: true,
    });
  });

  it('tells a peer the whole journal again once it is forgotten', () => {
    const told = new ToldJournals();
    const quests: Quest[] = [new TobyQuest()];
    told.tell(1, quests, [FALL, PROMISE]);
    told.forget(1);
    expect(told.tell(1, quests, [FALL, PROMISE])).toEqual({
      type: 'journal',
      entries: [FALL, PROMISE],
      isWhole: true,
    });
  });
});

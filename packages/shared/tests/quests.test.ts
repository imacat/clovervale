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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/21
// AI assistance: Claude Code (Anthropic)

/**
 * @module shared/tests/quests Tests for the quests, how they move on, and
 *   how they are told on the wire.
 */

import { describe, expect, it } from 'vitest';

import {
  ClovervaleQuest,
  QUEST_IDS,
  QUEST_TYPES,
  TobyQuest,
  parseQuest,
  parseQuests,
} from '../src/quests.ts';
import type { Quest, QuestId, StoryCue } from '../src/quests.ts';

/** That Martha has given the player her ointment. */
const OINTMENT_GIVEN: StoryCue = { villager: 'martha', event: 'ointment-given' };

/** That Toby has had an ointment from the player. */
const OINTMENT_RECEIVED: StoryCue = {
  villager: 'toby',
  event: 'ointment-received',
};

/** That Edwin has given the player his message. */
const MESSAGE_GIVEN: StoryCue = { villager: 'edwin', event: 'message-given' };

/** That the player has beaten Martha. */
const MARTHA_BEATEN: StoryCue = { villager: 'martha', event: 'martha-beaten' };

/** That Martha has confronted the player. */
const PLAYER_CONFRONTED: StoryCue = {
  villager: 'martha',
  event: 'player-confronted',
};

describe('the quest of Toby, hurt', () => {
  it('waits for the ointment of Martha, then for Toby to have it', () => {
    const quest = new TobyQuest();
    expect(quest.stage).toBe('started');
    expect(quest.awaits).toEqual([OINTMENT_GIVEN, OINTMENT_RECEIVED]);
    expect(quest.advance(OINTMENT_GIVEN)).toBe(true);
    expect(quest.stage).toBe('supplied');
    expect(quest.awaits).toEqual([OINTMENT_RECEIVED]);
    expect(quest.advance(OINTMENT_GIVEN)).toBe(false);
    expect(quest.isDone).toBe(false);
    expect(quest.advance(OINTMENT_RECEIVED)).toBe(true);
    expect(quest.stage).toBe('done');
    expect(quest.isDone).toBe(true);
    expect(quest.awaits).toEqual([]);
  });

  it('is done at once as Toby has an ointment found elsewhere', () => {
    const quest = new TobyQuest();
    expect(quest.advance(OINTMENT_RECEIVED)).toBe(true);
    expect(quest.stage).toBe('done');
    expect(quest.advance(OINTMENT_GIVEN)).toBe(false);
    expect(quest.stage).toBe('done');
  });

  it('asks nothing of anybody', () => {
    expect(new TobyQuest().request).toBeNull();
  });
});

describe('the main plot', () => {
  it('waits for the message of Edwin and for Martha to be beaten', () => {
    const quest = new ClovervaleQuest();
    expect(quest.stage).toBe('entered');
    expect(quest.awaits).toEqual([
      MESSAGE_GIVEN,
      PLAYER_CONFRONTED,
      MARTHA_BEATEN,
    ]);
    expect(quest.advance(OINTMENT_GIVEN)).toBe(false);
    expect(quest.advance(MESSAGE_GIVEN)).toBe(true);
    expect(quest.stage).toBe('message');
    expect(quest.awaits).toEqual([PLAYER_CONFRONTED, MARTHA_BEATEN]);
    expect(quest.advance(MESSAGE_GIVEN)).toBe(false);
    expect(quest.isDone).toBe(false);
    expect(quest.advance(MARTHA_BEATEN)).toBe(true);
    expect(quest.stage).toBe('done');
    expect(quest.isDone).toBe(true);
    expect(quest.awaits).toEqual([]);
  });

  it('takes the token before the message as well', () => {
    const quest = new ClovervaleQuest();
    expect(quest.advance(MARTHA_BEATEN)).toBe(true);
    expect(quest.stage).toBe('token');
    expect(quest.awaits).toEqual([MESSAGE_GIVEN]);
    expect(quest.isDone).toBe(false);
    expect(quest.advance(MARTHA_BEATEN)).toBe(false);
    expect(quest.advance(MESSAGE_GIVEN)).toBe(true);
    expect(quest.stage).toBe('done');
    expect(quest.isDone).toBe(true);
  });

  it('tells Martha what the player needs of her until she is beaten', () => {
    expect(new ClovervaleQuest('entered').request).toEqual({
      villager: 'martha',
      need: 'prisoner-found',
      occasion: 'arrival',
    });
    expect(new ClovervaleQuest('message').request).toEqual({
      villager: 'martha',
      need: 'message-held',
      occasion: 'arrival',
    });
    expect(new ClovervaleQuest('token').request).toBeNull();
    expect(new ClovervaleQuest('done').request).toBeNull();
  });

  it('asks Martha to fight the player she has confronted until beaten', () => {
    const quest = new ClovervaleQuest();
    expect(quest.toJSON().isConfronted).toBe(false);
    expect(quest.advance(PLAYER_CONFRONTED)).toBe(true);
    expect(quest.toJSON().isConfronted).toBe(true);
    expect(quest.stage).toBe('entered');
    expect(quest.awaits).toEqual([MESSAGE_GIVEN, MARTHA_BEATEN]);
    expect(quest.advance(PLAYER_CONFRONTED)).toBe(false);
    const fight = { villager: 'martha', need: 'confronted', occasion: 'entry' };
    expect(quest.request).toEqual(fight);
    expect(quest.advance(MESSAGE_GIVEN)).toBe(true);
    expect(quest.request).toEqual(fight);
    expect(quest.advance(MARTHA_BEATEN)).toBe(true);
    expect(quest.stage).toBe('done');
    expect(quest.toJSON().isConfronted).toBe(true);
    expect(quest.request).toBeNull();
  });
});

describe('a quest read', () => {
  it('opens unread', () => {
    expect(new TobyQuest().isRead).toBe(false);
    expect(new ClovervaleQuest().isRead).toBe(false);
  });

  it('stays read as it moves on to the end', () => {
    const quest = new TobyQuest();
    quest.markRead();
    expect(quest.isRead).toBe(true);
    expect(quest.advance(OINTMENT_GIVEN)).toBe(true);
    expect(quest.advance(OINTMENT_RECEIVED)).toBe(true);
    expect(quest.isDone).toBe(true);
    expect(quest.isRead).toBe(true);
  });
});

/**
 * Has a quest read.
 *
 * @param {Quest} quest - The quest.
 * @returns {Quest} The same quest, read.
 */
function markRead(quest: Quest): Quest {
  quest.markRead();
  return quest;
}

describe('a quest on the wire', () => {
  it.each([
    new TobyQuest('supplied'),
    markRead(new TobyQuest('done')),
    new ClovervaleQuest('message'),
    new ClovervaleQuest('message', true),
    markRead(new ClovervaleQuest('token', true)),
    new ClovervaleQuest('done', true),
  ])('is rebuilt as it was told', (quest: Quest) => {
    const rebuilt: Quest = parseQuest(JSON.parse(JSON.stringify(quest)));
    expect(rebuilt).toBeInstanceOf(quest.constructor);
    expect(rebuilt.toJSON()).toEqual(quest.toJSON());
    expect(rebuilt.isRead).toBe(quest.isRead);
  });

  it.each([
    ['nothing', null],
    ['a list', []],
    [
      'a quest there is not',
      { id: 'lost-dog', stage: 'started', isRead: false },
    ],
    [
      'a stage there is not',
      { id: 'toby-hurt', stage: 'given up', isRead: false },
    ],
    [
      'a stage of another quest',
      {
        id: 'clovervale',
        stage: 'supplied',
        isConfronted: false,
        isRead: false,
      },
    ],
    ['no stage', { id: 'clovervale', isConfronted: false, isRead: false }],
    ['no confrontation', { id: 'clovervale', stage: 'entered', isRead: false }],
    [
      'a confrontation that is no flag',
      {
        id: 'clovervale',
        stage: 'entered',
        isConfronted: 'yes',
        isRead: false,
      },
    ],
    ['no reading', { id: 'toby-hurt', stage: 'started' }],
    [
      'a reading that is no flag',
      { id: 'toby-hurt', stage: 'started', isRead: 'yes' },
    ],
  ])('rejects %s', (_, value: unknown) => {
    expect(() => parseQuest(value)).toThrow();
  });

  it('rejects quests told twice', () => {
    const told: unknown = JSON.parse(
      JSON.stringify([new TobyQuest(), new TobyQuest('done')]),
    );
    expect(() => parseQuests(told)).toThrow();
  });

  it('has each quest there is rebuild itself, and no other quest', () => {
    const told: Readonly<Record<QuestId, unknown>> = {
      'toby-hurt': { id: 'toby-hurt', stage: 'done', isRead: true },
      clovervale: {
        id: 'clovervale',
        stage: 'done',
        isConfronted: true,
        isRead: false,
      },
    };
    for (const id of QUEST_IDS) {
      for (const other of QUEST_IDS) {
        const rebuild = (): Quest => QUEST_TYPES[id].fromJSON(told[other]);
        if (other === id) {
          expect(rebuild()).toBeInstanceOf(QUEST_TYPES[id]);
          expect(rebuild().toJSON()).toEqual(told[id]);
        } else {
          expect(rebuild).toThrow();
        }
      }
    }
  });
});

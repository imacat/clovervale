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
 * @module shared/tests/protocol Tests for the wire protocol.
 */

import { describe, expect, it } from 'vitest';

import {
  APPEARANCE_COUNT,
  ClovervaleQuest,
  INVENTORY_SIZE,
  NO_WORLD_ITEMS,
  PLAYER_HEALTH,
  PROTOCOL_VERSION,
  QUEST_IDS,
  TobyQuest,
  createEndingSeenMessage,
  createEventsMessage,
  createInteractMessage,
  createJournalMessage,
  createLookMessage,
  createMapMessage,
  createMoveMessage,
  createPhraseMessage,
  createPhrasedMessage,
  createQuestReadMessage,
  createQuitMessage,
  createResumeProtocol,
  createSaidMessage,
  createSayMessage,
  createSnapshotMessage,
  createSpeechMessage,
  createWelcomeMessage,
  decodeClientMessage,
  decodeServerMessage,
  encodeClientMessage,
  encodeServerMessage,
  findOwnHealth,
  isCurrentWelcome,
  readResumeProtocol,
} from '../src/index.ts';
import type {
  DayCycle,
  DialogueView,
  GroundItem,
  HealEvent,
  HitEvent,
  InputProgress,
  JournalEntry,
  MonsterAttitude,
  MonsterState,
  PlayerState,
  Quest,
  ServerMessage,
  SlashJudgment,
  SnapshotMessage,
} from '../src/index.ts';

/** A player to put in snapshots. */
const PLAYER: PlayerState = {
  id: 7,
  appearance: 3,
  x: 1.25,
  z: -3.5,
  yaw: -90,
  action: 'Walk',
  actionCount: 4,
  health: 85,
};

/** A token to resume a player with, as the server makes one. */
const RESUME_TOKEN = 'q2Xv-7fZ0_bN4kLm9PwR3sYt8uVc1dHe6gJiAoBnKxE';

/** A monster to put in snapshots. */
const MONSTER: MonsterState = {
  id: 1,
  kind: 'village-dog',
  x: 10.5,
  z: 8.25,
  yaw: 135,
  action: 'Attack',
  actionCount: 9,
  health: 40,
  mode: 'chase',
};

/** A hit to put in events messages. */
const HIT: HitEvent = {
  type: 'hit',
  id: 3,
  step: 41,
  attacker: { kind: 'player', id: 7 },
  target: { kind: 'monster', id: 1 },
  damage: 20,
};

/** A healing event to put in events messages. */
const HEAL: HealEvent = {
  type: 'heal',
  id: 5,
  step: 42,
  target: { kind: 'player', id: 7 },
  amount: 30,
};

/** How far the player of a peer has gotten, to put in snapshots. */
const OWN: InputProgress = {
  sequence: 12,
  steps: 3,
  motion: {
    x: 1.25,
    z: -3.5,
    yaw: -90,
    action: 'Walk',
    actionCount: 4,
    direction: { x: -1, z: 0 },
    isInteracting: false,
    actionSteps: 0,
  },
};

/** How the day goes on a server, to put in welcome messages. */
const DAY: DayCycle = { origin: 0.3, length: 1_200_000 };

/**
 * What a snapshot tells when there is nothing to pick or carry, and no
 * monster to stand toward the player of the peer.
 */
const NOTHING_TO_PICK = {
  clovers: [],
  items: [],
  looted: [],
  villagerFind: null,
  inventory: [],
  silver: 0,
  dialogue: null,
  acquaintances: [],
  quests: [],
  isEndingReached: false,
  isEndingSeen: false,
  attitudes: [],
} as const;

/** A dialogue, to put in snapshots. */
const DIALOGUE: DialogueView = {
  villager: 'edwin',
  line: 'dialogue.edwin.plea',
  replies: ['dialogue.edwin.askWho'],
  turn: 1,
};

/** An item on the ground, to put in snapshots. */
const ITEM: GroundItem = { id: 4, kind: 'clover', x: 2.5, z: -9.25 };

/** How a slash was judged, to put in snapshots. */
const SLASH: SlashJudgment = { step: 40, rewind: 312.5, isHit: true };

/**
 * Creates a snapshot message that tells of the players, the monsters and
 * the inputs alone: with no slash judged, nothing to pick, nothing carried,
 * no silver coins, no dialogue, no acquaintances, no quests, and every
 * monster friendly.
 *
 * @param {number} step - The number of simulation steps the world has
 *   taken.
 * @param {readonly PlayerState[]} players - The players.
 * @param {readonly MonsterState[]} monsters - The monsters.
 * @param {InputProgress} own - How far the player of the peer has gotten
 *   with the inputs of the peer.
 * @returns {SnapshotMessage} The snapshot message.
 */
function createPlainSnapshot(
  step: number,
  players: readonly PlayerState[],
  monsters: readonly MonsterState[],
  own: InputProgress,
): SnapshotMessage {
  return createSnapshotMessage({
    step,
    players,
    monsters,
    world: NO_WORLD_ITEMS,
    view: {
      own,
      slash: null,
      inventory: [],
      silver: 0,
      dialogue: null,
      acquaintances: [],
      quests: [],
      isEndingReached: false,
      isEndingSeen: false,
      attitudes: monsters.map((): MonsterAttitude => 'friendly'),
    },
  });
}

describe('the server message codec', () => {
  it('decodes the welcome message it encodes', () => {
    const message = createWelcomeMessage(7, DAY, RESUME_TOKEN);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'welcome',
      protocolVersion: PROTOCOL_VERSION,
      playerId: 7,
      day: DAY,
      resumeToken: RESUME_TOKEN,
    });
  });

  it('decodes a welcome message with a held clock', () => {
    const day: DayCycle = { origin: 0.5, length: null };
    const message = createWelcomeMessage(7, day, RESUME_TOKEN);
    expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject({
      day,
    });
  });

  it('decodes a welcome of another protocol version without a day', () => {
    const data = JSON.stringify({
      type: 'welcome',
      protocolVersion: PROTOCOL_VERSION - 1,
      playerId: 7,
    });
    expect(decodeServerMessage(data)).toEqual({
      type: 'welcome',
      protocolVersion: PROTOCOL_VERSION - 1,
      playerId: 7,
      day: null,
      resumeToken: null,
    });
  });

  it('decodes the snapshot message it encodes', () => {
    const idler: PlayerState = { ...PLAYER, id: 8, action: 'Slash' };
    const message = createPlainSnapshot(42, [PLAYER, idler], [MONSTER], OWN);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 42,
      players: [PLAYER, idler],
      monsters: [MONSTER],
      attitudes: ['friendly'],
      own: OWN,
      slash: null,
    });
  });

  it('decodes a snapshot message with several monsters of each kind', () => {
    const monsters: MonsterState[] = [
      { ...MONSTER, kind: 'cave-dog' },
      { ...MONSTER, id: 2, kind: 'cave-dog', mode: 'dead', health: 0 },
      { ...MONSTER, id: 3 },
    ];
    const message = createPlainSnapshot(42, [PLAYER], monsters, OWN);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 42,
      players: [PLAYER],
      monsters,
      attitudes: ['friendly', 'friendly', 'friendly'],
      own: OWN,
      slash: null,
    });
  });

  it('decodes a snapshot message of Martha, sitting beaten', () => {
    const monsters: MonsterState[] = [
      MONSTER,
      {
        ...MONSTER,
        id: 2,
        kind: 'martha',
        action: 'Sit',
        mode: 'sit',
        isArmed: true,
      },
    ];
    const message = createPlainSnapshot(42, [PLAYER], monsters, OWN);
    expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject({
      monsters,
    });
  });

  it.each(['approach', 'talk'] as const)(
    'decodes a snapshot message of Martha up to %s',
    (mode: MonsterState['mode']) => {
      const monsters: MonsterState[] = [
        { ...MONSTER, kind: 'martha', action: 'Walk', mode, isArmed: false },
      ];
      const message = createPlainSnapshot(42, [PLAYER], monsters, OWN);
      expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject(
        { monsters },
      );
    },
  );

  it('rejects a snapshot message of Martha armed with no yes or no', () => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      monsters: [{ ...MONSTER, kind: 'martha', isArmed: 'yes' }],
      attitudes: ['friendly'],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects a snapshot message with two monsters of one identifier', () => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      monsters: [MONSTER, { ...MONSTER, kind: 'cave-dog' }],
      attitudes: ['friendly', 'friendly'],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells how each monster stands toward the player', () => {
    const monsters: MonsterState[] = [
      MONSTER,
      { ...MONSTER, id: 2, kind: 'cave-dog', mode: 'dead', health: 0 },
      { ...MONSTER, id: 3, kind: 'martha', mode: 'idle', isArmed: false },
    ];
    const attitudes: MonsterAttitude[] = ['hostile', 'defeated', 'friendly'];
    const message: SnapshotMessage = {
      ...createPlainSnapshot(42, [PLAYER], monsters, OWN),
      attitudes,
    };
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual(
      message,
    );
  });

  it.each([
    ['are missing', { attitudes: undefined }],
    ['are no list', { attitudes: 'friendly' }],
    ['name no attitude there is', { attitudes: ['angry'] }],
    ['are fewer than the monsters', { attitudes: [] }],
    ['are more than the monsters', { attitudes: ['friendly', 'hostile'] }],
  ])('rejects a snapshot whose attitudes of the monsters %s', (_, flaw) => {
    const data = JSON.stringify({
      ...createPlainSnapshot(4, [PLAYER], [MONSTER], OWN),
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells how a slash was judged', () => {
    const message = createSnapshotMessage({
      step: 42,
      players: [PLAYER],
      monsters: [],
      world: NO_WORLD_ITEMS,
      view: {
        own: OWN,
        slash: SLASH,
        inventory: [],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 42,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: SLASH,
    });
  });

  it('decodes a snapshot message of a talking player', () => {
    const talker: PlayerState = { ...PLAYER, action: 'Talk' };
    const own: InputProgress = {
      ...OWN,
      motion: { ...OWN.motion, action: 'Talk', actionSteps: 5 },
    };
    const message = createPlainSnapshot(42, [talker], [], own);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 42,
      players: [talker],
      monsters: [],
      own,
      slash: null,
    });
  });

  it('decodes a snapshot message of a dead player', () => {
    const dead: PlayerState = { ...PLAYER, action: 'Die', health: 0 };
    const own: InputProgress = {
      ...OWN,
      motion: { ...OWN.motion, action: 'Die' },
    };
    const message = createPlainSnapshot(42, [dead], [], own);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 42,
      players: [dead],
      monsters: [],
      own,
      slash: null,
    });
  });

  it('decodes a snapshot message without players or monsters', () => {
    const message = createPlainSnapshot(0, [], [], OWN);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 0,
      players: [],
      monsters: [],
      own: OWN,
      slash: null,
    });
  });

  it('decodes the events message it encodes', () => {
    const back: HitEvent = {
      ...HIT,
      id: 4,
      attacker: HIT.target,
      target: HIT.attacker,
      damage: 15,
    };
    const message = createEventsMessage([HIT, back, HEAL]);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'events',
      events: [HIT, back, HEAL],
    });
  });

  it('decodes the map message it encodes', () => {
    for (const map of ['village', 'cave'] as const) {
      const message = createMapMessage(map);
      expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
        type: 'map',
        map,
      });
    }
  });

  it('rejects a map message that names no map there is', () => {
    for (const map of ['forest', null, 3]) {
      const data = JSON.stringify({ type: 'map', map });
      expect(() => decodeServerMessage(data)).toThrow();
    }
  });

  it('rejects an events message without a list of events', () => {
    const data = JSON.stringify({ type: 'events', events: HIT });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['a known type', { type: 'miss' }],
    ['a number', { id: -1 }],
    ['a step', { step: 1.5 }],
    ['an attacker', { attacker: null }],
    ['a known kind of target', { target: { kind: 'tree', id: 1 } }],
    ['an amount of damage', { damage: '20' }],
  ])('rejects an events message with a hit without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'events',
      events: [HIT, { ...HIT, ...flaw }],
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['a number', { id: -1 }],
    ['a step', { step: 1.5 }],
    ['a known kind of target', { target: { kind: 'tree', id: 1 } }],
    ['an amount of health', { amount: -30 }],
  ])('rejects an events message with a healing event without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'events',
      events: [HEAL, { ...HEAL, ...flaw }],
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects data that is not JSON', () => {
    expect(() => decodeServerMessage('welcome')).toThrow();
  });

  it('rejects data that is not an object', () => {
    expect(() => decodeServerMessage('null')).toThrow();
    expect(() => decodeServerMessage('[]')).toThrow();
  });

  it('rejects a message of an unknown type', () => {
    const data = JSON.stringify({ type: 'farewell', protocolVersion: 1 });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects a welcome message without a valid protocol version', () => {
    const data = JSON.stringify({
      type: 'welcome',
      protocolVersion: '1',
      playerId: 7,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['without a day', {}],
    ['with a null day', { day: null }],
    ['with a day starting a full day later', { day: { ...DAY, origin: 1 } }],
    ['with a day starting before midnight', { day: { ...DAY, origin: -0.1 } }],
    ['with a day without a length', { day: { origin: 0.5 } }],
    ['with a day lasting no time', { day: { ...DAY, length: 0 } }],
    ['with a day of a non-numeric length', { day: { ...DAY, length: 'long' } }],
    ['without a resume token', { day: DAY, resumeToken: undefined }],
    ['with a null resume token', { day: DAY, resumeToken: null }],
    ['with a short resume token', { day: DAY, resumeToken: 'abc' }],
    [
      'with a resume token of other characters',
      { day: DAY, resumeToken: `${RESUME_TOKEN.slice(1)}=` },
    ],
  ])('rejects a welcome message %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'welcome',
      protocolVersion: PROTOCOL_VERSION,
      playerId: 7,
      resumeToken: RESUME_TOKEN,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects a welcome message without a valid player', () => {
    const data = JSON.stringify({ type: 'welcome', protocolVersion: 2 });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects a snapshot message without a list of players', () => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: {},
      monsters: [],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { step: 4.5 }],
    ['is not a number', { step: '4' }],
  ])('rejects a snapshot message whose step %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      players: [],
      monsters: [],
      own: OWN,
      slash: null,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['an identifier', { id: '7' }],
    ['an appearance', { appearance: 1.5 }],
    ['a position', { x: null }],
    ['a yaw', { yaw: 'north' }],
    ['a known action', { action: 'Fly' }],
    ['an action count', { actionCount: undefined }],
    ['a valid health', { health: -5 }],
  ])('rejects a snapshot of a player without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER, { ...PLAYER, ...flaw }],
      monsters: [],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('rejects a snapshot message without a list of monsters', () => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['an identifier', { id: 1.5 }],
    ['a known kind', { kind: 'wolf' }],
    ['a position', { z: null }],
    ['a known action', { action: 'Slash' }],
    ['an action count', { actionCount: '9' }],
    ['a valid health', { health: undefined }],
    ['a known mode', { mode: 'sleep' }],
  ])('rejects a snapshot of a monster without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      monsters: [{ ...MONSTER, ...flaw }],
      attitudes: ['friendly'],
      own: OWN,
      slash: null,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['its progress', { own: undefined }],
    ['an input number', { own: { ...OWN, sequence: -1 } }],
    ['a number of steps', { own: { ...OWN, steps: 1.5 } }],
    ['a motion', { own: { ...OWN, motion: null } }],
    ['a position', { own: { ...OWN, motion: { ...OWN.motion, z: '0' } } }],
    [
      'a known action',
      { own: { ...OWN, motion: { ...OWN.motion, action: 'Fly' } } },
    ],
    [
      'a direction',
      { own: { ...OWN, motion: { ...OWN.motion, direction: { x: 1 } } } },
    ],
    [
      'a number of action steps',
      { own: { ...OWN, motion: { ...OWN.motion, actionSteps: null } } },
    ],
  ])('rejects a snapshot that tells the peer without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      monsters: [],
      slash: null,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is missing', { slash: undefined }],
    ['has no whole step', { slash: { ...SLASH, step: 1.5 } }],
    ['looks back by a negative time', { slash: { ...SLASH, rewind: -1 } }],
    ['looks back by no number', { slash: { ...SLASH, rewind: '1' } }],
    ['tells no hit or miss', { slash: { ...SLASH, isHit: 1 } }],
  ])('rejects a snapshot whose judgment of a slash %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      ...NOTHING_TO_PICK,
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells what there is to pick', () => {
    const second: GroundItem = { ...ITEM, id: 9, x: -1 };
    const message = createSnapshotMessage({
      step: 42,
      players: [PLAYER],
      monsters: [],
      world: { clovers: [0, 3, 10], items: [ITEM, second] },
      view: {
        own: OWN,
        slash: null,
        inventory: ['clover', 'clover'],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'snapshot',
      step: 42,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      clovers: [0, 3, 10],
      items: [ITEM, second],
      looted: [],
      villagerFind: null,
      inventory: ['clover', 'clover'],
      silver: 0,
      dialogue: null,
      acquaintances: [],
      quests: [],
      isEndingReached: false,
      isEndingSeen: false,
      attitudes: [],
    });
  });

  it('decodes a snapshot message that tells how many silver coins the player has', () => {
    const message = createSnapshotMessage({
      step: 42,
      players: [PLAYER],
      monsters: [],
      world: { clovers: [], items: [] },
      view: {
        own: OWN,
        slash: null,
        inventory: ['clover'],
        silver: 12,
        dialogue: null,
        acquaintances: [],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject({
      type: 'snapshot',
      inventory: ['clover'],
      silver: 12,
    });
  });

  it.each([
    ['is missing', { silver: undefined }],
    ['is below none', { silver: -1 }],
    ['is no whole number', { silver: 1.5 }],
    ['is not a number', { silver: '12' }],
  ])('rejects a snapshot whose number of silver coins %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells which containers are looted', () => {
    const message = createSnapshotMessage({
      step: 42,
      players: [PLAYER],
      monsters: [],
      world: { clovers: [], items: [], looted: [0, 4] },
      view: {
        own: OWN,
        slash: null,
        inventory: ['sword', 'leather-armor', 'clover'],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject({
      type: 'snapshot',
      looted: [0, 4],
      inventory: ['sword', 'leather-armor', 'clover'],
    });
  });

  it('decodes a snapshot message that tells when a villager last took a clover', () => {
    const message = createSnapshotMessage({
      step: 342,
      players: [PLAYER],
      monsters: [],
      world: { clovers: [0, 3], items: [], villagerFind: 197 },
      view: {
        own: OWN,
        slash: null,
        inventory: [],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    expect(message.villagerFind).toBe(197);
    expect(decodeServerMessage(encodeServerMessage(message))).toMatchObject({
      type: 'snapshot',
      clovers: [0, 3],
      villagerFind: 197,
    });
  });

  it.each([
    ['is missing', { villagerFind: undefined }],
    ['is no whole number', { villagerFind: 19.5 }],
    ['is not a number', { villagerFind: '197' }],
  ])('rejects a snapshot whose step of the clover a villager took %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is missing', { looted: undefined }],
    ['is not a list', { looted: 2 }],
    ['names a container the cave lacks', { looted: [0, 6] }],
    ['names a container twice', { looted: [1, 1] }],
    ['is out of order', { looted: [3, 0] }],
  ])('rejects a snapshot whose list of looted containers %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is missing', { clovers: undefined }],
    ['is not a list', { clovers: 3 }],
    ['names a patch the village lacks', { clovers: [0, 11] }],
    ['names a patch by no whole number', { clovers: [1.5] }],
    ['names a patch twice', { clovers: [2, 2] }],
    ['is out of order', { clovers: [3, 1] }],
  ])('rejects a snapshot whose list of clovers %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['a list of items', { items: undefined }],
    ['an identifier of an item', { items: [{ ...ITEM, id: -1 }] }],
    ['a known kind of item', { items: [{ ...ITEM, kind: 'stone' }] }],
    ['a position of an item', { items: [{ ...ITEM, x: '1' }] }],
  ])('rejects a snapshot of the ground without %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells of a dialogue', () => {
    const message = createSnapshotMessage({
      step: 4,
      players: [PLAYER],
      monsters: [],
      world: NO_WORLD_ITEMS,
      view: {
        own: OWN,
        slash: null,
        inventory: ['clovervale-message'],
        silver: 0,
        dialogue: DIALOGUE,
        acquaintances: ['edwin'],
        quests: [],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    const decoded = decodeServerMessage(encodeServerMessage(message));
    expect(decoded).toEqual(message);
    expect(decoded).toMatchObject({
      dialogue: DIALOGUE,
      acquaintances: ['edwin'],
    });
  });

  it.each([
    ['is missing', { dialogue: undefined }],
    ['names no villager there is', { dialogue: { ...DIALOGUE, villager: 'x' } }],
    ['has a line that is not a name', { dialogue: { ...DIALOGUE, line: 'a b' } }],
    [
      'offers too many replies',
      { dialogue: { ...DIALOGUE, replies: ['a', 'b', 'c', 'd'] } },
    ],
    ['has no number of its line', { dialogue: { ...DIALOGUE, turn: 0 } }],
  ])('rejects a snapshot whose dialogue %s', (_, flaw) => {
    const data = JSON.stringify({
      ...createPlainSnapshot(4, [PLAYER], [], OWN),
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes a snapshot message that tells how far the quests have gotten', () => {
    const message = createSnapshotMessage({
      step: 4,
      players: [PLAYER],
      monsters: [],
      world: NO_WORLD_ITEMS,
      view: {
        own: OWN,
        slash: null,
        inventory: ['martha-ointment'],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [new TobyQuest('supplied'), new ClovervaleQuest()],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    const decoded = decodeServerMessage(encodeServerMessage(message));
    expect(decoded).toEqual(message);
    if (decoded.type !== 'snapshot') {
      throw new Error('The message is no snapshot.');
    }
    const [toby, plot] = decoded.quests;
    expect(toby).toBeInstanceOf(TobyQuest);
    expect(plot).toBeInstanceOf(ClovervaleQuest);
    expect(decoded.quests.map((quest: Quest) => quest.toJSON())).toEqual([
      { id: 'toby-hurt', stage: 'supplied', isRead: false },
      {
        id: 'clovervale',
        stage: 'entered',
        isConfronted: false,
        isRead: false,
      },
    ]);
  });

  it('decodes a snapshot message that tells which quests have been read', () => {
    const toby = new TobyQuest('supplied');
    toby.markRead();
    const message = createSnapshotMessage({
      step: 4,
      players: [PLAYER],
      monsters: [],
      world: NO_WORLD_ITEMS,
      view: {
        own: OWN,
        slash: null,
        inventory: [],
        silver: 0,
        dialogue: null,
        acquaintances: [],
        quests: [toby, new ClovervaleQuest()],
        isEndingReached: false,
        isEndingSeen: false,
        attitudes: [],
      },
    });
    const decoded = decodeServerMessage(encodeServerMessage(message));
    if (decoded.type !== 'snapshot') {
      throw new Error('The message is no snapshot.');
    }
    expect(decoded.quests.map((quest: Quest) => quest.isRead)).toEqual([
      true,
      false,
    ]);
  });

  it.each([
    ['are missing', { quests: undefined }],
    ['are no list', { quests: { 'toby-hurt': 'started' } }],
    ['name no quest there is', { quests: [{ id: 'lost-dog', stage: 'done' }] }],
    [
      'tell no stage of the quest',
      { quests: [{ id: 'toby-hurt', stage: 'message', isRead: false }] },
    ],
    [
      'tell not whether the player has read it',
      { quests: [{ id: 'toby-hurt', stage: 'started' }] },
    ],
    [
      'tell a quest twice',
      {
        quests: [
          {
            id: 'clovervale',
            stage: 'entered',
            isConfronted: false,
            isRead: false,
          },
          {
            id: 'clovervale',
            stage: 'done',
            isConfronted: true,
            isRead: false,
          },
        ],
      },
    ],
  ])('rejects a snapshot whose quests %s', (_, flaw) => {
    const data = JSON.stringify({
      ...createPlainSnapshot(4, [PLAYER], [], OWN),
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['reached', { isEndingReached: true, isEndingSeen: false }],
    ['seen', { isEndingReached: true, isEndingSeen: true }],
  ])('decodes a snapshot message that tells the ending is %s', (_, ending) => {
    const message: SnapshotMessage = {
      ...createPlainSnapshot(4, [PLAYER], [], OWN),
      ...ending,
    };
    const decoded = decodeServerMessage(encodeServerMessage(message));
    expect(decoded).toEqual(message);
  });

  it.each([
    ['ending reached is missing', { isEndingReached: undefined }],
    ['ending reached is no boolean', { isEndingReached: 1 }],
    ['ending seen is missing', { isEndingSeen: undefined }],
    ['ending seen is no boolean', { isEndingSeen: 'yes' }],
  ])('rejects a snapshot whose %s', (_, flaw) => {
    const data = JSON.stringify({
      ...createPlainSnapshot(4, [PLAYER], [], OWN),
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['are missing', { acquaintances: undefined }],
    ['name no villager there is', { acquaintances: ['stranger'] }],
    ['name a villager twice', { acquaintances: ['edwin', 'edwin'] }],
  ])('rejects a snapshot whose acquaintances %s', (_, flaw) => {
    const data = JSON.stringify({
      ...createPlainSnapshot(4, [PLAYER], [], OWN),
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes the speech message it encodes', () => {
    const message = createSpeechMessage('edwin', 'dialogue.edwin.reminder');
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'speech',
      villager: 'edwin',
      line: 'dialogue.edwin.reminder',
    });
  });

  it('rejects a speech message of no villager there is', () => {
    const data = JSON.stringify({
      type: 'speech',
      villager: 'stranger',
      line: 'dialogue.edwin.reminder',
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes the said message it encodes, in any language', () => {
    for (const text of ['Hello there!', '大家好 🍀', 'one\ntwo']) {
      const message = createSaidMessage(7, text);
      expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
        type: 'said',
        player: 7,
        text,
      });
    }
  });

  it.each([
    ['names no player', { player: 'seven' }],
    ['has no line', { text: undefined }],
    ['has an empty line', { text: '' }],
    ['has a tab in its line', { text: 'one\ttwo' }],
    ['has line breaks running in its line', { text: 'one\n\ntwo' }],
    ['has too long a line', { text: 'a'.repeat(101) }],
  ])('rejects a said message that %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'said',
      player: 7,
      text: 'Hello there!',
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes the phrased message it encodes', () => {
    const message = createPhrasedMessage(7, 'askInn');
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'phrased',
      player: 7,
      code: 'askInn',
    });
  });

  it.each([
    ['names no player', { player: 'seven' }],
    ['has no code', { code: undefined }],
    ['has a code of no phrase there is', { code: 'askTheTime' }],
    ['has a line typed for its code', { code: 'Hello there!' }],
  ])('rejects a phrased message that %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'phrased',
      player: 7,
      code: 'askInn',
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it('decodes the journal message it encodes, of lines and replies', () => {
    const entries: JournalEntry[] = [
      {
        type: 'line',
        quest: 'toby-hurt',
        villager: 'toby',
        line: 'dialogue.toby.hurt',
      },
      {
        type: 'reply',
        quest: 'toby-hurt',
        villager: 'toby',
        reply: 'dialogue.toby.promise',
      },
      {
        type: 'line',
        quest: 'clovervale',
        villager: 'edwin',
        line: 'dialogue.edwin.plea',
      },
    ];
    for (const isWhole of [true, false]) {
      const message = createJournalMessage(entries, isWhole);
      expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
        type: 'journal',
        entries,
        isWhole,
      });
    }
  });

  it('decodes a journal message without entries', () => {
    const message = createJournalMessage([], true);
    expect(decodeServerMessage(encodeServerMessage(message))).toEqual({
      type: 'journal',
      entries: [],
      isWhole: true,
    });
  });

  it.each([
    ['has no list of entries', { entries: undefined }],
    ['does not tell whether it is whole', { isWhole: undefined }],
    ['tells whether it is whole with no yes or no', { isWhole: 1 }],
    ['has an entry that is no object', { entries: ['dialogue.toby.hurt'] }],
  ])('rejects a journal message that %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'journal',
      entries: [],
      isWhole: false,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is of no type there is', { type: 'remark' }],
    ['is of no quest there is', { quest: 'dragon' }],
    ['is of no villager there is', { villager: 'stranger' }],
    ['is a line that names no message', { line: 'Ouch!' }],
    ['is a line without its line', { line: undefined }],
    ['is a reply that names no message', { type: 'reply', reply: 'I will.' }],
    ['is a reply without its reply', { type: 'reply' }],
  ])('rejects a journal message with an entry that %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'journal',
      entries: [
        {
          type: 'line',
          quest: 'toby-hurt',
          villager: 'toby',
          line: 'dialogue.toby.hurt',
          ...flaw,
        },
      ],
      isWhole: false,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });

  it.each([
    ['is missing', { inventory: undefined }],
    ['is not a list', { inventory: 'clover' }],
    ['holds an unknown kind', { inventory: ['clover', 'stone'] }],
    [
      'holds more than its slots',
      { inventory: new Array<string>(INVENTORY_SIZE + 1).fill('clover') },
    ],
  ])('rejects a snapshot whose inventory %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'snapshot',
      step: 4,
      players: [PLAYER],
      monsters: [],
      own: OWN,
      slash: null,
      ...NOTHING_TO_PICK,
      ...flaw,
    });
    expect(() => decodeServerMessage(data)).toThrow();
  });
});

describe('the client message codec', () => {
  it('decodes the move message it encodes', () => {
    const message = createMoveMessage(
      { sequence: 9, after: 2 },
      { x: 0.6, z: -0.8 },
    );
    expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
      type: 'move',
      sequence: 9,
      after: 2,
      direction: { x: 0.6, z: -0.8 },
    });
  });

  it('decodes the interact message it encodes', () => {
    const message = createInteractMessage({ sequence: 1, after: 0 });
    expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
      type: 'interact',
      sequence: 1,
      after: 0,
    });
  });

  it('decodes an interact message that names a time to be judged on', () => {
    const message = createInteractMessage({ sequence: 2, after: 3 }, 1234.5);
    expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
      type: 'interact',
      sequence: 2,
      after: 3,
      viewTime: 1234.5,
    });
  });

  it('decodes a pick message without anything else it carries', () => {
    const data = JSON.stringify({ type: 'pick', sequence: 4, after: 2, x: 1 });
    expect(decodeClientMessage(data)).toEqual({
      type: 'pick',
      sequence: 4,
      after: 2,
    });
  });

  it('decodes a travel message without anything else it carries', () => {
    const data = JSON.stringify({
      type: 'travel',
      sequence: 4,
      after: 2,
      map: 'cave',
    });
    expect(decodeClientMessage(data)).toEqual({
      type: 'travel',
      sequence: 4,
      after: 2,
    });
  });

  it('decodes a drop message with the slot it names', () => {
    const data = JSON.stringify({
      type: 'drop',
      sequence: 4,
      after: 2,
      slot: 3,
      x: 1,
    });
    expect(decodeClientMessage(data)).toEqual({
      type: 'drop',
      sequence: 4,
      after: 2,
      slot: 3,
    });
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { slot: 1.5 }],
    ['is below zero', { slot: -1 }],
    ['is not a number', { slot: '1' }],
  ])('rejects a drop message whose slot %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'drop',
      sequence: 4,
      after: 2,
      ...flaw,
    });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('decodes a use message with the slot it names', () => {
    const data = JSON.stringify({
      type: 'use',
      sequence: 4,
      after: 2,
      slot: 3,
      x: 1,
    });
    expect(decodeClientMessage(data)).toEqual({
      type: 'use',
      sequence: 4,
      after: 2,
      slot: 3,
    });
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { slot: 1.5 }],
    ['is below zero', { slot: -1 }],
    ['is not a number', { slot: '1' }],
  ])('rejects a use message whose slot %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'use',
      sequence: 4,
      after: 2,
      ...flaw,
    });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('decodes a reply message with the reply it names', () => {
    const data = JSON.stringify({
      type: 'reply',
      sequence: 4,
      after: 2,
      choice: 1,
      x: 1,
    });
    expect(decodeClientMessage(data)).toEqual({
      type: 'reply',
      sequence: 4,
      after: 2,
      choice: 1,
    });
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { choice: 0.5 }],
    ['is below zero', { choice: -1 }],
  ])('rejects a reply message whose reply %s', (_, flaw) => {
    const data = JSON.stringify({
      type: 'reply',
      sequence: 4,
      after: 2,
      ...flaw,
    });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('rejects a message that would leave a dialogue', () => {
    const data = JSON.stringify({ type: 'leave', sequence: 4, after: 2 });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it.each([
    ['null', null],
    ['a string', '100'],
    ['an object', {}],
    ['a truth value', true],
  ])('rejects an interact message whose time is %s', (_, viewTime) => {
    const data = JSON.stringify({
      type: 'interact',
      sequence: 1,
      after: 0,
      viewTime,
    });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('rejects data that is not JSON', () => {
    expect(() => decodeClientMessage('move')).toThrow();
  });

  it('decodes the say message it encodes, as it was typed', () => {
    for (const text of ['Hello there!', '  大家好\n🍀 ', '']) {
      const message = createSayMessage(text);
      expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
        type: 'say',
        text,
      });
    }
  });

  it('rejects a say message without a text', () => {
    expect(() => decodeClientMessage('{"type":"say"}')).toThrow();
    expect(() => decodeClientMessage('{"type":"say","text":7}')).toThrow();
  });

  it('decodes the phrase message it encodes, as it was sent', () => {
    for (const code of ['askInn', 'askTheTime', '']) {
      const message = createPhraseMessage(code);
      expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
        type: 'phrase',
        code,
      });
    }
  });

  it('rejects a phrase message without a code', () => {
    expect(() => decodeClientMessage('{"type":"phrase"}')).toThrow();
    expect(() => decodeClientMessage('{"type":"phrase","code":7}')).toThrow();
  });

  it('decodes the ending-seen message it encodes', () => {
    const message = createEndingSeenMessage();
    expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
      type: 'ending-seen',
    });
  });

  it('decodes the quest-read message it encodes, of every quest', () => {
    for (const quest of QUEST_IDS) {
      const message = createQuestReadMessage(quest);
      expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
        type: 'quest-read',
        quest,
      });
    }
  });

  it('rejects a quest-read message of no quest there is', () => {
    for (const quest of ['lost-dog', '', 7, null]) {
      const data = JSON.stringify({ type: 'quest-read', quest });
      expect(() => decodeClientMessage(data)).toThrow();
    }
    expect(() => decodeClientMessage('{"type":"quest-read"}')).toThrow();
  });

  it('decodes the quit message it encodes', () => {
    const message = createQuitMessage();
    expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
      type: 'quit',
    });
  });

  it('decodes the look message it encodes, of every appearance', () => {
    for (let appearance = 1; appearance <= APPEARANCE_COUNT; appearance++) {
      const message = createLookMessage(appearance);
      expect(decodeClientMessage(encodeClientMessage(message))).toEqual({
        type: 'look',
        appearance,
      });
    }
  });

  it('rejects a look message of no appearance there is', () => {
    for (const appearance of [0, APPEARANCE_COUNT + 1, 1.5, -1, '3', null]) {
      const data = JSON.stringify({ type: 'look', appearance });
      expect(() => decodeClientMessage(data)).toThrow();
    }
    expect(() => decodeClientMessage('{"type":"look"}')).toThrow();
  });

  it('rejects a message of an unknown type', () => {
    const data = JSON.stringify({
      type: 'jump',
      sequence: 1,
      after: 0,
      direction: { x: 0, z: 1 },
    });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('rejects a move message without a direction', () => {
    const data = '{"type":"move","sequence":1,"after":0}';
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it('rejects a move message whose direction is not numbers', () => {
    const data =
      '{"type":"move","sequence":1,"after":0,"direction":{"x":"1","z":null}}';
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { sequence: 1.5 }],
    ['is below one', { sequence: 0 }],
  ])('rejects an input whose number %s', (_, flaw) => {
    const data = JSON.stringify({ type: 'interact', after: 0, ...flaw });
    expect(() => decodeClientMessage(data)).toThrow();
  });

  it.each([
    ['is missing', {}],
    ['is not a whole number', { after: '2' }],
    ['is below zero', { after: -1 }],
  ])('rejects an input whose number of steps %s', (_, flaw) => {
    const data = JSON.stringify({ type: 'interact', sequence: 1, ...flaw });
    expect(() => decodeClientMessage(data)).toThrow();
  });
});

describe('the subprotocol a peer resumes its player with', () => {
  it('hands the server back the token it names', () => {
    expect(readResumeProtocol(createResumeProtocol(RESUME_TOKEN))).toBe(
      RESUME_TOKEN,
    );
  });

  it.each([
    ['another subprotocol', 'chat'],
    ['no token', createResumeProtocol('')],
    ['a short token', createResumeProtocol('abc')],
    ['a token of other characters', createResumeProtocol('!'.repeat(43))],
  ])('names no token in %s', (_, protocol: string) => {
    expect(readResumeProtocol(protocol)).toBeNull();
  });
});

describe('the welcome a peer goes on with', () => {
  it('goes on with a welcome of the current protocol version', () => {
    const message = createWelcomeMessage(7, DAY, RESUME_TOKEN);
    const data: string = encodeServerMessage(message);
    expect(decodeServerMessage(data)).toSatisfy(
      (decoded: ServerMessage) =>
        decoded.type === 'welcome' && isCurrentWelcome(decoded),
    );
  });

  it.each([PROTOCOL_VERSION - 1, PROTOCOL_VERSION + 1])(
    'does not go on with a welcome of protocol version %i',
    (protocolVersion: number) => {
      const data = JSON.stringify({
        type: 'welcome',
        protocolVersion,
        playerId: 7,
        day: DAY,
        resumeToken: RESUME_TOKEN,
      });
      expect(decodeServerMessage(data)).toSatisfy(
        (decoded: ServerMessage) =>
          decoded.type === 'welcome' && !isCurrentWelcome(decoded),
      );
    },
  );
});

describe('the health of the player of a peer', () => {
  it('is what the snapshot tells of the player', () => {
    const other: PlayerState = { ...PLAYER, id: 8, health: 30 };
    const message = createPlainSnapshot(40, [other, PLAYER], [], OWN);
    expect(findOwnHealth(message, PLAYER.id)).toBe(PLAYER.health);
  });

  it('is full when the snapshot does not tell of the player', () => {
    const message = createPlainSnapshot(40, [PLAYER], [], OWN);
    expect(findOwnHealth(message, 9)).toBe(PLAYER_HEALTH);
  });

  it('is full when the peer has no player yet', () => {
    const message = createPlainSnapshot(40, [PLAYER], [], OWN);
    expect(findOwnHealth(message, null)).toBe(PLAYER_HEALTH);
  });
});

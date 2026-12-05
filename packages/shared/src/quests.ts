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
 * @module shared/quests The quests a player goes on: the errand Toby sends
 *   it on and the main plot, how far it has gotten with each, whether it
 *   has read each in its journal, what each waits for to move on, and how
 *   each is told on the wire.
 */

import { assertNever } from './assert.ts';
import {
  parseBoolean,
  parseList,
  parseMember,
  parseRecord,
  rejectValue,
} from './parse.ts';
import type { VillagerId } from './villagers.ts';
import type { MapId } from './world-map.ts';

/** The identifiers of the quests there are. */
export const QUEST_IDS = ['toby-hurt', 'clovervale'] as const;

/** The identifier of a quest. */
export type QuestId = (typeof QUEST_IDS)[number];

/**
 * The stages of the quest of Toby, hurt: the player has promised him to ask
 * the village chief for help, has been given her ointment, and has put an
 * ointment on him, which it may do with or without hers.
 */
export const TOBY_STAGES = ['started', 'supplied', 'done'] as const;

/** A stage of the quest of Toby, hurt. */
export type TobyStage = (typeof TOBY_STAGES)[number];

/**
 * The stages of the main plot: the player has gone down into the cave; has
 * then gotten one of its two goals, in either order, the message of Edwin
 * or the token of Martha, the enemy spy, by beating her; and has gotten
 * both.
 */
export const CLOVERVALE_STAGES = [
  'entered',
  'message',
  'token',
  'done',
] as const;

/** A stage of the main plot. */
export type ClovervaleStage = (typeof CLOVERVALE_STAGES)[number];

/** A stage of any quest. */
export type QuestStage = TobyStage | ClovervaleStage;

/**
 * The kinds of events of the story a villager tells of a player: Toby has
 * told it of his fall, Martha has given it her ointment, Toby has had the
 * ointment from it, Edwin has given it his message, Martha has confronted
 * it, owning up to being the spy, or it has beaten Martha.
 */
export type StoryEventType =
  | 'fall-told'
  | 'ointment-given'
  | 'ointment-received'
  | 'message-given'
  | 'player-confronted'
  | 'martha-beaten';

/** An event of the story, and the villager who tells of it. */
export interface StoryCue {
  /** The villager. */
  readonly villager: VillagerId;
  /** The event. */
  readonly event: StoryEventType;
}

/**
 * What a player needs of a villager in the story: Martha is to know it has
 * found the prisoner in her cave, or it holds the message of Edwin, and
 * her token is to be won from her; or she has confronted it, and is to
 * fight it.
 */
export type StoryNeed = 'prisoner-found' | 'message-held' | 'confronted';

/**
 * When a quest asks a villager for a player: as the player arrives
 * somewhere in particular in the map of the villager, as one that climbs
 * out of the well does, or whenever the player comes into that map, however
 * it comes.
 */
export type RequestOccasion = 'arrival' | 'entry';

/** What a quest asks a villager for a player. */
export interface StoryRequest {
  /** The villager. */
  readonly villager: VillagerId;
  /** What the player needs of the villager. */
  readonly need: StoryNeed;
  /** When the quest asks it. */
  readonly occasion: RequestOccasion;
}

/**
 * What opens a quest for a player: an event of the story, as the villager
 * who tells of it tells of it, or the player coming into a world of a map.
 */
export type QuestOpening =
  | {
      /** That an event of the story opens it. */
      readonly type: 'cue';
      /** The event and the villager who tells of it. */
      readonly cue: StoryCue;
    }
  | {
      /** That coming into a world of a map opens it. */
      readonly type: 'entry';
      /** The map. */
      readonly map: MapId;
    };

/**
 * A quest there is, which tells what opens it for a player, and rebuilds it
 * as it is told on the wire.
 */
export interface QuestType {
  /** What opens the quest. */
  readonly opening: QuestOpening;

  /**
   * Opens the quest, at its first stage.
   *
   * @returns {Quest} The quest opened.
   */
  new (): Quest;

  /**
   * Rebuilds the quest as it is told on the wire.
   *
   * @param {unknown} value - The decoded quest.
   * @returns {Quest} The quest.
   * @throws {Error} If the value is not this quest at one of its stages.
   */
  fromJSON(value: unknown): Quest;
}

/** A quest as it is told on the wire. */
export interface QuestJSON {
  /** The quest. */
  readonly id: QuestId;
  /** The stage the player has gotten to. */
  readonly stage: QuestStage;
  /** Whether the player has read the quest in its journal. */
  readonly isRead: boolean;
}

/** The main plot as it is told on the wire. */
export interface ClovervaleQuestJSON extends QuestJSON {
  /** The quest. */
  readonly id: 'clovervale';
  /** The stage the player has gotten to. */
  readonly stage: ClovervaleStage;
  /** Whether Martha has confronted the player. */
  readonly isConfronted: boolean;
}

/**
 * A quest a player has opened, how far it has gotten with it, and whether
 * it has read it in its journal.  A quest moves on as the events it waits
 * for happen, and never goes back; it opens unread, and once read, it
 * stays read.
 */
export interface Quest {
  /** The quest. */
  readonly id: QuestId;
  /** The stage the player has gotten to. */
  readonly stage: QuestStage;
  /** Whether the player has done the quest. */
  readonly isDone: boolean;
  /**
   * Whether the player has read the quest in its journal, which it has not
   * as the quest opens, and which nothing said in the quest after it read
   * it takes back.
   */
  readonly isRead: boolean;
  /**
   * The events the quest waits for at its stage, any of which moves it on,
   * each with the villager who tells of it, which are none once it is done.
   */
  readonly awaits: readonly StoryCue[];
  /**
   * What the quest asks of a villager for the player, as far as it has
   * gotten, or `null` for nothing.  It asks whenever the player arrives
   * somewhere in particular in the map of that villager, as one that climbs
   * out of the well does.  If the request says so, it also asks whenever
   * the player comes into that map.
   */
  readonly request: StoryRequest | null;

  /**
   * Moves the quest on, if the event is one it waits for.
   *
   * @param {StoryCue} cue - The event and the villager who tells of it.
   * @returns {boolean} Whether the quest moved on.
   */
  advance(cue: StoryCue): boolean;

  /**
   * Has the player have read the quest in its journal, for good, if it has
   * not yet.
   */
  markRead(): void;

  /**
   * Tells the quest as it is to be told on the wire.
   *
   * @returns {QuestJSON} The quest, its stage, and whether the player has
   *   read it.
   */
  toJSON(): QuestJSON;
}

/**
 * Tells whether two events of the story, each with the villager who tells
 * of it, are the same.
 *
 * @param {StoryCue} a - One of them.
 * @param {StoryCue} b - The other.
 * @returns {boolean} Whether they are.
 */
export function isSameCue(a: StoryCue, b: StoryCue): boolean {
  return a.villager === b.villager && a.event === b.event;
}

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

/**
 * Parses the stage of a quest told on the wire.
 *
 * @template T - The type of the stages of the quest.
 * @param {unknown} value - The decoded quest.
 * @param {QuestId} id - The quest it is to be.
 * @param {readonly T[]} stages - The stages of the quest.
 * @returns {T} The stage.
 * @throws {Error} If the value is not that quest at one of its stages.
 */
function parseStage<T>(value: unknown, id: QuestId, stages: readonly T[]): T {
  const record: Record<string, unknown> = parseRecord(value);
  if (record.id !== id) {
    rejectValue();
  }
  return parseMember(record.stage, stages);
}

/**
 * Has a quest rebuilt from the wire read, as the wire tells it is.
 *
 * @template Q - The type of the quest.
 * @param {Q} quest - The quest, rebuilt at its stage, unread.
 * @param {unknown} value - The decoded quest.
 * @returns {Q} The same quest, read if the wire tells it is.
 * @throws {Error} If the value does not tell whether the player has read
 *   the quest.
 */
function restoreRead<Q extends Quest>(quest: Q, value: unknown): Q {
  if (parseBoolean(parseRecord(value).isRead)) {
    quest.markRead();
  }
  return quest;
}

/**
 * A quest that goes through its stages to its last, `done`, moving on only
 * as an event it waits for happens.
 *
 * @template S - The type of the stages of the quest.
 */
abstract class StagedQuest<S extends QuestStage> implements Quest {
  /** The quest. */
  abstract readonly id: QuestId;
  /** The events the quest waits for at its stage. */
  abstract readonly awaits: readonly StoryCue[];
  /** What the quest asks of a villager for the player. */
  abstract readonly request: StoryRequest | null;
  #stage: S;
  #isRead = false;

  /**
   * Takes the quest up at a stage, unread.
   *
   * @param {S} stage - The stage.
   */
  protected constructor(stage: S) {
    this.#stage = stage;
  }

  /**
   * The stage the player has gotten to.
   *
   * @returns {S} The stage.
   */
  get stage(): S {
    return this.#stage;
  }

  /**
   * Whether the player has done the quest.
   *
   * @returns {boolean} Whether it has.
   */
  get isDone(): boolean {
    return this.#stage === 'done';
  }

  /**
   * Whether the player has read the quest in its journal.
   *
   * @returns {boolean} Whether it has.
   */
  get isRead(): boolean {
    return this.#isRead;
  }

  /**
   * Moves the quest on, if the event is one it waits for.
   *
   * @param {StoryCue} cue - The event and the villager who tells of it.
   * @returns {boolean} Whether the quest moved on.
   */
  advance(cue: StoryCue): boolean {
    if (!this.awaits.some((awaited: StoryCue) => isSameCue(awaited, cue))) {
      return false;
    }
    this.moveOn(cue);
    return true;
  }

  /**
   * Has the player have read the quest in its journal, for good, if it has
   * not yet.
   */
  markRead(): void {
    this.#isRead = true;
  }

  /**
   * Tells the quest as it is to be told on the wire.
   *
   * @returns {QuestJSON} The quest, its stage, and whether the player has
   *   read it.
   */
  toJSON(): QuestJSON {
    return { id: this.id, stage: this.#stage, isRead: this.#isRead };
  }

  /**
   * Moves the quest on as an event it waits for happens.
   *
   * @param {StoryCue} cue - The event, one the quest waits for.
   */
  protected abstract moveOn(cue: StoryCue): void;

  /**
   * Moves the quest to a stage.
   *
   * @param {S} stage - The stage.
   */
  protected moveTo(stage: S): void {
    this.#stage = stage;
  }
}

/**
 * The quest of Toby, hurt, which a player opens as Toby tells it of his
 * fall: it waits for Martha to give the player her ointment, or for Toby to
 * have an ointment from the player, which it may have found elsewhere;
 * once given hers, it waits for Toby to have it; and once Toby has had one,
 * it is done.
 */
export class TobyQuest extends StagedQuest<TobyStage> {
  /** What opens the quest: Toby telling the player of his fall. */
  static readonly opening: QuestOpening = {
    type: 'cue',
    cue: { villager: 'toby', event: 'fall-told' },
  };

  /** The quest. */
  override readonly id = 'toby-hurt';
  /**
   * What the quest asks of a villager as the player arrives somewhere in
   * particular: nothing.
   */
  override readonly request: StoryRequest | null = null;

  /**
   * Opens the quest, unread, or takes it up again at a stage.
   *
   * @param {TobyStage} [stage] - The stage, the first by default.
   */
  constructor(stage: TobyStage = 'started') {
    super(stage);
  }

  /**
   * Rebuilds the quest as it is told on the wire.
   *
   * @param {unknown} value - The decoded quest.
   * @returns {TobyQuest} The quest.
   * @throws {Error} If the value is not this quest at one of its stages,
   *   telling whether the player has read it.
   */
  static fromJSON(value: unknown): TobyQuest {
    return restoreRead(
      new TobyQuest(parseStage(value, 'toby-hurt', TOBY_STAGES)),
      value,
    );
  }

  /**
   * The events the quest waits for: Martha giving her ointment, or Toby
   * having one, and once she has given hers, Toby having it.
   *
   * @returns {readonly StoryCue[]} The events, none once it is done.
   */
  override get awaits(): readonly StoryCue[] {
    const stage: TobyStage = this.stage;
    switch (stage) {
      case 'started':
        return [OINTMENT_GIVEN, OINTMENT_RECEIVED];
      case 'supplied':
        return [OINTMENT_RECEIVED];
      case 'done':
        return [];
      default:
        return assertNever(stage);
    }
  }

  /**
   * Moves the quest on as an event it waits for happens: Toby having an
   * ointment ends it, and Martha giving hers has the player supplied.
   *
   * @param {StoryCue} cue - The event, one the quest waits for.
   */
  protected override moveOn(cue: StoryCue): void {
    this.moveTo(isSameCue(cue, OINTMENT_RECEIVED) ? 'done' : 'supplied');
  }
}

/**
 * The main plot, which a player opens the first time it goes down into the
 * cave: it has two goals, which the player may reach in either order, the
 * message of Edwin, as he gives it, and the token of Martha, as the player
 * beats her, and is done once it has reached both.  Until the player has
 * beaten her, it also waits for Martha to confront the player, and records
 * it once she has; and it asks Martha for the player: before she has
 * confronted it, whenever it climbs out of the well, as having found the
 * prisoner, or, once it has the message, as holding it; and once she has,
 * whenever it comes into her map, however it comes, as confronted.
 */
export class ClovervaleQuest extends StagedQuest<ClovervaleStage> {
  /** What opens the quest: the player coming into the cave. */
  static readonly opening: QuestOpening = { type: 'entry', map: 'cave' };

  /** The quest. */
  override readonly id = 'clovervale';
  #isConfronted: boolean;

  /**
   * Opens the quest, unread, or takes it up again at a stage.
   *
   * @param {ClovervaleStage} [stage] - The stage, the first by default.
   * @param {boolean} [isConfronted] - Whether Martha has confronted the
   *   player, `false` by default.
   */
  constructor(stage: ClovervaleStage = 'entered', isConfronted = false) {
    super(stage);
    this.#isConfronted = isConfronted;
  }

  /**
   * Rebuilds the quest as it is told on the wire.
   *
   * @param {unknown} value - The decoded quest.
   * @returns {ClovervaleQuest} The quest.
   * @throws {Error} If the value is not this quest at one of its stages,
   *   telling whether Martha has confronted the player and whether the
   *   player has read it.
   */
  static fromJSON(value: unknown): ClovervaleQuest {
    return restoreRead(
      new ClovervaleQuest(
        parseStage(value, 'clovervale', CLOVERVALE_STAGES),
        parseBoolean(parseRecord(value).isConfronted),
      ),
      value,
    );
  }

  /**
   * The events the quest waits for: Edwin giving his message, until he
   * has; Martha confronting the player, until she has, or until she has
   * been beaten; and Martha being beaten, until she has been.
   *
   * @returns {readonly StoryCue[]} The events, none once it is done.
   */
  override get awaits(): readonly StoryCue[] {
    const confronting: StoryCue[] = this.#isConfronted
      ? []
      : [PLAYER_CONFRONTED];
    const stage: ClovervaleStage = this.stage;
    switch (stage) {
      case 'entered':
        return [MESSAGE_GIVEN, ...confronting, MARTHA_BEATEN];
      case 'message':
        return [...confronting, MARTHA_BEATEN];
      case 'token':
        return [MESSAGE_GIVEN];
      case 'done':
        return [];
      default:
        return assertNever(stage);
    }
  }

  /**
   * What the quest asks of Martha for the player, until it has beaten her:
   * once she has confronted it, whenever it comes into her map, that she
   * has; and before that, as it climbs out of the well, that it has found
   * the prisoner, or, once it has his message, that it holds it.
   *
   * @returns {StoryRequest | null} The request, or `null` once the player
   *   has beaten her.
   */
  override get request(): StoryRequest | null {
    if (this.stage === 'token' || this.stage === 'done') {
      return null;
    }
    if (this.#isConfronted) {
      return { villager: 'martha', need: 'confronted', occasion: 'entry' };
    }
    return {
      villager: 'martha',
      need: this.stage === 'entered' ? 'prisoner-found' : 'message-held',
      occasion: 'arrival',
    };
  }

  /**
   * Tells the quest as it is to be told on the wire.
   *
   * @returns {ClovervaleQuestJSON} The quest, its stage, whether Martha
   *   has confronted the player, and whether the player has read it.
   */
  override toJSON(): ClovervaleQuestJSON {
    return {
      id: this.id,
      stage: this.stage,
      isConfronted: this.#isConfronted,
      isRead: this.isRead,
    };
  }

  /**
   * Moves the quest on as an event it waits for happens: Martha
   * confronting the player has it recorded that she has, and any other
   * event moves it to the goal it reaches, or to done once it has reached
   * both.
   *
   * @param {StoryCue} cue - The event, one the quest waits for.
   */
  protected override moveOn(cue: StoryCue): void {
    if (isSameCue(cue, PLAYER_CONFRONTED)) {
      this.#isConfronted = true;
    } else if (this.stage === 'entered') {
      this.moveTo(isSameCue(cue, MESSAGE_GIVEN) ? 'message' : 'token');
    } else {
      this.moveTo('done');
    }
  }
}

/** The quests there are, by their identifiers. */
export const QUEST_TYPES: Readonly<Record<QuestId, QuestType>> = {
  'toby-hurt': TobyQuest,
  clovervale: ClovervaleQuest,
};

/**
 * Rebuilds a quest as it is told on the wire.
 *
 * @param {unknown} value - The decoded quest.
 * @returns {Quest} The quest.
 * @throws {Error} If the value is no quest there is at one of its stages.
 */
export function parseQuest(value: unknown): Quest {
  const id: QuestId = parseMember(parseRecord(value).id, QUEST_IDS);
  return QUEST_TYPES[id].fromJSON(value);
}

/**
 * Rebuilds the quests a player has opened as they are told on the wire.
 *
 * @param {unknown} value - The decoded quests.
 * @returns {Quest[]} The quests, in order.
 * @throws {Error} If the value is no list of quests there are, each at one
 *   of its stages and each once.
 */
export function parseQuests(value: unknown): Quest[] {
  const quests: Quest[] = parseList(value, parseQuest);
  const ids = new Set<QuestId>(quests.map((quest: Quest) => quest.id));
  if (ids.size !== quests.length) {
    rejectValue();
  }
  return quests;
}

/**
 * Finds a quest among those a player has opened.
 *
 * @param {readonly Quest[]} quests - The quests.
 * @param {QuestId} id - The quest.
 * @returns {Quest | undefined} The quest, or `undefined` if the player has
 *   not opened it.
 */
export function findQuest(
  quests: readonly Quest[],
  id: QuestId,
): Quest | undefined {
  return quests.find((quest: Quest) => quest.id === id);
}

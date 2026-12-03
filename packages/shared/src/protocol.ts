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
 * @module shared/protocol Messages exchanged between the server and its peers.
 */

import { parseInputProgress } from './authoritative-player.ts';
import type { InputProgress, InputStamp } from './authoritative-player.ts';
import { isPhraseCode, isSayText } from './chat.ts';
import type { PhraseCode } from './chat.ts';
import {
  PLAYER_HEALTH,
  parseGameEvent,
  parseMonsterAttitude,
  parseMonsterState,
  parseSlashJudgment,
} from './combat.ts';
import type {
  GameEvent,
  MonsterAttitude,
  MonsterState,
  SlashJudgment,
} from './combat.ts';
import { parseDayCycle } from './day-cycle.ts';
import type { DayCycle } from './day-cycle.ts';
import {
  isDialogueText,
  parseDialogueView,
  parseJournalEntry,
} from './dialogue.ts';
import type { DialogueView, JournalEntry } from './dialogue.ts';
import { parseGroundItem, parseInventory } from './items.ts';
import type { GroundItem, ItemKindId, WorldItems } from './items.ts';
import { parseGroundVector } from './movement.ts';
import type { GroundVector } from './movement.ts';
import {
  MalformedValueError,
  parseBoolean,
  parseCount,
  parseFinite,
  parseInteger,
  parseList,
  parseMember,
  parseNullable,
  parseNumberList,
  parseRecord,
  rejectValue,
} from './parse.ts';
import { QUEST_IDS, parseQuests } from './quests.ts';
import type { Quest, QuestId } from './quests.ts';
import { APPEARANCE_COUNT, parsePlayerState } from './player-motion.ts';
import type {
  DropInput,
  InteractInput,
  MoveInput,
  PickInput,
  PlayerState,
  ReplyInput,
  TravelInput,
  UseInput,
} from './player-motion.ts';
import { isVillagerId, parseAcquaintanceList } from './villagers.ts';
import type { VillagerId } from './villagers.ts';
import { WORLD_MAPS, isMapId } from './world-map.ts';
import type { MapId, WorldMap } from './world-map.ts';

/** The version of the wire protocol.  Peers must agree on it to talk. */
export const PROTOCOL_VERSION = 47;

/**
 * The most patches of clover any map has, which a snapshot, which does not
 * name its map, can tell of.
 */
const MOST_CLOVER_PATCHES: number = Math.max(
  ...Object.values(WORLD_MAPS).map(
    (map: WorldMap) => map.cloverPatches.length,
  ),
);

/**
 * The most chests and barrels any map has, which a snapshot, which does not
 * name its map, can tell of.
 */
const MOST_CONTAINERS: number = Math.max(
  ...Object.values(WORLD_MAPS).map((map: WorldMap) => map.containers.length),
);

/** The TCP port the server listens on unless told otherwise. */
export const DEFAULT_SERVER_PORT = 8080;

/**
 * The WebSocket close code with which the server turns a peer away because
 * it already has as many connections as it takes.
 */
export const SERVER_FULL_CLOSE_CODE = 4000;

/**
 * What starts the name of the WebSocket subprotocol a peer connects with to
 * have its player back, the token it was last welcomed with following it.
 * The token goes in the opening handshake, rather than in the address,
 * which proxies log.
 */
const RESUME_PROTOCOL_PREFIX = 'clovervale.resume.';

/**
 * What a token to resume a player with is made of: 32 random bytes, in
 * the 43 characters of base64url, each of which a subprotocol may hold.
 */
const RESUME_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** The number of snapshots the server sends every second. */
export const SNAPSHOT_RATE = 10;

/** The first message the server sends to every newly connected peer. */
export interface WelcomeMessage {
  /** The message discriminator. */
  readonly type: 'welcome';
  /** The protocol version the server speaks. */
  readonly protocolVersion: number;
  /** The identifier of the player of the peer. */
  readonly playerId: number;
  /**
   * How the time of day goes on the server, so that the peer can tell the
   * time of day from the steps of the snapshots, or `null` in a welcome of
   * another protocol version, which may not include it.
   */
  readonly day: DayCycle | null;
  /**
   * The token with which the peer has its player back if it connects again
   * soon, as {@link createResumeProtocol} tells, which no other peer is
   * told, and which no welcome before it gave, or `null` in a welcome of
   * another protocol version, which may not include it.
   */
  readonly resumeToken: string | null;
}

/**
 * What a snapshot tells the peer of a player alone, of that player: how
 * far it has gotten with the inputs of the peer, how its latest slash was
 * judged, what it carries, its silver coins, the dialogue it is in, the
 * villagers who have told it who they are, how far it has gotten with the
 * quests, whether it has reached the end of the story, and how each monster
 * stands toward it.
 */
export interface PrivateView {
  /**
   * How far the player of the peer had gotten with the inputs of the peer
   * when the snapshot was taken.
   */
  readonly own: InputProgress;
  /**
   * The latest slash of the player of the peer, as the server judged it,
   * or `null` before its first.
   */
  readonly slash: SlashJudgment | null;
  /**
   * The items the player of the peer carries, one for each filled slot of
   * its inventory, in the order of the slots.
   */
  readonly inventory: readonly ItemKindId[];
  /**
   * The number of silver coins the player of the peer has, which take no
   * slot of its inventory.
   */
  readonly silver: number;
  /**
   * The dialogue the player of the peer is in, or `null` while it is in
   * none.
   */
  readonly dialogue: DialogueView | null;
  /**
   * The villagers who have told the player of the peer who they are, each
   * once, in the order they did.
   */
  readonly acquaintances: readonly VillagerId[];
  /**
   * The quests the player of the peer has opened, each at the stage it has
   * gotten to, which only the server moves on, and each telling whether the
   * player has read it in its journal, as its peer tells the server: those
   * it is still on, in the order it opened them, and then those it has
   * done, in the order it did them.
   */
  readonly quests: readonly Quest[];
  /**
   * Whether the player of the peer has reached the end of the story, as
   * only the server tells: whether the gate guard has let it through,
   * carrying both the message from Clovervale and the token of the spy,
   * which it never takes back.
   */
  readonly isEndingReached: boolean;
  /**
   * Whether the player of the peer has seen the ending through, closing the
   * scroll of the ending as a peer tells the server, once it had reached
   * the end of the story, which it never takes back.
   */
  readonly isEndingSeen: boolean;
  /**
   * How each monster of the snapshot stands toward the player of the peer,
   * one for each, in the order of the monsters, as only the server tells:
   * `'defeated'` while the monster is beaten; otherwise `'hostile'` for a
   * wild monster, alive, toward every player, and for Martha only toward
   * the player she fights, and `'friendly'` for Martha toward any other.
   */
  readonly attitudes: readonly MonsterAttitude[];
}

/**
 * The state of every player, and of what there is to pick in the world,
 * which the server sends every peer again and again, with what that peer
 * alone is told of its own player.
 */
export interface SnapshotMessage extends PrivateView {
  /** The message discriminator. */
  readonly type: 'snapshot';
  /**
   * The number of simulation steps the world had taken when the snapshot
   * was taken, which tells when that was on the clock of the server.
   */
  readonly step: number;
  /** Every player in the world. */
  readonly players: readonly PlayerState[];
  /** Every monster in the world that is to be seen. */
  readonly monsters: readonly MonsterState[];
  /**
   * The numbers of the patches of clover that have their four-leaf
   * clover, in ascending order.
   */
  readonly clovers: readonly number[];
  /** The items that lie on the ground. */
  readonly items: readonly GroundItem[];
  /**
   * The numbers of the containers of the cave that have been looted, in
   * ascending order, which are none outside the cave.
   */
  readonly looted: readonly number[];
  /**
   * The number of the latest step at which a villager took the four-leaf
   * clover of a patch of clover, or `null` if none has taken any, as none
   * ever has outside the village.  Every snapshot tells it again, so that
   * a peer learns of each clover a villager takes from any snapshot taken
   * after, until one takes the next.
   */
  readonly villagerFind: number | null;
}

/** What a snapshot message for one peer is made from. */
export interface SnapshotContents {
  /** The number of simulation steps the world has taken. */
  readonly step: number;
  /** Every player in the world. */
  readonly players: readonly PlayerState[];
  /** Every monster in the world that is to be seen. */
  readonly monsters: readonly MonsterState[];
  /**
   * What there is to pick in the world, which containers have been looted
   * there, and when a villager last took a four-leaf clover there.
   */
  readonly world: WorldItems;
  /** What the peer alone is told of its own player. */
  readonly view: PrivateView;
}

/**
 * What has happened in the world since the events the server last sent,
 * which the server sends every peer once each.
 */
export interface EventsMessage {
  /** The message discriminator. */
  readonly type: 'events';
  /** The events, in the order they happened. */
  readonly events: readonly GameEvent[];
}

/**
 * That the player of the peer is in another map from now on, which the
 * server sends a peer once, before the first snapshot of that map.  A peer
 * that has been told nothing has its player in the village.
 */
export interface MapMessage {
  /** The message discriminator. */
  readonly type: 'map';
  /** The map the player is in. */
  readonly map: MapId;
}

/**
 * What a villager says to the player of the peer, to be shown above its
 * head for a while, outside any dialogue, which the server sends that peer
 * alone, once, or what a villager says to every player nearby, which the
 * server sends the peers of those players alone, once each.
 */
export interface SpeechMessage {
  /** The message discriminator. */
  readonly type: 'speech';
  /** The villager who speaks. */
  readonly villager: VillagerId;
  /** The message of what the villager says. */
  readonly line: string;
}

/**
 * What a player nearby says, or the player of the peer itself, to be shown
 * above its head for a while, which the server sends every peer whose
 * player hears it, once.
 */
export interface SaidMessage {
  /** The message discriminator. */
  readonly type: 'said';
  /** The identifier of the player who speaks. */
  readonly player: number;
  /**
   * The line the player says, which {@link isSayText} takes: plain text
   * in whatever language the player typed it in.
   */
  readonly text: string;
}

/**
 * A phrase a player nearby says, or the player of the peer itself, to be
 * shown above its head for a while as what a player says is, worded in the
 * language of the peer, which the server sends every peer whose player
 * hears it, once.
 */
export interface PhrasedMessage {
  /** The message discriminator. */
  readonly type: 'phrased';
  /** The identifier of the player who speaks. */
  readonly player: number;
  /** The code of the phrase the player says. */
  readonly code: PhraseCode;
}

/**
 * The journal of the player of the peer, or what has been added to it,
 * only of the quests the player has opened, which the server sends that
 * peer alone: the whole journal before anything is added to it, as the
 * peer first hears of its player and again whenever it has its player
 * back, and then what is added to it, once, whenever anything is.
 */
export interface JournalMessage {
  /** The message discriminator. */
  readonly type: 'journal';
  /**
   * The entries, in the order the player was shown them, each of a quest
   * the player has opened.
   */
  readonly entries: readonly JournalEntry[];
  /**
   * Whether the entries are the whole journal, in place of any the peer
   * was told before, rather than what has been added to it since.
   */
  readonly isWhole: boolean;
}

/** Any message the server can send to a peer. */
export type ServerMessage =
  | WelcomeMessage
  | SnapshotMessage
  | EventsMessage
  | MapMessage
  | SpeechMessage
  | SaidMessage
  | PhrasedMessage
  | JournalMessage;

/** What a peer sends whenever the way its player wants to move changes. */
export type MoveMessage = MoveInput & InputStamp;

/**
 * What a peer sends whenever its player wants to interact with the world.
 * What comes of it is for the server to decide.
 */
export type InteractMessage = InteractInput & InputStamp;

/**
 * What a peer sends whenever its player wants to pick what is within its
 * reach.  What comes of it is for the server to decide.
 */
export type PickMessage = PickInput & InputStamp;

/**
 * What a peer sends whenever its player wants to put the item of a slot of
 * its inventory down.  What comes of it is for the server to decide.
 */
export type DropMessage = DropInput & InputStamp;

/**
 * What a peer sends whenever its player wants to use the item of a slot of
 * its inventory.  What comes of it is for the server to decide.
 */
export type UseMessage = UseInput & InputStamp;

/**
 * What a peer sends whenever its player chooses a reply in the dialogue it
 * is in, or ends a dialogue that offers none.  What comes of it is for the
 * server to decide.
 */
export type ReplyMessage = ReplyInput & InputStamp;

/**
 * What a peer sends whenever its player wants to take the way into another
 * map within its reach.  What comes of it is for the server to decide.
 */
export type TravelMessage = TravelInput & InputStamp;

/**
 * What a peer sends whenever its player says a line to the players nearby.
 * It is not one of the player's inputs, and is not numbered among them.
 * Who hears it, and what of it, is for the server to decide.
 */
export interface SayMessage {
  /** The message discriminator. */
  readonly type: 'say';
  /** The text the player typed. */
  readonly text: string;
}

/**
 * What a peer sends whenever its player says a phrase to the players
 * nearby, by its code, for each of them to read in its own language.  It
 * is not one of the player's inputs, and is not numbered among them.
 * Whether it is a phrase a player can say, and who hears it, is for the
 * server to decide.
 */
export interface PhraseMessage {
  /** The message discriminator. */
  readonly type: 'phrase';
  /** The code the peer sent. */
  readonly code: string;
}

/**
 * What a peer sends once its player has closed the scroll of the ending,
 * for the server to keep that its player has seen it.  It is not one of
 * the player's inputs, and is not numbered among them.
 */
export interface EndingSeenMessage {
  /** The message discriminator. */
  readonly type: 'ending-seen';
}

/**
 * What a peer sends as its player reads a quest in its journal, for the
 * server to keep that it has read it.  It is not one of the player's
 * inputs, and is not numbered among them.
 */
export interface QuestReadMessage {
  /** The message discriminator. */
  readonly type: 'quest-read';
  /** The quest. */
  readonly quest: QuestId;
}

/**
 * What a peer sends as its player quits the game for good, for the server
 * to let the player go at once rather than keep it for the peer to have it
 * back.  It is not one of the player's inputs, and is not numbered among them.
 */
export interface QuitMessage {
  /** The message discriminator. */
  readonly type: 'quit';
}

/**
 * What a peer sends as its player takes on another appearance, for every
 * player in its world to see it with.  It is not one of the player's
 * inputs, and is not numbered among them.
 */
export interface LookMessage {
  /** The message discriminator. */
  readonly type: 'look';
  /**
   * The number of the appearance, from 1 up to {@link APPEARANCE_COUNT}.
   */
  readonly appearance: number;
}

/** Any message a peer can send to the server. */
export type ClientMessage =
  | MoveMessage
  | InteractMessage
  | PickMessage
  | DropMessage
  | UseMessage
  | ReplyMessage
  | TravelMessage
  | SayMessage
  | PhraseMessage
  | EndingSeenMessage
  | QuestReadMessage
  | QuitMessage
  | LookMessage;

/**
 * Creates the welcome message for the current protocol version.
 *
 * @param {number} playerId - The identifier of the player of the peer.
 * @param {DayCycle} day - How the time of day goes on the server.
 * @param {string} resumeToken - The token with which the peer has its
 *   player back.
 * @returns {WelcomeMessage} The welcome message.
 */
export function createWelcomeMessage(
  playerId: number,
  day: DayCycle,
  resumeToken: string,
): WelcomeMessage {
  return {
    type: 'welcome',
    protocolVersion: PROTOCOL_VERSION,
    playerId,
    day: { origin: day.origin, length: day.length },
    resumeToken,
  };
}

/**
 * Tells whether a welcome message is of the current protocol version, and
 * so tells the day and the token, which a peer can then go on with.
 *
 * @param {WelcomeMessage} message - The welcome message.
 * @returns {boolean} Whether the welcome is of the current protocol
 *   version, with its day and its token.
 */
export function isCurrentWelcome(
  message: WelcomeMessage,
): message is WelcomeMessage & {
  readonly day: DayCycle;
  readonly resumeToken: string;
} {
  return (
    message.protocolVersion === PROTOCOL_VERSION &&
    message.day !== null &&
    message.resumeToken !== null
  );
}

/**
 * Finds the health of the player of a peer in a snapshot.
 *
 * @param {SnapshotMessage} message - The snapshot.
 * @param {number | null} playerId - The identifier of the player of the
 *   peer, or `null` if the peer has none yet.
 * @returns {number} The health of the player, or the full health of a
 *   player if the snapshot does not tell of it.
 */
export function findOwnHealth(
  message: SnapshotMessage,
  playerId: number | null,
): number {
  const own: PlayerState | undefined = message.players.find(
    (player: PlayerState) => player.id === playerId,
  );
  return own?.health ?? PLAYER_HEALTH;
}

/**
 * Names the WebSocket subprotocol with which a peer connects to have its
 * player back, handing the server back the token it was welcomed with.
 *
 * @param {string} token - The token.
 * @returns {string} The name of the subprotocol.
 */
export function createResumeProtocol(token: string): string {
  return `${RESUME_PROTOCOL_PREFIX}${token}`;
}

/**
 * Reads the token a peer hands back in the name of a WebSocket subprotocol,
 * as {@link createResumeProtocol} names it.
 *
 * @param {string} protocol - The name of the subprotocol.
 * @returns {string | null} The token, or `null` if the subprotocol names
 *   none that the server could have made.
 */
export function readResumeProtocol(protocol: string): string | null {
  if (!protocol.startsWith(RESUME_PROTOCOL_PREFIX)) {
    return null;
  }
  const token: string = protocol.slice(RESUME_PROTOCOL_PREFIX.length);
  return RESUME_TOKEN_PATTERN.test(token) ? token : null;
}

/**
 * Creates a snapshot message for one peer.
 *
 * @param {SnapshotContents} contents - What the snapshot is made from.
 * @returns {SnapshotMessage} The snapshot message.
 */
export function createSnapshotMessage({
  step,
  players,
  monsters,
  world,
  view,
}: SnapshotContents): SnapshotMessage {
  const { clovers, items, looted = [], villagerFind = null } = world;
  const {
    own,
    slash,
    inventory,
    silver,
    dialogue,
    acquaintances,
    quests,
    isEndingReached,
    isEndingSeen,
    attitudes,
  } = view;
  return {
    type: 'snapshot',
    step,
    players,
    monsters,
    own,
    slash,
    clovers,
    items,
    looted,
    villagerFind,
    inventory,
    silver,
    dialogue,
    acquaintances,
    quests,
    isEndingReached,
    isEndingSeen,
    attitudes,
  };
}

/**
 * Creates an events message.
 *
 * @param {readonly GameEvent[]} events - The events, in the order they
 *   happened.
 * @returns {EventsMessage} The events message.
 */
export function createEventsMessage(
  events: readonly GameEvent[],
): EventsMessage {
  return { type: 'events', events };
}

/**
 * Creates a map message.
 *
 * @param {MapId} map - The map the player of the peer is in from now on.
 * @returns {MapMessage} The map message.
 */
export function createMapMessage(map: MapId): MapMessage {
  return { type: 'map', map };
}

/**
 * Creates a speech message.
 *
 * @param {VillagerId} villager - The villager who speaks.
 * @param {string} line - The message of what the villager says.
 * @returns {SpeechMessage} The speech message.
 */
export function createSpeechMessage(
  villager: VillagerId,
  line: string,
): SpeechMessage {
  return { type: 'speech', villager, line };
}

/**
 * Creates a journal message.
 *
 * @param {readonly JournalEntry[]} entries - The entries, in the order the
 *   player was shown them.
 * @param {boolean} isWhole - Whether they are the whole journal, rather
 *   than what has been added to it.
 * @returns {JournalMessage} The journal message.
 */
export function createJournalMessage(
  entries: readonly JournalEntry[],
  isWhole: boolean,
): JournalMessage {
  return { type: 'journal', entries, isWhole };
}

/**
 * Creates a said message.
 *
 * @param {number} player - The identifier of the player who speaks.
 * @param {string} text - The line the player says.
 * @returns {SaidMessage} The said message.
 */
export function createSaidMessage(player: number, text: string): SaidMessage {
  return { type: 'said', player, text };
}

/**
 * Creates a say message.
 *
 * @param {string} text - The text the player typed.
 * @returns {SayMessage} The say message.
 */
export function createSayMessage(text: string): SayMessage {
  return { type: 'say', text };
}

/**
 * Creates a phrased message.
 *
 * @param {number} player - The identifier of the player who speaks.
 * @param {PhraseCode} code - The code of the phrase the player says.
 * @returns {PhrasedMessage} The phrased message.
 */
export function createPhrasedMessage(
  player: number,
  code: PhraseCode,
): PhrasedMessage {
  return { type: 'phrased', player, code };
}

/**
 * Creates a phrase message.
 *
 * @param {string} code - The code of the phrase.
 * @returns {PhraseMessage} The phrase message.
 */
export function createPhraseMessage(code: string): PhraseMessage {
  return { type: 'phrase', code };
}

/**
 * Creates an ending-seen message.
 *
 * @returns {EndingSeenMessage} The ending-seen message.
 */
export function createEndingSeenMessage(): EndingSeenMessage {
  return { type: 'ending-seen' };
}

/**
 * Creates a quest-read message.
 *
 * @param {QuestId} quest - The quest the player has read.
 * @returns {QuestReadMessage} The quest-read message.
 */
export function createQuestReadMessage(quest: QuestId): QuestReadMessage {
  return { type: 'quest-read', quest };
}

/**
 * Creates a quit message.
 *
 * @returns {QuitMessage} The quit message.
 */
export function createQuitMessage(): QuitMessage {
  return { type: 'quit' };
}

/**
 * Creates a look message.
 *
 * @param {number} appearance - The number of the appearance the player
 *   takes on, from 1 up to {@link APPEARANCE_COUNT}.
 * @returns {LookMessage} The look message.
 */
export function createLookMessage(appearance: number): LookMessage {
  return { type: 'look', appearance };
}

/**
 * Creates a move message.
 *
 * @param {InputStamp} stamp - What places the input in time.
 * @param {GroundVector} direction - The direction the player wants to move
 *   in, or a direction without length to stop.
 * @returns {MoveMessage} The move message.
 */
export function createMoveMessage(
  stamp: InputStamp,
  direction: GroundVector,
): MoveMessage {
  return {
    type: 'move',
    sequence: stamp.sequence,
    after: stamp.after,
    direction: { x: direction.x, z: direction.z },
  };
}

/**
 * Creates an interact message.
 *
 * @param {InputStamp} stamp - What places the input in time.
 * @param {number | null} [viewTime] - The time on the clock of the server,
 *   in milliseconds, at which the world was as the peer showed it when the
 *   interaction started there, for the server to judge the interaction on,
 *   or `null` for the server to judge it on the world as it is then, which
 *   it is by default.
 * @returns {InteractMessage} The interact message.
 */
export function createInteractMessage(
  stamp: InputStamp,
  viewTime: number | null = null,
): InteractMessage {
  const { sequence, after } = stamp;
  if (viewTime === null) {
    return { type: 'interact', sequence, after };
  }
  return { type: 'interact', sequence, after, viewTime };
}

/**
 * Encodes a server message for the wire.
 *
 * @param {ServerMessage} message - The message to encode.
 * @returns {string} The encoded message.
 */
export function encodeServerMessage(message: ServerMessage): string {
  return JSON.stringify(message);
}

/**
 * Decodes a server message received from the wire.
 *
 * A welcome of another protocol version is decoded without its day, so
 * that the peer can still see which version it is.
 *
 * @param {string} data - The encoded message.
 * @returns {ServerMessage} The decoded message.
 * @throws {Error} If the data is not a well-formed server message.
 */
export function decodeServerMessage(data: string): ServerMessage {
  return decodeMessage(data, 'server', parseServerMessage);
}

/**
 * Parses a decoded server message.
 *
 * @param {Record<string, unknown>} value - The decoded message.
 * @returns {ServerMessage} A copy of the message.
 * @throws {MalformedValueError} If the message is malformed.
 */
function parseServerMessage(value: Record<string, unknown>): ServerMessage {
  if (value.type === 'welcome') {
    return parseWelcomeMessage(value);
  }
  if (value.type === 'snapshot') {
    return parseSnapshotMessage(value);
  }
  if (value.type === 'map' && isMapId(value.map)) {
    return { type: 'map', map: value.map };
  }
  if (
    value.type === 'speech' &&
    isVillagerId(value.villager) &&
    isDialogueText(value.line)
  ) {
    return { type: 'speech', villager: value.villager, line: value.line };
  }
  if (
    value.type === 'said' &&
    Number.isInteger(value.player) &&
    isSayText(value.text)
  ) {
    return {
      type: 'said',
      player: value.player as number,
      text: value.text,
    };
  }
  if (
    value.type === 'phrased' &&
    Number.isInteger(value.player) &&
    isPhraseCode(value.code)
  ) {
    return {
      type: 'phrased',
      player: value.player as number,
      code: value.code,
    };
  }
  if (value.type === 'events') {
    return { type: 'events', events: parseList(value.events, parseGameEvent) };
  }
  if (value.type === 'journal') {
    return {
      type: 'journal',
      entries: parseList(value.entries, parseJournalEntry),
      isWhole: parseBoolean(value.isWhole),
    };
  }
  return rejectValue();
}

/**
 * Encodes a client message for the wire.
 *
 * @param {ClientMessage} message - The message to encode.
 * @returns {string} The encoded message.
 */
export function encodeClientMessage(message: ClientMessage): string {
  return JSON.stringify(message);
}

/**
 * Decodes a client message received from the wire.
 *
 * The text of a say message is decoded as it was typed, and the code of a
 * phrase message as it was sent, whatever they hold.
 *
 * @param {string} data - The encoded message.
 * @returns {ClientMessage} The decoded message.
 * @throws {Error} If the data is not a well-formed client message.
 */
export function decodeClientMessage(data: string): ClientMessage {
  return decodeMessage(data, 'client', parseClientMessage);
}

/**
 * Parses a decoded client message.
 *
 * @param {Record<string, unknown>} value - The decoded message.
 * @returns {ClientMessage} A copy of the message.
 * @throws {MalformedValueError} If the message is malformed.
 */
function parseClientMessage(value: Record<string, unknown>): ClientMessage {
  if (value.type === 'say' && typeof value.text === 'string') {
    return { type: 'say', text: value.text };
  }
  if (value.type === 'phrase' && typeof value.code === 'string') {
    return { type: 'phrase', code: value.code };
  }
  if (value.type === 'ending-seen') {
    return { type: 'ending-seen' };
  }
  if (value.type === 'quest-read') {
    return { type: 'quest-read', quest: parseMember(value.quest, QUEST_IDS) };
  }
  if (value.type === 'quit') {
    return { type: 'quit' };
  }
  if (value.type === 'look') {
    return { type: 'look', appearance: parseAppearance(value.appearance) };
  }
  const sequence: number = parseCount(value.sequence);
  const after: number = parseCount(value.after);
  if (sequence === 0) {
    rejectValue();
  }
  switch (value.type) {
    case 'interact':
      return value.viewTime === undefined
        ? { type: 'interact', sequence, after }
        : {
            type: 'interact',
            sequence,
            after,
            viewTime: parseFinite(value.viewTime),
          };
    case 'move':
      return {
        type: 'move',
        sequence,
        after,
        direction: parseGroundVector(value.direction),
      };
    case 'pick':
      return { type: 'pick', sequence, after };
    case 'travel':
      return { type: 'travel', sequence, after };
    case 'drop':
      return { type: 'drop', sequence, after, slot: parseCount(value.slot) };
    case 'use':
      return { type: 'use', sequence, after, slot: parseCount(value.slot) };
    case 'reply':
      return {
        type: 'reply',
        sequence,
        after,
        choice: parseCount(value.choice),
      };
    default:
      return rejectValue();
  }
}

/**
 * Parses the number of an appearance a player can take on.
 *
 * @param {unknown} value - The decoded number.
 * @returns {number} The number, from 1 up to {@link APPEARANCE_COUNT}.
 * @throws {MalformedValueError} If it is not the number of an appearance.
 */
function parseAppearance(value: unknown): number {
  const appearance: number = parseInteger(value);
  return appearance >= 1 && appearance <= APPEARANCE_COUNT
    ? appearance
    : rejectValue();
}

/**
 * Decodes a message received from the wire with a parse function.
 *
 * @template T - What the parse function returns.
 * @param {string} data - The encoded message.
 * @param {string} sender - Who sends such messages, for the error messages.
 * @param {(value: Record<string, unknown>) => T} parse - The parse function
 *   of the decoded message.
 * @returns {T} What the parse function returns.
 * @throws {Error} If the data is not a JSON object, or the parse function
 *   does not take it.
 */
function decodeMessage<T>(
  data: string,
  sender: string,
  parse: (value: Record<string, unknown>) => T,
): T {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    throw new Error(`The ${sender} message is not valid JSON.`);
  }
  try {
    return parse(parseRecord(value));
  } catch (error: unknown) {
    if (error instanceof MalformedValueError) {
      throw new Error(`The ${sender} message is malformed.`, {
        cause: error,
      });
    }
    throw error;
  }
}

/**
 * Parses a welcome message.
 *
 * @param {Record<string, unknown>} value - The decoded message.
 * @returns {WelcomeMessage} A copy of the message, without its day and its
 *   token if it is of another protocol version.
 * @throws {Error} If the message is malformed.
 */
function parseWelcomeMessage(value: Record<string, unknown>): WelcomeMessage {
  const protocolVersion: number = parseInteger(value.protocolVersion);
  const playerId: number = parseInteger(value.playerId);
  if (protocolVersion !== PROTOCOL_VERSION) {
    return {
      type: 'welcome',
      protocolVersion,
      playerId,
      day: null,
      resumeToken: null,
    };
  }
  const day: DayCycle = parseDayCycle(value.day);
  const resumeToken: string = parseResumeToken(value.resumeToken);
  return { type: 'welcome', protocolVersion, playerId, day, resumeToken };
}

/**
 * Parses a token to resume a player with.
 *
 * @param {unknown} value - The decoded token.
 * @returns {string} The token.
 * @throws {MalformedValueError} If it is not a token the server could have
 *   made.
 */
function parseResumeToken(value: unknown): string {
  return typeof value === 'string' && RESUME_TOKEN_PATTERN.test(value)
    ? value
    : rejectValue();
}

/**
 * Parses a snapshot message.
 *
 * @param {Record<string, unknown>} value - The decoded message.
 * @returns {SnapshotMessage} A copy of the message, without anything else
 *   it may carry.
 * @throws {Error} If the message is malformed, or does not tell how each
 *   of its monsters stands toward the player of the peer.
 */
function parseSnapshotMessage(
  value: Record<string, unknown>,
): SnapshotMessage {
  const monsters: MonsterState[] = parseList(value.monsters, parseMonsterState);
  const attitudes: MonsterAttitude[] = parseList(
    value.attitudes,
    parseMonsterAttitude,
  );
  if (!hasUniqueIds(monsters) || attitudes.length !== monsters.length) {
    rejectValue();
  }
  return {
    type: 'snapshot',
    step: parseInteger(value.step),
    players: parseList(value.players, parsePlayerState),
    monsters,
    own: parseInputProgress(value.own),
    slash: parseNullable(value.slash, parseSlashJudgment),
    clovers: parseNumberList(value.clovers, MOST_CLOVER_PATCHES),
    items: parseList(value.items, parseGroundItem),
    looted: parseNumberList(value.looted, MOST_CONTAINERS),
    villagerFind: parseNullable(value.villagerFind, parseInteger),
    inventory: parseInventory(value.inventory),
    silver: parseCount(value.silver),
    dialogue: parseNullable(value.dialogue, parseDialogueView),
    acquaintances: parseAcquaintanceList(value.acquaintances),
    quests: parseQuests(value.quests),
    isEndingReached: parseBoolean(value.isEndingReached),
    isEndingSeen: parseBoolean(value.isEndingSeen),
    attitudes,
  };
}

/**
 * Checks whether no two of the monsters of a snapshot share an identifier.
 *
 * @param {readonly MonsterState[]} monsters - The monsters.
 * @returns {boolean} Whether each has an identifier of its own.
 */
function hasUniqueIds(monsters: readonly MonsterState[]): boolean {
  return (
    new Set(monsters.map((monster: MonsterState) => monster.id)).size ===
    monsters.length
  );
}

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/26
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/app/message-router What the page does with every message
 *   from the game server, and as it is cut off.
 */

import {
  PLAYER_HEALTH,
  decodeServerMessage,
  findOwnHealth,
  isCurrentWelcome,
} from '@clovervale/shared';
import type {
  DialogueView,
  GameEvent,
  MapId,
  ServerMessage,
  SnapshotMessage,
  VillagerId,
} from '@clovervale/shared';

import { keepFollowedPlayer } from '../camera/camera-choice.ts';
import type { PanelReadouts } from '../debug/panel-readouts.ts';
import type { StoryFigures } from '../figures/story-figures.ts';
import type { MapScene } from '../maps/map-scene.ts';
import type { OwnPlayer } from '../netcode/own-player.ts';
import type { PlayerRecord } from '../netcode/player-record.ts';
import type { NoticeReason, Reconnection } from '../netcode/reconnection.ts';
import type { ResumeTokenKeeper } from '../netcode/resume-token.ts';
import type { ServerLink } from '../netcode/server-link.ts';
import type { ItemNotices } from '../overlays/item-notices.ts';
import type { DayClock } from '../scenery/day-clock.ts';
import type { ClientSettings } from '../settings.ts';
import { readSaying } from '../speech/chat-channels.ts';
import type { PlayerSaying } from '../speech/chat-channels.ts';
import type { Translator } from '../words/translator.ts';
import type { PlayControls } from './play-controls.ts';
import { applySnapshot } from './snapshot-intake.ts';
import type {
  SnapshotGains,
  SnapshotParts,
  SnapshotStage,
} from './snapshot-intake.ts';

/** A welcome from the server. */
type WelcomeMessage = Extract<ServerMessage, { type: 'welcome' }>;

/**
 * A message from the server that tells the player of the page what goes on
 * around it.
 */
type PlayerNews = Exclude<
  ServerMessage,
  { type: 'welcome' } | { type: 'map' } | { type: 'snapshot' }
>;

/**
 * What the messages from the server change of what stands wherever the
 * player of the page is.
 */
export interface RouterStage extends SnapshotStage {
  /**
   * Takes note of the map the server tells the player of the page is in
   * from now on, which is shown once its first snapshot comes.
   *
   * @param {MapId} map - The map.
   */
  noteComingMap(map: MapId): void;
  /**
   * Shows what a player says in a bubble above its head, if the player is
   * shown and on the screen.
   *
   * @param {PlayerSaying} saying - What the player says.
   */
  showSaid(saying: PlayerSaying): void;
  /**
   * Takes the hits and the healing events the server tells of, to show each
   * once its moment comes.
   *
   * @param {readonly GameEvent[]} events - The events.
   */
  receiveEvents(events: readonly GameEvent[]): void;
  /**
   * Forgets everything shown of the map the player of the page is in, and
   * shows the home map as a page does before it connects.
   */
  returnHome(): void;
  /**
   * Takes in which villagers have told the player of the page who they are,
   * for the bubbles to come to call them by the names they then go by.
   *
   * @param {readonly VillagerId[]} known - The villagers.
   */
  noticeAcquaintances(known: readonly VillagerId[]): void;
  /**
   * Takes the bubble of a villager away at once, if there is one, and
   * leaves those of the players.
   */
  hushVillagers(): void;
}

/** What the messages from the server are taken into. */
export interface RouterParts {
  /** The translator of the text of the page. */
  readonly translator: Pick<Translator, 'translate'>;
  /** The settings the client runs by. */
  readonly settings: Pick<ClientSettings, 'camera'>;
  /** What the settings panel reads out of the play of the page. */
  readonly readouts: Pick<
    PanelReadouts,
    'showServer' | 'showWelcome' | 'showSnapshot'
  >;
  /** What the server has told the page of its player and of the world. */
  readonly record: SnapshotParts['record'] &
    Pick<
      PlayerRecord,
      'welcome' | 'forget' | 'noteJournal' | 'quests' | 'journal'
    >;
  /** The player of the page as the page draws it. */
  readonly ownPlayer: SnapshotParts['ownPlayer'] &
    Pick<OwnPlayer, 'prediction' | 'forget'>;
  /** The connection to the game server. */
  readonly link: Pick<ServerLink, 'forget'>;
  /** What stands wherever the player of the page is. */
  readonly stage: RouterStage;
  /** The villagers as the story has them shown. */
  readonly story: Pick<StoryFigures, 'showSpeech' | 'forget'>;
  /** The controls of play, and the sheets and the boxes over play. */
  readonly controls: Pick<
    PlayControls,
    | 'closeChat'
    | 'forgetEnding'
    | 'showBag'
    | 'showDialogue'
    | 'showJournal'
    | 'showNotice'
  >;
  /** The notices of the items and the silver coins the player gets. */
  readonly itemNotices: ItemNotices;
  /** The time of day of the world, as the page reckons it. */
  readonly dayClock: SnapshotParts['dayClock'] &
    Pick<DayClock, 'start' | 'reset'>;
  /** The scene of each map, keyed by the map. */
  readonly scenes: Readonly<Record<MapId, Pick<MapScene, 'showLooted'>>>;
  /** The connection to the game server, as it comes and goes. */
  readonly reconnection: Pick<Reconnection, 'noticeWelcome'>;
  /** What keeps the token the page has its player back with. */
  readonly resumeTokens: Pick<ResumeTokenKeeper, 'save'>;
}

/**
 * What the page does with every message from the game server, from the
 * welcome on, and as it is cut off.
 */
export class MessageRouter {
  /** What the messages are taken into. */
  readonly #parts: RouterParts;
  /** What a snapshot from the server is taken into. */
  readonly #snapshotParts: SnapshotParts;

  /**
   * Takes what the messages from the server are taken into.
   *
   * @param {RouterParts} parts - What the messages are taken into.
   */
  constructor(parts: RouterParts) {
    this.#parts = parts;
    const { record, ownPlayer, stage, dayClock } = parts;
    this.#snapshotParts = { record, ownPlayer, stage, dayClock };
  }

  /**
   * Handles a message from the game server.  A welcome of the protocol of
   * the page has the page keep the token it gives, for the page to have its
   * player back with when it connects again.
   *
   * @param {string} data - The message as received.
   */
  receiveMessage(data: string): void {
    const { translator, readouts, stage } = this.#parts;
    let message: ServerMessage;
    try {
      message = decodeServerMessage(data);
    } catch {
      readouts.showServer(() => translator.translate('server.misbehaving'));
      return;
    }
    switch (message.type) {
      case 'welcome':
        this.#receiveWelcome(message);
        break;
      case 'map':
        stage.noteComingMap(message.map);
        break;
      case 'snapshot':
        this.#receiveSnapshot(message);
        break;
      default:
        this.#receivePlayerNews(message);
    }
  }

  /**
   * Handles a snapshot from the server, showing what it tells unless the
   * page sets it aside.
   *
   * @param {SnapshotMessage} message - The snapshot.
   */
  #receiveSnapshot(message: SnapshotMessage): void {
    const gains: SnapshotGains | null = applySnapshot(
      message,
      performance.now(),
      this.#snapshotParts,
    );
    if (gains !== null) {
      this.#showSnapshot(message, gains);
    }
  }

  /**
   * Handles a message that tells the player of the page what goes on
   * around it, which is ignored until a server has welcomed the player.
   *
   * @param {PlayerNews} message - The message.
   */
  #receivePlayerNews(message: PlayerNews): void {
    const { record, ownPlayer, stage, story } = this.#parts;
    if (record.playerId === null) {
      return;
    }
    switch (message.type) {
      case 'speech':
        story.showSpeech(
          message.villager,
          message.line,
          ownPlayer.prediction?.step ?? 0,
          stage.map,
        );
        break;
      case 'events':
        stage.receiveEvents(message.events);
        break;
      case 'journal':
        record.noteJournal(message);
        break;
      default:
        stage.showSaid(readSaying(message));
    }
  }

  /**
   * Handles a welcome from the server.  A welcome of the protocol of the
   * page has the page keep the token it gives and start the play of its
   * player; any other has the panel tell the server is incompatible.
   *
   * @param {WelcomeMessage} message - The welcome.
   */
  #receiveWelcome(message: WelcomeMessage): void {
    const {
      translator,
      readouts,
      record,
      dayClock,
      reconnection,
      resumeTokens,
    } = this.#parts;
    const version = String(message.protocolVersion);
    if (!isCurrentWelcome(message)) {
      readouts.showServer(() =>
        translator.translate('server.incompatible', { version }),
      );
      reconnection.noticeWelcome(false);
      return;
    }
    resumeTokens.save(message.resumeToken);
    record.welcome(message.playerId);
    dayClock.start(message.day);
    readouts.showServer(() =>
      translator.translate('server.connected', { version }),
    );
    readouts.showWelcome();
    reconnection.noticeWelcome(true);
  }

  /**
   * Shows the page disconnected from the game server: it forgets its player
   * and the world, and shows the village as it does before it connects, so
   * that nothing of them is left once a server welcomes the page again,
   * even with the same player back, which the page then shows anew from
   * what the server tells, in whatever map it is in.  It keeps the token it
   * has its player back with.  The panel tells the village is full if the
   * server turned the page away for that, or else that the page is
   * disconnected, and the notice of the connection opens over the game for
   * the reason given, if any, as
   * {@link PlayControls.showNotice} tells.
   *
   * @param {NoticeReason | null} reason - Why the notice opens, or `null`
   *   for none to.
   */
  showDisconnected(reason: NoticeReason | null): void {
    const {
      translator,
      settings,
      readouts,
      record,
      ownPlayer,
      link,
      stage,
      story,
      controls,
      dayClock,
      scenes,
    } = this.#parts;
    link.forget();
    record.forget();
    stage.returnHome();
    story.forget();
    ownPlayer.forget();
    controls.closeChat();
    controls.forgetEnding();
    dayClock.reset();
    readouts.showServer(() =>
      translator.translate(
        reason === 'full' ? 'server.full' : 'server.disconnected',
      ),
    );
    controls.showBag([], PLAYER_HEALTH, 0);
    controls.showJournal([], [], []);
    this.#showDialogue(null, []);
    settings.camera.followedId = null;
    readouts.showSnapshot(null, null);
    for (const scene of Object.values(scenes)) {
      scene.showLooted([]);
    }
    if (reason !== null) {
      controls.showNotice(reason);
    }
  }

  /**
   * Shows what a snapshot from the server tells, once the page has taken
   * it in: the camera choices, the readouts of the panel, a notice of each
   * item and of the silver coins the player of the page has gained, the
   * containers looted, what the player carries, the quests it has opened
   * and what was said in them, and the dialogue it is in.
   *
   * @param {SnapshotMessage} message - The snapshot.
   * @param {SnapshotGains} gains - What the player has gained since the
   *   snapshot before.
   */
  #showSnapshot(message: SnapshotMessage, gains: SnapshotGains): void {
    const { settings, readouts, record, itemNotices, controls, scenes } =
      this.#parts;
    const ownId: number | null = record.playerId;
    settings.camera.followedId = keepFollowedPlayer(
      settings.camera.followedId,
      message.players,
    );
    readouts.showSnapshot(message.players, message.monsters);
    for (const kind of gains.items) {
      itemNotices.show(kind);
    }
    if (gains.silver > 0) {
      itemNotices.showSilver(gains.silver);
    }
    for (const scene of Object.values(scenes)) {
      scene.showLooted(message.looted);
    }
    const health: number = findOwnHealth(message, ownId);
    controls.showBag(message.inventory, health, message.silver);
    controls.showJournal(record.quests, record.journal, message.acquaintances);
    this.#showDialogue(message.dialogue, message.acquaintances);
  }

  /**
   * Shows the dialogue the player of the page is in, as the server tells,
   * with the villagers called by the names they go by once they have told
   * the player who they are.  As a dialogue opens, the bubble of any
   * villager is taken away, though not those of the players, and the
   * controls of play are held, as {@link PlayControls.showDialogue} tells.
   *
   * @param {DialogueView | null} dialogue - The dialogue, or `null` while
   *   the player is in none.
   * @param {readonly VillagerId[]} known - The villagers who have told the
   *   player who they are.
   */
  #showDialogue(
    dialogue: DialogueView | null,
    known: readonly VillagerId[],
  ): void {
    const { stage, controls } = this.#parts;
    stage.noticeAcquaintances(known);
    if (controls.showDialogue(dialogue, known)) {
      stage.hushVillagers();
    }
  }
}

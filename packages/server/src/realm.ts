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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/20
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/realm Every world the server holds at once: one of each
 *   shared map, which every player shares, and one of a private map for
 *   each player there, and the players going from one into another.
 */

import {
  HOME_MAP,
  WORLD_MAPS,
  createEventsMessage,
  createSnapshotMessage,
  createSpeechMessage,
} from '@clovervale/shared';
import type {
  EventsMessage,
  JournalMessage,
  MapId,
  MapMessage,
  PlayerState,
  QuestId,
  ServerMessage,
  StampedInput,
  WorldMap,
} from '@clovervale/shared';

import { hearChat, tellSaying } from './chat-channels.ts';
import type { ChatMessage } from './chat-channels.ts';
import type { Player, Speech } from './player.ts';
import type { ResidentFactories } from './resident.ts';
import { ToldJournals } from './told-journals.ts';
import { ToldMaps } from './told-maps.ts';
import { World } from './world.ts';
import type { Departure, WorldNews } from './world.ts';

/** A player whose peer has dropped, and the world it is to come back to. */
interface ParkedPlayer {
  /** The player, with everything it has. */
  readonly player: Player;
  /** The world it was taken out of. */
  readonly world: World;
}

/**
 * Tells whether every player shares a map, as {@link WorldMap.isShared}
 * tells.
 *
 * @param {MapId} map - The map.
 * @returns {boolean} Whether every player shares it.
 */
function isMapShared(map: MapId): boolean {
  return WORLD_MAPS[map].isShared;
}

/**
 * Every world the server holds: one world of each shared map, which every
 * player who goes there shares, and a world of its own of a private map for
 * every player who has gone there, which no other player sees.  A player
 * comes into the world of the home map, and is in exactly one world, but
 * for a player whose peer has dropped, which is in none until it is back.
 * All of them take their steps together, on one clock, so that the time of
 * day is the same in every one; the private worlds of a player whose peer
 * has dropped stand still until it is back.
 */
export class Realm {
  readonly #residents: ResidentFactories;
  readonly #drawRandom: () => number;
  /** The world of each shared map, by its map. */
  readonly #sharedWorlds: ReadonlyMap<MapId, World>;
  /** The worlds of the private maps, by their player and then their map. */
  readonly #privateWorlds = new Map<number, Map<MapId, World>>();
  /** The players whose peers have dropped, by their identifiers. */
  readonly #parked = new Map<number, ParkedPlayer>();
  /** Which map each player has been told it is in. */
  readonly #toldMaps = new ToldMaps();
  /** How much of its journal each player has been told. */
  readonly #toldJournals = new ToldJournals();
  #stepCount = 0;

  /**
   * Starts with one world of each shared map alone, without players.
   *
   * @param {ResidentFactories} residents - How each villager is placed in
   *   every world.
   * @param {() => number} [drawRandom] - Gives a random number from 0 up to
   *   but not including 1, for what the monsters do.  `Math.random` by
   *   default.
   */
  constructor(
    residents: ResidentFactories,
    drawRandom: () => number = Math.random,
  ) {
    this.#residents = residents;
    this.#drawRandom = drawRandom;
    this.#sharedWorlds = new Map(
      Object.values(WORLD_MAPS)
        .map(({ id }: WorldMap) => id)
        .filter(isMapShared)
        .map((map: MapId): [MapId, World] => [
          map,
          new World(drawRandom, residents, { map }),
        ]),
    );
  }

  /**
   * The number of simulation steps the worlds have taken.
   *
   * @returns {number} The number of steps.
   */
  get stepCount(): number {
    return this.#stepCount;
  }

  /**
   * Lets a new player into the world of the home map, as
   * {@link World.addPlayer} tells, with an appearance chosen among the
   * players of every world.
   *
   * @returns {PlayerState} The new player.
   */
  addPlayer(): PlayerState {
    const home: World = this.#findSharedWorld(HOME_MAP);
    const elsewhere: number[] = this.#listWorlds()
      .filter((world: World) => world !== home)
      .flatMap((world: World) =>
        world.listPlayers().map((player: PlayerState) => player.appearance),
      );
    return home.addPlayer(elsewhere);
  }

  /**
   * Takes a player that leaves the game out of the world it is in, with
   * whatever it carries.  It also has the villagers of every shared world
   * release it, as {@link World.removePlayer} tells.  If the player is in
   * a private world, it lets that world go, with everything in it.  A
   * player whose peer has dropped leaves the game the same way, and never
   * comes back.
   *
   * @param {number} id - The identifier of the player.
   */
  removePlayer(id: number): void {
    this.#parked.delete(id);
    this.#toldMaps.forget(id);
    this.#toldJournals.forget(id);
    for (const world of this.#sharedWorlds.values()) {
      world.removePlayer(id);
    }
    this.#privateWorlds.delete(id);
  }

  /**
   * Takes a player whose peer has dropped out of the world it is in, for it
   * to come back later, as {@link World.parkPlayer} tells: nothing in any
   * world sees it until then, and its private worlds, if it has any, stand
   * still, with everything in them, until then.  The player is told which
   * map it is in again once it is back, and its whole journal, as
   * {@link Realm.composeMessages} tells.
   *
   * @param {number} id - The identifier of the player.
   * @throws {Error} If the player is in no world.
   */
  parkPlayer(id: number): void {
    this.#toldMaps.forget(id);
    this.#toldJournals.forget(id);
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    const player: Player = world.parkPlayer(id);
    this.#parked.set(id, { player, world });
  }

  /**
   * Brings a player whose peer has dropped back for a new peer, into the
   * world it was taken out of, as {@link World.restorePlayer} tells, with a
   * private world going on from where it stood still, as
   * {@link World.skipTo} tells.
   *
   * @param {number} id - The identifier of the player.
   * @throws {Error} If the player is not away.
   */
  resumePlayer(id: number): void {
    const parked: ParkedPlayer | undefined = this.#parked.get(id);
    if (parked === undefined) {
      throw new Error(`Player ${String(id)} is not away.`);
    }
    this.#parked.delete(id);
    parked.world.skipTo(this.#stepCount);
    parked.world.restorePlayer(parked.player);
  }

  /**
   * Finds the world a player is in.
   *
   * @param {number} id - The identifier of the player.
   * @returns {World | null} The world, or `null` if the player is in none.
   */
  findWorld(id: number): World | null {
    const worlds: World[] = [
      ...(this.#privateWorlds.get(id)?.values() ?? []),
      ...this.#sharedWorlds.values(),
    ];
    return worlds.find((world: World) => world.hasPlayer(id)) ?? null;
  }

  /**
   * Finds a player the realm holds, in a world or away while its peer has
   * dropped.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Player} The player.
   * @throws {Error} If the realm does not hold the player.
   */
  findPlayer(id: number): Player {
    const player: Player | null =
      this.#parked.get(id)?.player ??
      this.findWorld(id)?.findPlayer(id) ??
      null;
    if (player === null) {
      throw new Error(`Player ${String(id)} is not held.`);
    }
    return player;
  }

  /**
   * Receives an input of a player from its peer, for the world the player
   * is in, as {@link World.receiveInput} tells.  The inputs of a player go
   * along with it from one world into another.
   *
   * @param {number} id - The identifier of the player.
   * @param {StampedInput} input - The input.
   * @returns {boolean} Whether the input was accepted.
   * @throws {Error} If the player is in no world.
   */
  receiveInput(id: number, input: StampedInput): boolean {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    return world.receiveInput(id, input);
  }

  /**
   * Has a player say what its peer sent to the players nearby in the world
   * it is in, as {@link hearChat} tells, which no player of any other world
   * hears.
   *
   * @param {number} id - The identifier of the player.
   * @param {ChatMessage} message - What its peer sent.
   * @throws {Error} If the player is in no world.
   */
  receiveChat(id: number, message: ChatMessage): void {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    hearChat(world, id, message);
  }

  /**
   * Has a player have seen the ending through, as its peer tells, in the
   * world it is in, as {@link World.noteEndingSeen} tells.
   *
   * @param {number} id - The identifier of the player.
   * @throws {Error} If the player is in no world.
   */
  noteEndingSeen(id: number): void {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    world.noteEndingSeen(id);
  }

  /**
   * Has a player know the address of the client of its new peer, in the
   * world it is in, as {@link World.notePeerAddress} tells.
   *
   * @param {number} id - The identifier of the player.
   * @param {string | null} address - The address, or `null` if it is not
   *   known.
   * @throws {Error} If the player is in no world.
   */
  notePeerAddress(id: number, address: string | null): void {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    world.notePeerAddress(id, address);
  }

  /**
   * Has a player have read a quest in its journal, as its peer tells, in
   * the world it is in, as {@link World.noteQuestRead} tells.
   *
   * @param {number} id - The identifier of the player.
   * @param {QuestId} quest - The quest.
   * @throws {Error} If the player is in no world.
   */
  noteQuestRead(id: number, quest: QuestId): void {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    world.noteQuestRead(id, quest);
  }

  /**
   * Has a player take on an appearance, as its peer asks, in the world it
   * is in, as {@link World.changeAppearance} tells, which it keeps from one
   * world into another.
   *
   * @param {number} id - The identifier of the player.
   * @param {number} appearance - The number of the appearance, from 1.
   * @throws {Error} If the player is in no world.
   */
  changeAppearance(id: number, appearance: number): void {
    const world: World | null = this.findWorld(id);
    if (world === null) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    world.changeAppearance(id, appearance);
  }

  /**
   * Moves every world one step of the simulation forward, as
   * {@link World.step} tells, and then has every player who has left a
   * world arrive in the one it goes to.
   *
   * A player who goes to a shared map arrives in the world of that map.  A
   * player who goes to a private map, such as down into the cave, arrives
   * in a fresh world of its own of that map.  When a player leaves its
   * private world, as up the rope or by dying in the cave, the realm
   * releases that world, with everything in it.  In the world it left, the
   * other players and the monsters notice only that it is gone.
   */
  step(): void {
    this.#stepCount++;
    const departures: [MapId, Departure][] = [];
    for (const world of this.#listWorlds()) {
      world.step();
      for (const departure of world.takeDepartures()) {
        departures.push([world.map, departure]);
      }
    }
    for (const [origin, departure] of departures) {
      const { player, destination, arrival, speeches } = departure;
      if (!isMapShared(origin)) {
        this.#deletePrivateWorld(player.id, origin);
      }
      if (isMapShared(destination)) {
        this.#findSharedWorld(destination).admitPlayer(
          player,
          arrival,
          speeches,
        );
        continue;
      }
      const world = new World(this.#drawRandom, this.#residents, {
        map: destination,
        step: this.#stepCount,
      });
      world.admitPlayer(player, arrival, speeches);
      const worlds: Map<MapId, World> =
        this.#privateWorlds.get(player.id) ?? new Map<MapId, World>();
      worlds.set(destination, world);
      this.#privateWorlds.set(player.id, worlds);
    }
  }

  /**
   * Lists every world that goes on: the shared worlds, by their maps, and
   * then the private worlds, by their players, but for those of a player
   * whose peer has dropped.
   *
   * @returns {World[]} The worlds.
   */
  #listWorlds(): World[] {
    return [
      ...this.#sharedWorlds.values(),
      ...[...this.#privateWorlds]
        .filter(([id]: [number, Map<MapId, World>]) => !this.#parked.has(id))
        .flatMap(([, worlds]: [number, Map<MapId, World>]) => [
          ...worlds.values(),
        ]),
    ];
  }

  /**
   * Finds the world of a shared map.
   *
   * @param {MapId} map - The map.
   * @returns {World} The world.
   * @throws {Error} If the map is not shared.
   */
  #findSharedWorld(map: MapId): World {
    const world: World | undefined = this.#sharedWorlds.get(map);
    if (world === undefined) {
      throw new Error(`Map ${map} is not shared.`);
    }
    return world;
  }

  /**
   * Lets the private world of a player of a map go, with everything in it.
   *
   * @param {number} id - The identifier of the player.
   * @param {MapId} map - The map.
   * @throws {Error} If the player has no private world.
   */
  #deletePrivateWorld(id: number, map: MapId): void {
    const worlds: Map<MapId, World> | undefined = this.#privateWorlds.get(id);
    if (worlds === undefined) {
      throw new Error(`Player ${String(id)} has no private world.`);
    }
    worlds.delete(map);
    if (worlds.size === 0) {
      this.#privateWorlds.delete(id);
    }
  }

  /**
   * Composes what every player is to be sent now, and records a snapshot
   * of every world, for the slashes to be judged on the world as a peer
   * showed it.
   *
   * Each player is sent, first, which map it is in, whenever that is a map
   * other than the one it was last told of, or than the village if it has
   * been told of none since it came in or was last taken out of its world;
   * then a snapshot of the world it is in, with every player and monster to
   * be seen there, what there is to pick there and, in its private world,
   * which of the chests and barrels it has looted, and with what that
   * player alone is told of itself: what it carries, its silver coins, the
   * dialogue it is in, the villagers who have told it who they are, how far
   * it has gotten with the quests, and whether it has reached the end of
   * the story and seen the ending through; then its journal, only of the
   * quests it has opened, as {@link ToldJournals.tell} tells: the whole
   * journal the first time since it came in or was last taken out of its
   * world, and after that the entries added to it since, if any, each
   * once; then what the villagers have said to it in passing since the
   * last snapshots, each once; then what the players have said within its
   * hearing since, each once; and then the events that have happened in
   * that world since the last snapshots, if any have, so that each player
   * hears of each event of the world it is in once.  A player is told
   * nothing of any other world.
   *
   * @returns {Map<number, ServerMessage[]>} The messages, by the identifier
   *   of the player, for every player in a world.
   */
  composeMessages(): Map<number, ServerMessage[]> {
    const composed = new Map<number, ServerMessage[]>();
    for (const world of this.#listWorlds()) {
      world.recordSnapshot();
      this.#composeWorldMessages(world.map, world.takeNews(), composed);
    }
    return composed;
  }

  /**
   * Composes the messages the players of a world are to be sent from what
   * they are to be told.
   *
   * @param {MapId} map - The map of the world.
   * @param {WorldNews} news - What the players of the world are to be told.
   * @param {Map<number, ServerMessage[]>} composed - The messages composed
   *   so far, by the identifier of the player, to which those of the
   *   players of the world are added.
   */
  #composeWorldMessages(
    map: MapId,
    { players, monsters, items, events, news }: WorldNews,
    composed: Map<number, ServerMessage[]>,
  ): void {
    const eventsMessage: EventsMessage | null =
      events.length === 0 ? null : createEventsMessage(events);
    for (const { id, view, speeches, sayings, journal } of news) {
      const notice: MapMessage | null = this.#toldMaps.tell(id, map);
      const told: JournalMessage | null = this.#toldJournals.tell(
        id,
        view.quests,
        journal,
      );
      const messages: ServerMessage[] = [
        ...(notice === null ? [] : [notice]),
        createSnapshotMessage({
          step: this.#stepCount,
          players,
          monsters,
          world: items,
          view,
        }),
        ...(told === null ? [] : [told]),
        ...speeches.map(({ villager, line }: Speech) =>
          createSpeechMessage(villager, line),
        ),
        ...sayings.map(tellSaying),
      ];
      if (eventsMessage !== null) {
        messages.push(eventsMessage);
      }
      composed.set(id, messages);
    }
  }
}

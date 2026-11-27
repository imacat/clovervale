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
  GameEvent,
  MapId,
  MonsterState,
  PlayerState,
  PrivateView,
  ServerMessage,
  StampedInput,
  WorldItems,
  WorldMap,
} from '@clovervale/shared';

import { hearChat, tellSaying } from './chat-channels.ts';
import type { ChatMessage } from './chat-channels.ts';
import { describePlayer } from './player.ts';
import type { Player, Saying, Speech } from './player.ts';
import type { ResidentFactories } from './resident.ts';
import { World } from './world.ts';
import type { Departure } from './world.ts';

/** What a player alone is to be told now, taken from its world. */
interface PlayerNews {
  /** The identifier of the player. */
  readonly id: number;
  /** What the player alone is told of itself. */
  readonly view: PrivateView;
  /** What the villagers have said to it in passing, in order. */
  readonly speeches: readonly Speech[];
  /** What the players have said within its hearing, in order. */
  readonly sayings: readonly Saying[];
}

/** What the players of a world are to be told now, taken from it. */
interface WorldNews {
  /** The players to be seen in the world. */
  readonly players: PlayerState[];
  /** The monsters to be seen in the world. */
  readonly monsters: MonsterState[];
  /** What there is to pick in the world. */
  readonly items: WorldItems;
  /** The events that have happened in the world, in order. */
  readonly events: readonly GameEvent[];
  /** What each player alone is to be told, in the order they came in. */
  readonly news: readonly PlayerNews[];
}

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
  readonly #isShared: (map: MapId) => boolean;
  /** The world of each shared map, by its map. */
  readonly #sharedWorlds: ReadonlyMap<MapId, World>;
  /** The worlds of the private maps, by their player and then their map. */
  readonly #privateWorlds = new Map<number, Map<MapId, World>>();
  /** The players whose peers have dropped, by their identifiers. */
  readonly #parked = new Map<number, ParkedPlayer>();
  #stepCount = 0;

  /**
   * Starts with one world of each shared map alone, without players.
   *
   * @param {ResidentFactories} residents - How each villager is placed in
   *   every world.
   * @param {() => number} [drawRandom] - Gives a random number from 0 up to
   *   but not including 1, for what the monsters do.  `Math.random` by
   *   default.
   * @param {(map: MapId) => boolean} [isShared] - Tells whether every
   *   player shares a map, rather than every player who goes there having
   *   one of its own; the home map must be shared.  As
   *   {@link WorldMap.isShared} tells by default.
   */
  constructor(
    residents: ResidentFactories,
    drawRandom: () => number = Math.random,
    isShared: (map: MapId) => boolean = isMapShared,
  ) {
    this.#residents = residents;
    this.#drawRandom = drawRandom;
    this.#isShared = isShared;
    this.#sharedWorlds = new Map(
      Object.values(WORLD_MAPS)
        .map(({ id }: WorldMap) => id)
        .filter(isShared)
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
   * whatever it carries, has the villagers of every shared world let go of
   * it, as {@link World.removePlayer} tells, and lets its private world go,
   * with everything in it, if it is in one.  A player whose peer has
   * dropped leaves the game the same way, and never comes back.
   *
   * @param {number} id - The identifier of the player.
   */
  removePlayer(id: number): void {
    this.#parked.delete(id);
    for (const world of this.#sharedWorlds.values()) {
      world.removePlayer(id);
    }
    this.#privateWorlds.delete(id);
  }

  /**
   * Takes a player whose peer has dropped out of the world it is in, if it
   * is in one, for it to come back later, as {@link World.parkPlayer}
   * tells: nothing in any world sees it until then, and its private worlds,
   * if it has any, stand still, with everything in them, until then.
   *
   * @param {number} id - The identifier of the player.
   */
  parkPlayer(id: number): void {
    const world: World | null = this.findWorld(id);
    const player: Player | null = world?.parkPlayer(id) ?? null;
    if (world !== null && player !== null) {
      this.#parked.set(id, { player, world });
    }
  }

  /**
   * Brings a player whose peer has dropped back for a new peer, into the
   * world it was taken out of, as {@link World.restorePlayer} tells, with a
   * private world going on from where it stood still, as
   * {@link World.skipTo} tells.
   *
   * @param {number} id - The identifier of the player.
   * @returns {PlayerState | null} The player, back, or `null` if no player
   *   of the identifier is away.
   */
  resumePlayer(id: number): PlayerState | null {
    const parked: ParkedPlayer | undefined = this.#parked.get(id);
    if (parked === undefined) {
      return null;
    }
    this.#parked.delete(id);
    parked.world.skipTo(this.#stepCount);
    parked.world.restorePlayer(parked.player);
    return describePlayer(parked.player);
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
   * Receives an input of a player from its peer, for the world the player
   * is in, as {@link World.receiveInput} tells.  The inputs of a player go
   * along with it from one world into another.
   *
   * @param {number} id - The identifier of the player.
   * @param {StampedInput} input - The input.
   * @returns {boolean} Whether the input was accepted.
   */
  receiveInput(id: number, input: StampedInput): boolean {
    return this.findWorld(id)?.receiveInput(id, input) ?? false;
  }

  /**
   * Has a player say what its peer sent to the players nearby in the world
   * it is in, as {@link hearChat} tells, which no player of any other world
   * hears.
   *
   * @param {number} id - The identifier of the player.
   * @param {ChatMessage} message - What its peer sent.
   */
  receiveChat(id: number, message: ChatMessage): void {
    const world: World | null = this.findWorld(id);
    if (world !== null) {
      hearChat(world, id, message);
    }
  }

  /**
   * Has a player have seen the ending through, as its peer tells, in the
   * world it is in, as {@link World.noteEndingSeen} tells.
   *
   * @param {number} id - The identifier of the player.
   */
  noteEndingSeen(id: number): void {
    this.findWorld(id)?.noteEndingSeen(id);
  }

  /**
   * Moves every world one step of the simulation forward, as
   * {@link World.step} tells, and then has every player who has left a
   * world arrive in the one it goes to.
   *
   * A player who goes to a shared map arrives in the world of that map,
   * and a player who goes to a private map, such as down into the cave,
   * arrives in a fresh world of its own of that map.  A player who leaves
   * its private world, as up the rope or by dying in the cave, has it let
   * go.  The other players and the monsters of the world it left take no
   * notice of its going but that it is gone.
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
    for (const [origin, { player, destination, arrival }] of departures) {
      if (!this.#isShared(origin)) {
        this.#deletePrivateWorld(player.id, origin);
      }
      if (this.#isShared(destination)) {
        this.#findSharedWorld(destination).admitPlayer(player, arrival);
        continue;
      }
      const world = new World(this.#drawRandom, this.#residents, {
        map: destination,
        step: this.#stepCount,
      });
      world.admitPlayer(player, arrival);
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
   */
  #deletePrivateWorld(id: number, map: MapId): void {
    const worlds: Map<MapId, World> | undefined = this.#privateWorlds.get(id);
    worlds?.delete(map);
    if (worlds?.size === 0) {
      this.#privateWorlds.delete(id);
    }
  }

  /**
   * Composes what every player is to be sent now, and records a snapshot
   * of every world, for the slashes to be judged on the world as a peer
   * showed it.
   *
   * Each player is sent, first, a snapshot of the world it is in, with
   * every player and monster to be seen there, what there is to pick there
   * and, in its private world, which of the chests and barrels it has
   * looted, and
   * with what that player alone is told of itself: what it carries, its
   * silver coins, the dialogue it is in, the villagers who have told it who
   * they are, how far it has gotten with the quests, and whether it has
   * reached the end of the story and seen the ending through; then what the
   * villagers have said to it in passing since the last snapshots, each
   * once; then what the players have said within its hearing since, each
   * once; and then the events that have happened in that world since the
   * last snapshots, if any have, so that each player hears of each event of
   * the world it is in once.  A player is told nothing of any other world.
   *
   * @returns {Map<number, ServerMessage[]>} The messages, by the identifier
   *   of the player, for every player in a world.
   */
  composeMessages(): Map<number, ServerMessage[]> {
    const worlds: World[] = this.#listWorlds();
    this.#recordSnapshots(worlds);
    return this.#buildMessages(
      worlds.map((world: World) => this.#takeNews(world)),
    );
  }

  /**
   * Records a snapshot of every world, as a snapshot taken now tells it.
   *
   * @param {readonly World[]} worlds - The worlds.
   */
  #recordSnapshots(worlds: readonly World[]): void {
    for (const world of worlds) {
      world.recordSnapshot();
    }
  }

  /**
   * Takes what the players of a world are to be told now, each thing that
   * is to be told once taken only once.
   *
   * @param {World} world - The world.
   * @returns {WorldNews} What they are to be told.
   */
  #takeNews(world: World): WorldNews {
    const players: PlayerState[] = world.listPlayers();
    return {
      players,
      monsters: world.listMonsters(),
      items: world.describeItems(),
      events: world.takeEvents(),
      news: players.flatMap(({ id }: PlayerState): PlayerNews[] => {
        const view: PrivateView | null = world.describePrivateView(id);
        return view === null
          ? []
          : [
              {
                id,
                view,
                speeches: world.takeSpeeches(id),
                sayings: world.takeSayings(id),
              },
            ];
      }),
    };
  }

  /**
   * Builds the messages every player is to be sent from what it is to be
   * told.
   *
   * @param {readonly WorldNews[]} worlds - What the players of each world
   *   are to be told.
   * @returns {Map<number, ServerMessage[]>} The messages, by the identifier
   *   of the player.
   */
  #buildMessages(
    worlds: readonly WorldNews[],
  ): Map<number, ServerMessage[]> {
    const composed = new Map<number, ServerMessage[]>();
    for (const { players, monsters, items, events, news } of worlds) {
      const eventsMessage: EventsMessage | null =
        events.length === 0 ? null : createEventsMessage(events);
      for (const { id, view, speeches, sayings } of news) {
        const messages: ServerMessage[] = [
          createSnapshotMessage({
            step: this.#stepCount,
            players,
            monsters,
            world: items,
            view,
          }),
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
    return composed;
  }
}

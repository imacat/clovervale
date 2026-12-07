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
 * @module server/world A world the server simulates, in one map, with its
 *   players, its monsters, its items and its containers.
 */

import { setMaxListeners } from 'node:events';

import {
  FOUNTAIN_HEALING,
  HOME_MAP,
  SPAWN_YAW,
  VILLAGERS,
  WORLD_MAPS,
  areMonstersPaused,
  assertNever,
  canInteract,
  canUseItem,
  cleanSayText,
  findInteractable,
  findItemKind,
  isPhraseCode,
} from '@clovervale/shared';
import type {
  GameEvent,
  Interactable,
  InteractionInput,
  ItemKind,
  ItemKindId,
  JournalEntry,
  MapId,
  MonsterAttitude,
  MonsterState,
  PlayerMotion,
  PlayerState,
  Pose,
  PrivateView,
  QuestId,
  StampedInput,
  Villager,
  VillagerId,
  WorldItems,
} from '@clovervale/shared';

import type { Strike, Target } from './combatants.ts';
import { ItemKeeper } from './item-keeper.ts';
import { MONSTER_SPAWNS, Monster } from './monster.ts';
import type { MonsterSpawn, Quarry } from './monster.ts';
import { Outbox } from './outbox.ts';
import { describePlayer } from './player.ts';
import type { Dialogue, Player, Saying, Speech } from './player.ts';
import type { QuestWorld } from './quest-book.ts';
import { Referee } from './referee.ts';
import type { Slasher } from './referee.ts';
import type {
  RequestTaker,
  Resident,
  ResidentFactories,
  ResidentView,
  ResidentWorld,
} from './resident.ts';
import { Roster } from './roster.ts';
import { SlashHistory } from './slash-history.ts';
import { MapEntryEvent } from './story.ts';
import { Talks, describeDialogue } from './talks.ts';

/** A player that has left a world for a world of another map. */
export interface Departure {
  /** The player. */
  readonly player: Player;
  /** The map of the world it is to go into. */
  readonly destination: MapId;
  /**
   * Where it is to stand there, and which way it is to face, or `null` for
   * a spawn point on the plaza of the village.
   */
  readonly arrival: Pose | null;
  /**
   * What the villagers of the world it left said to it in passing, or
   * within its hearing, that it has not been told yet, in order.
   */
  readonly speeches: readonly Speech[];
}

/** Where a player leaves a world for, at the step it leaves. */
type Trip = Omit<Departure, 'speeches'>;

/** What a player alone is to be told now, taken from its world. */
export interface PlayerNews {
  /** The identifier of the player. */
  readonly id: number;
  /** What the player alone is told of itself. */
  readonly view: PrivateView;
  /** What the villagers have said to it in passing, in order. */
  readonly speeches: readonly Speech[];
  /** What the players have said within its hearing, in order. */
  readonly sayings: readonly Saying[];
  /**
   * The whole journal of the player, as the book of its quests,
   * {@link Player.book}, keeps it.
   */
  readonly journal: readonly JournalEntry[];
}

/** What the players of a world are to be told now, taken from it. */
export interface WorldNews {
  /** The players to be seen in the world. */
  readonly players: readonly PlayerState[];
  /** The monsters to be seen in the world. */
  readonly monsters: readonly MonsterState[];
  /** What there is to pick in the world. */
  readonly items: WorldItems;
  /** The events that have happened in the world, in order. */
  readonly events: readonly GameEvent[];
  /** What each player alone is to be told, in the order they came in. */
  readonly news: readonly PlayerNews[];
}

/** The map a world is of, the step it starts at, and its monsters. */
export interface WorldOptions {
  /** The map of the world, the village by default. */
  readonly map?: MapId;
  /**
   * The monsters of the world, numbered from 1 in this order, those
   * {@link MONSTER_SPAWNS} tells of its map by default.
   */
  readonly monsters?: readonly MonsterSpawn[];
  /**
   * The number of simulation steps the server has taken when the world
   * starts, which the world goes on counting from, 0 by default.
   */
  readonly step?: number;
  /**
   * Gives a random number from 0 up to but not including 1, for how new
   * players look, `Math.random` by default.
   */
  readonly drawAppearance?: () => number;
}

/** A player as it has moved at a step, before anything else comes of it. */
interface MovedPlayer {
  /** The player. */
  readonly player: Player;
  /** The inputs of the player that came into effect at the step. */
  readonly applied: readonly StampedInput[];
  /** The motion of the player before the step. */
  readonly before: PlayerMotion;
  /** The motion of the player after the step. */
  readonly after: PlayerMotion;
  /** Whether the player was held in place for a dialogue at the step. */
  readonly isHeld: boolean;
}

/** The villagers of a world. */
interface Cast {
  /** The villagers, in the order they are told. */
  readonly residents: readonly Resident[];
  /**
   * The villagers who deal with the players the quests ask them to, by
   * their identifiers.
   */
  readonly requestTakers: ReadonlyMap<VillagerId, RequestTaker>;
}

/** A monster to be seen in a world, as it is now. */
interface SeenMonster {
  /** The monster as it is to be seen. */
  readonly state: MonsterState;
  /** The monster as the slashes of the players strike it. */
  readonly target: Target;
}

/** What comes of a step of a player for the rest of the world. */
interface PlayerTurn {
  /** The player. */
  readonly player: Player;
  /** The slash of the player that starts at the step, or `null` if none. */
  readonly slasher: Slasher | null;
  /** Whether the player leaves the world at the step. */
  readonly isLeaving: boolean;
}

/**
 * A world the server simulates, in one map: the village, with its wild
 * dog and its clover, or a cave, with its two wild dogs and its chests and
 * barrels full, and in either, the villagers of its map, each placed in it
 * as it is told to be, as a {@link Resident} that goes about its business
 * at every step.
 *
 * Whenever a player comes into the world, the world takes the quests of
 * the player in, as the book of its quests, {@link Player.book}, tells,
 * and then tells its listeners of it, as a {@link MapEntryEvent}; whenever
 * a player leaves the world, the world takes its quests out.
 */
export class World extends EventTarget implements QuestWorld {
  readonly #map: MapId;
  readonly #roster: Roster;
  readonly #monsters: readonly Monster[];
  /** The villagers of the map of the world, in the order they are told. */
  readonly #residents: readonly Resident[];
  /** The villagers who deal with the players the quests ask them to. */
  readonly #requestTakers: ReadonlyMap<VillagerId, RequestTaker>;
  readonly #items: ItemKeeper;
  /** What the players of the world are still to be told. */
  readonly #outbox = new Outbox();
  readonly #talks: Talks;
  readonly #history = new SlashHistory();
  readonly #referee: Referee;
  #stepCount: number;
  #trips: Trip[] = [];

  /**
   * Starts a world without players and with nothing on the ground, with
   * every monster idling at its home at full health, and with every
   * villager of its map placed in it as its factory places it: in the
   * village, with a four-leaf clover in every patch of clover, and in a
   * cave, with every chest and barrel holding what it holds.
   *
   * @param {() => number} drawRandom - Gives a random number from 0 up to
   *   but not including 1, for what the monsters and the villagers do and
   *   say.
   * @param {ResidentFactories} residents - How each villager is placed in
   *   the world.
   * @param {WorldOptions} [options] - The map of the world, the step it
   *   starts at, its monsters, and how new players look.
   */
  constructor(
    drawRandom: () => number,
    residents: ResidentFactories,
    {
      map = HOME_MAP,
      step = 0,
      monsters,
      drawAppearance = Math.random,
    }: WorldOptions = {},
  ) {
    super();
    // Each player of the world listens to it.
    setMaxListeners(0, this);
    const getStep = (): number => this.#stepCount;
    this.#map = map;
    this.#stepCount = step;
    this.#roster = new Roster(getStep, drawAppearance);
    this.#monsters = (monsters ?? MONSTER_SPAWNS[map]).map(
      (spawn: MonsterSpawn, index: number) =>
        new Monster(index + 1, map, spawn, drawRandom),
    );
    this.#items = new ItemKeeper(map, getStep);
    this.#talks = new Talks(
      this.#items,
      this.#outbox,
      drawRandom,
      (id: VillagerId) => this.findResident(id),
    );
    const cast: Cast = createResidents(
      map,
      this.#monsters.length,
      {
        roster: this.#roster,
        talks: this.#talks,
        items: this.#items,
        outbox: this.#outbox,
        getStep,
      },
      residents,
    );
    this.#residents = cast.residents;
    this.#requestTakers = cast.requestTakers;
    // What the slashes of the players can strike: the monsters, and the
    // villagers who fight as monsters after them, as Martha does in the
    // village.
    const targets: readonly Target[] = [
      ...this.#monsters,
      ...this.#residents.flatMap((resident: Resident) =>
        resident.target === null ? [] : [resident.target],
      ),
    ];
    this.#referee = new Referee({
      targets,
      history: this.#history,
      items: this.#items,
      drawRandom,
      getStep,
    });
  }

  /**
   * The map of the world.
   *
   * @returns {MapId} The map.
   */
  get map(): MapId {
    return this.#map;
  }

  /**
   * Lets a new player into the world.
   *
   * The player gets an identifier no player of the world has had before,
   * the appearance the fewest players have, here and elsewhere (one of
   * them at random if several tie), and a place on the plaza clear of
   * the obstacles and, while there is room, of everyone else, where it
   * idles facing the fountain, at full health, carrying nothing and with
   * no silver coins, in no dialogue, told by no villager who it is, and on
   * no quest.
   *
   * @param {readonly number[]} elsewhere - The appearances of the players
   *   in other worlds.
   * @returns {PlayerState} The new player.
   */
  addPlayer(elsewhere: readonly number[]): PlayerState {
    const player: Player = this.#roster.create(elsewhere);
    this.#enter(player, null);
    return describePlayer(player);
  }

  /**
   * Takes a player that leaves the game out of the world, if it is in it,
   * with whatever it carries, and its quests with it.  Either way, it has
   * every villager of the world release it, as {@link Resident.forget}
   * tells.  Nothing that was said to it, or within its hearing, in the
   * world is told to it anymore.
   *
   * @param {number} id - The identifier of the player.
   */
  removePlayer(id: number): void {
    this.#roster.find(id)?.book.leave();
    this.#roster.remove(id);
    this.#outbox.forget(id);
    for (const resident of this.#residents) {
      resident.forget(id);
    }
  }

  /**
   * Takes a player whose peer has dropped out of the world, for it to come
   * back later as {@link World.restorePlayer} tells.  It
   * leaves the dialogue it is in, if any, and nothing comes of the line it
   * has not answered, but the player keeps the dialogue, as
   * {@link Player.pauseDialogue} tells.  Its quests are taken out of the
   * world with it, which takes back what they asked of the villagers there,
   * but the villagers do not release it.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Player} The player, with everything it has.
   * @throws {Error} If the player is not in the world.
   */
  parkPlayer(id: number): Player {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    player.pauseDialogue();
    player.book.leave();
    this.#roster.remove(id);
    return player;
  }

  /**
   * Brings back into the world a player taken out of it by
   * {@link World.parkPlayer}, for a new peer, with everything it had.  It
   * stands where it stood and goes on with what it was doing.  It wants
   * neither to move nor to interact until the new peer tells it otherwise,
   * and takes the inputs of the new peer from the first on.  The inputs of
   * the peer before that never come into effect.  It is told nothing more
   * of what was said within its hearing before it was taken out.  Its
   * quests are taken into the world as for a player that arrives where it
   * stands, so that each asks the villager of the world it asks of what the
   * player needs, as the book of its quests, {@link Player.book}, tells.
   * Then the villager of the world the player keeps a talk with, as
   * {@link Player.keptTalk} tells, if any, goes on with it as it sees fit,
   * as {@link Resident.resumeTalk} tells.
   *
   * @param {Player} player - The player, as it was taken out.
   */
  restorePlayer(player: Player): void {
    player.mover.forgetInputs();
    this.#outbox.takeSayings(player.id);
    this.#roster.restore(player);
    const { x, z, yaw } = player.mover.motion;
    this.#enter(player, { x, z, yaw });
    const kept: Dialogue | null = player.keptTalk;
    if (kept !== null) {
      this.findResident(kept.villager)?.resumeTalk(player);
    }
  }

  /**
   * Has a world that has stood still go on from a later step, as if no
   * time had passed in it: everything that was to come about in it comes
   * about as many steps later as it skips.
   *
   * @param {number} step - The number of simulation steps the server has
   *   taken, which the world goes on counting from; a step the world has
   *   already reached changes nothing.
   */
  skipTo(step: number): void {
    if (step <= this.#stepCount) {
      return;
    }
    this.#items.postpone(step - this.#stepCount);
    this.#stepCount = step;
  }

  /**
   * Brings a player from another world into this one.  It keeps its health,
   * what it carries, its silver coins, and the villagers who have told it
   * who they are.  It also keeps how far it has gotten with the quests,
   * whether it has reached the end of the story, and the inputs of its peer
   * still to come.  It stops whatever it was doing and idles where it
   * arrives, but still wants to move the way it did.  It is told nothing
   * more of what was said within its hearing in the world it left.  It is
   * still told what the villagers there said to it in passing, or within
   * its hearing, that it has not been told yet, before anything said to it
   * here.
   *
   * @param {Player} player - The player, as it left the other world.
   * @param {Pose | null} arrival - Where it is to stand, and which way it
   *   is to face, or `null` for where a new player would, facing the
   *   fountain.
   * @param {readonly Speech[]} speeches - What the villagers of the world
   *   it left said to it that it has not been told yet, in order.
   */
  admitPlayer(
    player: Player,
    arrival: Pose | null,
    speeches: readonly Speech[],
  ): void {
    this.#outbox.takeSayings(player.id);
    for (const speech of speeches) {
      this.#outbox.addSpeech(player.id, speech);
    }
    this.#roster.admit(player, arrival);
    this.#enter(player, arrival);
  }

  /**
   * Takes the players that have left the world for a world of another map
   * since they were last taken.
   *
   * @returns {Departure[]} The players, each taken only once, with where
   *   they are to go and what the villagers of the world said to them that
   *   they have not been told yet.  Nothing that was said to them, or
   *   within their hearing, in the world is told to them here anymore.
   */
  takeDepartures(): Departure[] {
    const departures: Departure[] = this.#trips.map(
      (trip: Trip): Departure => ({
        ...trip,
        speeches: this.#outbox.takeSpeeches(trip.player.id),
      }),
    );
    for (const { player } of this.#trips) {
      this.#outbox.forget(player.id);
    }
    this.#trips = [];
    return departures;
  }

  /**
   * Receives an input of a player from its peer.
   *
   * A move changes the way the player wants to move.  An interaction makes
   * it slash, drink from the fountain or talk to a villager, as the rules
   * tell from where it stands and which way it faces then.  An interaction
   * does nothing while the player is dead or doing any of them already.  A
   * pick, a put-down or a use changes what the player carries, and a reply
   * the dialogue it is in, as a step of the world tells.  Any input shows
   * from the step at which it comes into effect: no sooner than the next
   * one, and no sooner than the player has taken as many steps since its
   * previous input came into effect as the input tells.
   *
   * @param {number} id - The identifier of the player.
   * @param {StampedInput} input - The input.
   * @returns {boolean} Whether the input was accepted.  It is refused if
   *   the number of the input is no higher than that of the input before
   *   it.  It is also refused while too many inputs of the player are
   *   waiting to come into effect.
   * @throws {Error} If the player is not in the world.
   */
  receiveInput(id: number, input: StampedInput): boolean {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    return player.mover.receiveInput(input);
  }

  /**
   * Moves the world one step of the simulation forward.
   *
   * First, every villager of the world goes about its business, as
   * {@link Resident.startStep} tells, before any player moves or picks at
   * the step, and with the players as they stand before the step.  Every
   * living player in the way of a villager who pushes the players aside, as
   * {@link Villager.pusher} tells, is pushed aside.
   *
   * A player that slashes, drinks from the fountain or talks to a villager
   * stands still, without turning, for as long as that lasts.  Any other
   * player that wants to move walks that way, facing it, and idles
   * otherwise, on the ground of the map of the world; a villager who pushes
   * the players aside stands in its way as the obstacles do.  Each monster
   * goes about its business, as the numbers of its kind tell, and pays the
   * villagers no heed.
   *
   * A drink that starts at the step gives the player back
   * {@link FOUNTAIN_HEALING} health at once, or as much as it lacks of its
   * full health if that is less, which is an event unless it is none.  A
   * drink is never judged on the world as its peer showed it, so the time
   * its interaction names, if any, does not matter.  A talk is never judged
   * either.  An interaction slashes rather than talks while a living
   * monster, as it was before the step, is in front of the player and
   * within the reach of its slash.  A talk that starts at the step to a
   * villager opens as {@link Talks.start} tells, and a reply that comes
   * into effect at the step, while the player is in a dialogue, is
   * answered as {@link Talks.answer} tells; the effects of a line take
   * place as the player answers it, or at once for a line said in passing,
   * as {@link Talks} tells.  A player that dies leaves its dialogue, and
   * nothing comes of the line it has not answered.  A player in a dialogue
   * at the start of a step is held in place at the step, picks nothing,
   * neither puts down nor uses an item, and does not travel.
   * The monsters of a cave whose player is in a dialogue do nothing at all
   * at the step.  The village is never held still for a dialogue.
   *
   * Every villager of the world then goes about its business again, as
   * {@link Resident.finishStep} tells, with every player of the world as it
   * stands after the step.
   *
   * Then the strikes are judged, as {@link Referee} tells.  A slash that
   * starts at the step is judged as {@link Referee.judgeSlash} tells, on
   * the world as the snapshots recorded told it.  The world after the step
   * counts as one more of them, and the player itself is taken where it
   * stands after the step.  A strike of a living monster hits every player
   * alive in front of it and within its reach after the step, for as much
   * damage as the bite of its kind does.  A strike of a villager hits only
   * those of the players it strikes at that it can strike then, as
   * {@link Referee.letStrike} tells, before the monsters strike; a player
   * killed by one strike is not hit by another.  The players cannot hurt
   * each other.  Every hit is an event, which names the monster by its
   * identifier.
   *
   * A player with no health left dies, and lies where it fell for a while.
   * It neither moves, turns, interacts, picks nor puts down, and is neither
   * hurt nor chased by the monsters, though its inputs still change the way
   * it wants to move.  Then it comes back at a spawn point, at full health,
   * idling but wanting to move the way it does by then, and carrying what
   * it carried, with its silver coins: in the village, at once, and from a
   * cave, by leaving it for the village.
   *
   * A travel that comes into effect at the step, while the player could
   * start to interact, takes the player out of the world, if
   * {@link findInteractable} finds a way within its reach from where it
   * stands after the step, with the monsters as they were before the step,
   * for a travel to use: it
   * leaves for a world of the map the way leads into, to arrive where the
   * way leads.  A player that leaves is neither struck nor judged at the
   * step.
   *
   * A pick that comes into effect at the step, while the player could start
   * to interact, gets the player what {@link findInteractable} finds within
   * its reach for a pick to use, as {@link ItemKeeper.pick} tells.  The
   * search starts from where the player stands after the step, with the
   * monsters as they were before the step.  The picks are judged player by
   * player, in the order the players came in.  Of two players who pick the
   * same thing at the same step, the one who came in first gets it, and the
   * other gets nothing.  A put-down that comes into effect at the step,
   * while the player is alive, takes the item out of the slot of the
   * inventory of the player it names.  It lays the item on the ground where
   * the player stands after the step, as {@link ItemKeeper.drop} tells.  A
   * put-down that names an empty slot, or one the inventory does not have,
   * does nothing.  A use that comes into effect at the step, while the
   * player is alive and lacks health, uses up the item in the slot it
   * names, if that item can be used: the item is taken out of the
   * inventory, the items after it closing up, and the player gets back the
   * health of its kind at once, or as much as it lacks of its full health
   * if that is less, which is an event.  A use that names an empty slot,
   * one the inventory does not have, or an item that cannot be used, or
   * that comes at full health, does nothing, and the item stays where it
   * is.  Picking, putting down and using neither move the player nor change
   * what it is doing.
   */
  step(): void {
    this.#stepCount++;
    this.#items.removeExpired();
    for (const resident of this.#residents) {
      resident.startStep();
    }
    const monsters: MonsterState[] = this.listMonsters();
    const turns: PlayerTurn[] = this.#roster
      .list()
      .map((player: Player) => this.#stepPlayer(player, monsters));
    this.#letLeave(turns);
    const living: Player[] = this.#roster
      .list()
      .filter((player: Player) => player.isAlive);
    const bites: Strike[] = this.#stepMonsters(living);
    const thrusts: Strike[] = this.#residents.flatMap((resident: Resident) =>
      resident.finishStep(),
    );
    this.#judgeSlashes(turns);
    this.#referee.letStrike([...thrusts, ...bites]);
  }

  /**
   * Takes what the players of the world are to be told now, each thing that
   * is to be told once taken only once.
   *
   * @returns {WorldNews} Every player in the world and every monster that
   *   is to be seen, as {@link World.listPlayers} and
   *   {@link World.listMonsters} tell, and what there is to pick, as
   *   {@link World.describeItems} tells.  Then come the events that have
   *   happened since the news was last taken, in the order they happened.
   *   For each player, in the order they came in, it also holds what the
   *   player alone is told of itself, as {@link PrivateView} tells; what
   *   the villagers have said to it in passing, or within its hearing, and
   *   what was said within its hearing, since the news was last taken, each
   *   in the order it was said; and its whole journal.
   */
  takeNews(): WorldNews {
    return {
      players: this.listPlayers(),
      monsters: this.listMonsters(),
      items: this.describeItems(),
      events: this.#referee.takeEvents(),
      news: this.#roster.list().map((player: Player): PlayerNews => ({
        id: player.id,
        view: this.#describeView(player),
        speeches: this.#outbox.takeSpeeches(player.id),
        sayings: this.#outbox.takeSayings(player.id),
        journal: player.book.journal,
      })),
    };
  }

  /**
   * Records the monsters as a snapshot taken now tells them, for the slashes
   * to be judged on the world as a peer showed it, as
   * {@link SlashHistory.record} tells.
   */
  recordSnapshot(): void {
    this.#history.record(this.#stepCount, this.listMonsters());
  }

  /**
   * Describes what only a player of the world itself is to be told of
   * itself, as it is now.
   *
   * @param {Player} player - The player.
   * @returns {PrivateView} How far the player has gotten with the inputs of
   *   its peer, how its latest slash was judged, or `null` before its
   *   first, what it carries, in the order of the slots, its silver coins,
   *   the dialogue it is in as it stands, or `null` if none, the villagers
   *   who have told it who they are, in the order they did, the stage of
   *   each quest it has taken on and whether it has read it, whether it has
   *   reached the end of the story, whether it has seen the ending through,
   *   and how each monster to be seen stands toward it, in the order
   *   {@link World.listMonsters} tells them.
   */
  #describeView(player: Player): PrivateView {
    return {
      own: player.mover.progress,
      slash: player.lastSlash,
      inventory: [...player.inventory],
      silver: player.silver,
      dialogue:
        player.dialogue === null ? null : describeDialogue(player.dialogue),
      acquaintances: [...player.acquaintances],
      quests: [...player.quests],
      isEndingReached: player.isEndingReached,
      isEndingSeen: player.isEndingSeen,
      attitudes: this.#listSeen().map(
        ({ target }: SeenMonster): MonsterAttitude =>
          target.describeAttitude(player.id),
      ),
    };
  }

  /**
   * Has a player have seen the ending through, as its peer tells once its
   * player has closed the scroll of the ending, if the player has reached
   * the end of the story; otherwise nothing changes.
   *
   * @param {number} id - The identifier of the player.
   * @throws {Error} If the player is not in the world.
   */
  noteEndingSeen(id: number): void {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    player.seeEnding();
  }

  /**
   * Has a player know the address of the client of its new peer.
   *
   * @param {number} id - The identifier of the player.
   * @param {string | null} address - The address, or `null` if it is not
   *   known.
   * @throws {Error} If the player is not in the world.
   */
  notePeerAddress(id: number, address: string | null): void {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    player.peerAddress = address;
  }

  /**
   * Has a player have read a quest in its journal, as its peer tells, if
   * the player has opened the quest, which stays read for good; otherwise
   * nothing changes.
   *
   * @param {number} id - The identifier of the player.
   * @param {QuestId} quest - The quest.
   * @throws {Error} If the player is not in the world.
   */
  noteQuestRead(id: number, quest: QuestId): void {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    player.book.markRead(quest);
  }

  /**
   * Has a player take on the appearance its peer asks for.  Every player
   * of the world sees it with that appearance from then on, whether another
   * player has it or not.
   *
   * @param {number} id - The identifier of the player.
   * @param {number} appearance - The number of the appearance, from 1.
   * @throws {Error} If the player is not in the world.
   */
  changeAppearance(id: number, appearance: number): void {
    const player: Player | undefined = this.#roster.find(id);
    if (player === undefined) {
      throw new Error(`Player ${String(id)} is not in the world.`);
    }
    player.appearance = appearance;
  }

  /**
   * Has a player say a line to the players nearby, at once.
   *
   * The line is made of the text as {@link cleanSayText} tells, and is
   * heard as {@link Roster.letSpeak} tells: by every player of the world
   * within hearing of the player then, the player itself among them, and
   * by nobody else.  Nothing is said if nothing is left of the text to
   * say, or if the player said its last line or phrase too short a while
   * ago, in this world or another.
   *
   * @param {number} id - The identifier of the player.
   * @param {string} text - The text its peer sent.
   * @throws {Error} If the player is not in the world.
   */
  say(id: number, text: string): void {
    const line: string | null = cleanSayText(text);
    if (line !== null) {
      this.#tellNearby(id, { kind: 'say', player: id, text: line });
    }
  }

  /**
   * Has a player say a phrase to the players nearby, at once.
   *
   * The phrase is heard as a line is, as {@link World.say} tells: by every
   * player of the world within hearing of the player then, the player
   * itself among them, and by nobody else.  Nothing is said if the code is
   * not that of a phrase a player can say, as {@link isPhraseCode} tells,
   * or if the player said its last line or phrase too short a while ago, in
   * this world or another.
   *
   * @param {number} id - The identifier of the player.
   * @param {string} code - The code its peer sent.
   * @throws {Error} If the player is not in the world.
   */
  sayPhrase(id: number, code: string): void {
    if (isPhraseCode(code)) {
      this.#tellNearby(id, { kind: 'phrase', player: id, phrase: code });
    }
  }

  /**
   * Has a player say something to the players nearby, at once, heard as
   * {@link Roster.letSpeak} tells, for each of them to be told once.
   *
   * @param {number} id - The identifier of the player.
   * @param {Saying} saying - What it says.
   * @throws {Error} If the player is not in the world.
   */
  #tellNearby(id: number, saying: Saying): void {
    for (const hearer of this.#roster.letSpeak(id)) {
      this.#outbox.addSaying(hearer.id, saying);
    }
  }

  /**
   * Describes what there is to pick in the world as it is now, which
   * everyone is to be told.
   *
   * @returns {WorldItems} The patches of clover that have their clover, the
   *   items on the ground, in the order they were put down, and the
   *   containers that have been looted, in ascending order.  In the
   *   village, it also holds the latest step at which a villager took a
   *   four-leaf clover.
   */
  describeItems(): WorldItems {
    return this.#residents.reduce(
      (items: WorldItems, resident: Resident): WorldItems => ({
        ...items,
        ...resident.describe().items,
      }),
      this.#items.describe(),
    );
  }

  /**
   * Tells whether a player is in the world.
   *
   * @param {number} id - The identifier of the player.
   * @returns {boolean} Whether it is.
   */
  hasPlayer(id: number): boolean {
    return this.#roster.has(id);
  }

  /**
   * Finds a player in the world.
   *
   * @param {number} id - The identifier of the player.
   * @returns {Player | null} The player, or `null` if it is not in the
   *   world.
   */
  findPlayer(id: number): Player | null {
    return this.#roster.find(id) ?? null;
  }

  /**
   * Lists every player in the world as it is now.
   *
   * @returns {PlayerState[]} The players, in the order they came in.
   */
  listPlayers(): PlayerState[] {
    return this.#roster.list().map(describePlayer);
  }

  /**
   * Lists every monster in the world that is to be seen as it is now.
   *
   * @returns {MonsterState[]} The monsters, which leave out a monster that
   *   has been dead for so long that it is gone, and Martha last, in the
   *   village.
   */
  listMonsters(): MonsterState[] {
    return this.#listSeen().map(({ state }: SeenMonster) => state);
  }

  /**
   * Lists every monster in the world that is to be seen as it is now, with
   * what the slashes of the players strike of it.
   *
   * @returns {SeenMonster[]} The monsters, in the order
   *   {@link World.listMonsters} tells them.
   */
  #listSeen(): SeenMonster[] {
    const monsters: SeenMonster[] = this.#monsters.flatMap(
      (monster: Monster): SeenMonster[] => {
        const state: MonsterState | null = monster.state;
        return state === null ? [] : [{ state, target: monster }];
      },
    );
    const villagers: SeenMonster[] = this.#residents.flatMap(
      (resident: Resident): SeenMonster[] => {
        const { monster }: ResidentView = resident.describe();
        const { target } = resident;
        return monster === null || target === null
          ? []
          : [{ state: monster, target }];
      },
    );
    return [...monsters, ...villagers];
  }

  /**
   * Takes the quests of a player that comes into the world in, and tells
   * the listeners of the world of it.
   *
   * @param {Player} player - The player.
   * @param {Pose | null} arrival - Where it arrives somewhere in particular,
   *   or `null` for where a new player would.
   */
  #enter(player: Player, arrival: Pose | null): void {
    player.book.enter(this);
    this.dispatchEvent(new MapEntryEvent(player.id, this.#map, arrival));
  }

  /**
   * Moves a player one step forward: applies the inputs of its peer that
   * come into effect, starts what it starts to do, and brings it back to
   * life once it has lain dead long enough.
   *
   * @param {Player} player - The player.
   * @param {readonly MonsterState[]} monsters - The monsters as they were
   *   before the step.
   * @returns {PlayerTurn} What comes of it for the rest of the world.
   */
  #stepPlayer(player: Player, monsters: readonly MonsterState[]): PlayerTurn {
    const before: PlayerMotion = player.mover.motion;
    const isHeld: boolean = player.dialogue !== null;
    const applied: StampedInput[] = player.mover.step(
      this.#stepCount,
      this.#map,
      isHeld,
      monsters,
    );
    const after: PlayerMotion = player.mover.motion;
    const moved: MovedPlayer = { player, applied, before, after, isHeld };
    const travel: Trip | null = this.#applyInputs(moved, monsters);
    const slasher: Slasher | null = this.#startAction(moved, monsters);
    const revival: Trip | null = this.#comeBackToLife(player);
    for (const trip of [travel, revival]) {
      if (trip !== null) {
        this.#trips.push(trip);
      }
    }
    return {
      player,
      slasher,
      isLeaving: travel !== null || revival !== null,
    };
  }

  /**
   * Has a player pick, put down, use, reply and travel, as the inputs that
   * came into effect at the step tell.
   *
   * @param {MovedPlayer} moved - The player, as it has moved at the step.
   * @param {readonly MonsterState[]} monsters - The monsters as they were
   *   before the step.
   * @returns {Trip | null} Where the player leaves for, or `null` if
   *   it does not travel.
   */
  #applyInputs(
    moved: MovedPlayer,
    monsters: readonly MonsterState[],
  ): Trip | null {
    let departure: Trip | null = null;
    for (const input of moved.applied) {
      const leaving: Trip | null = this.#applyInput(
        moved,
        input,
        monsters,
        departure === null,
      );
      if (leaving !== null) {
        departure = leaving;
      }
    }
    return departure;
  }

  /**
   * Has a player pick, put down, use, reply or travel, as one input that
   * came into effect at the step tells.
   *
   * @param {MovedPlayer} moved - The player, as it has moved at the step.
   * @param {StampedInput} input - The input.
   * @param {readonly MonsterState[]} monsters - The monsters as they were
   *   before the step.
   * @param {boolean} canTravel - Whether the player may still travel at
   *   the step.
   * @returns {Trip | null} Where the player leaves for, or `null` if
   *   it does not travel.
   */
  #applyInput(
    { player, before, after, isHeld }: MovedPlayer,
    input: StampedInput,
    monsters: readonly MonsterState[],
    canTravel: boolean,
  ): Trip | null {
    const isFree: boolean = canInteract(before) && !isHeld;
    const canHandle: boolean = before.action !== 'Die' && !isHeld;
    if (input.type === 'pick' && isFree) {
      this.#use(player, after, monsters, 'pick');
    }
    if (input.type === 'drop' && canHandle) {
      this.#items.drop(player, input.slot);
    }
    if (input.type === 'use' && canHandle) {
      this.#useItem(player, input.slot);
    }
    if (input.type === 'reply') {
      this.#talks.answer(player, input.choice);
    }
    if (input.type === 'travel' && isFree && canTravel) {
      return this.#use(player, after, monsters, 'travel');
    }
    return null;
  }

  /**
   * Has what a player starts to do at the step begin: a drink heals it, a
   * talk starts with the villager it faces, and a slash is to be judged.
   *
   * @param {MovedPlayer} moved - The player, as it has moved at the step.
   * @param {readonly MonsterState[]} monsters - The monsters as they were
   *   before the step.
   * @returns {Slasher | null} The slash that starts, to be judged, or
   *   `null` if none does.
   */
  #startAction(
    { player, applied, before, after }: MovedPlayer,
    monsters: readonly MonsterState[],
  ): Slasher | null {
    if (after.actionCount === before.actionCount) {
      return null;
    }
    if (after.action === 'Slash') {
      const interaction: StampedInput | undefined = applied.findLast(
        (input: StampedInput) => input.type === 'interact',
      );
      const viewTime: number | undefined =
        interaction?.type === 'interact' ? interaction.viewTime : undefined;
      return { player, viewTime };
    }
    if (after.action === 'Drink' || after.action === 'Talk') {
      this.#use(player, after, monsters, 'interact');
    }
    return null;
  }

  /**
   * Has a player use what {@link findInteractable} finds within its reach
   * for an input to use, if anything: a drink from the fountain gives it
   * back {@link FOUNTAIN_HEALING} health, a talk starts with the villager,
   * a way takes it out of the world, and a pick gets it what it picks, as
   * {@link ItemKeeper.pick} tells.
   *
   * @param {Player} player - The player.
   * @param {Pose} pose - Where the player stands, and which way it faces.
   * @param {readonly MonsterState[]} monsters - The monsters as they were
   *   before the step.
   * @param {InteractionInput} input - The input the player uses it with.
   * @returns {Trip | null} Where the player leaves for, or `null` if
   *   it does not leave.
   * @throws {Error} If the villager to talk with has no resident in the
   *   world.
   */
  #use(
    player: Player,
    pose: Pose,
    monsters: readonly MonsterState[],
    input: InteractionInput,
  ): Trip | null {
    const target: Interactable | null = findInteractable(
      pose,
      this.#stepCount,
      { map: this.#map, monsters, items: this.#items.describe() },
      input,
    );
    switch (target?.type) {
      case undefined:
        return null;
      case 'fountain':
        this.#referee.heal(player, FOUNTAIN_HEALING);
        return null;
      case 'villager': {
        const resident: Resident | undefined = this.findResident(
          target.villager.id,
        );
        if (resident === undefined) {
          throw new Error(
            `Villager ${target.villager.id} has no resident in the world.`,
          );
        }
        resident.talk(player);
        return null;
      }
      case 'passage':
        return {
          player,
          destination: target.destination,
          arrival: target.arrival,
        };
      case 'patch':
      case 'ground':
      case 'container':
        this.#items.pick(player, target);
        return null;
      default:
        return assertNever(target);
    }
  }

  /**
   * Counts down the time a dead player lies where it fell, and brings it
   * back to life at full health once it is over: at a spawn point in the
   * village, or by leaving a cave for the village.
   *
   * @param {Player} player - The player.
   * @returns {Trip | null} Where the player leaves for, or `null` if
   *   it does not leave.
   */
  #comeBackToLife(player: Player): Trip | null {
    if (!player.countDownDeath()) {
      return null;
    }
    const { revivalMap } = WORLD_MAPS[this.#map];
    if (revivalMap === this.#map) {
      player.mover.relocate(this.#roster.chooseSpawnPoint(), SPAWN_YAW);
      return null;
    }
    return { player, destination: revivalMap, arrival: null };
  }

  /**
   * Takes the players that leave at the step out of the world, with their
   * quests, which take back what they asked of the villagers there.
   *
   * @param {readonly PlayerTurn[]} turns - What came of the step of each
   *   player.
   */
  #letLeave(turns: readonly PlayerTurn[]): void {
    for (const { player, isLeaving } of turns) {
      if (isLeaving) {
        player.book.leave();
        this.#roster.remove(player.id);
      }
    }
  }

  /**
   * Has every monster go about its business for one step, unless the
   * monsters of the world are held still for a dialogue.
   *
   * @param {readonly Player[]} living - The players alive.
   * @returns {Strike[]} The strikes of the monsters that strike at the
   *   step, each at every player alive.
   */
  #stepMonsters(living: readonly Player[]): Strike[] {
    const quarries: Quarry[] = living.map(({ id, mover }: Player) => ({
      id,
      x: mover.motion.x,
      z: mover.motion.z,
    }));
    const isPaused: boolean = areMonstersPaused(
      this.#map,
      this.#roster.list().some((player: Player) => player.dialogue !== null),
    );
    return isPaused
      ? []
      : this.#monsters
          .filter((monster: Monster) => monster.step(quarries))
          .map(
            (monster: Monster): Strike => ({
              striker: monster,
              players: living,
            }),
          );
  }

  /**
   * Judges the slashes that start at the step, of the players that stay.
   *
   * @param {readonly PlayerTurn[]} turns - What came of the step of each
   *   player.
   */
  #judgeSlashes(turns: readonly PlayerTurn[]): void {
    for (const { slasher, isLeaving } of turns) {
      if (slasher !== null && !isLeaving) {
        this.#referee.judgeSlash(slasher, this.listMonsters());
      }
    }
  }

  /**
   * Finds a villager of the map of the world.
   *
   * @param {VillagerId} id - The identifier of the villager.
   * @returns {Resident | undefined} The villager, if it is in the map.
   */
  findResident(id: VillagerId): Resident | undefined {
    return this.#residents.find(
      (resident: Resident) => resident.villager.id === id,
    );
  }

  /**
   * Finds a villager of the map of the world who deals with the players
   * the quests ask it to.
   *
   * @param {VillagerId} id - The identifier of the villager.
   * @returns {RequestTaker | undefined} The villager, if it is in the map
   *   and deals with the players the quests ask it to.
   */
  findRequestTaker(id: VillagerId): RequestTaker | undefined {
    return this.#requestTakers.get(id);
  }

  /**
   * Has a player use the item of a slot of its inventory, the items after
   * it closing up, if the slot holds an item that can be used and the
   * player lacks health for it to give back.
   *
   * @param {Player} player - The player.
   * @param {number} slot - The number of the slot, from 0.
   */
  #useItem(player: Player, slot: number): void {
    const kind: ItemKindId | undefined = player.inventory[slot];
    if (kind === undefined || !canUseItem(kind, player.health)) {
      return;
    }
    player.takeSlot(slot);
    const used: ItemKind = findItemKind(kind);
    this.#referee.heal(player, used.healing ?? 0);
  }
}

/**
 * Places the villagers of a map in a world of it, each as its factory
 * places it: a villager given an identifier among the monsters is numbered
 * after them, in the order the villagers are placed.
 *
 * @param {MapId} map - The map.
 * @param {number} monsterCount - The number of the monsters of the world.
 * @param {ResidentWorld} world - What the villagers deal with in the world.
 * @param {ResidentFactories} factories - How each villager is placed.
 * @returns {Cast} The villagers of the map, in the order {@link VILLAGERS}
 *   tells them, and those of them who deal with the players the quests ask
 *   them to.
 */
function createResidents(
  map: MapId,
  monsterCount: number,
  world: ResidentWorld,
  factories: ResidentFactories,
): Cast {
  let lastTargetId: number = monsterCount;
  const requestTakers = new Map<VillagerId, RequestTaker>();
  const residents: Resident[] = VILLAGERS.filter(
    (villager: Villager) => villager.map === map,
  ).map(
    (villager: Villager): Resident =>
      factories[villager.id]({
        villager,
        world,
        allotMonsterId: (): number => ++lastTargetId,
        acceptRequests: (taker: RequestTaker): void => {
          requestTakers.set(villager.id, taker);
        },
      }),
  );
  return { residents, requestTakers };
}

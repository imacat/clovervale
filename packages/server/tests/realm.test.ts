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
 * @module server/tests/realm Tests for the worlds the server holds, and the
 *   players going between them.
 */

import { describe, expect, it } from 'vitest';

import {
  CAVE_CONTAINERS,
  CAVE_DOG_HOMES,
  CAVE_LANDING,
  CAVE_ROPE,
  CAVE_TERRAIN,
  CLOVER_PATCHES,
  DEATH_DURATION,
  GROUND_ITEM_DURATION,
  MONSTER_KINDS,
  PLAYER_HEALTH,
  PLAYER_RADIUS,
  SIMULATION_RATE,
  SLASH_DAMAGE,
  SLASH_REACH,
  SPAWN_POINT_COUNT,
  TOBY_ENDS,
  TOBY_LOOP_STEPS,
  TOBY_RADIUS,
  WALK_SPEED,
  WELL_STAND,
  createInteractMessage,
  createMapMessage,
  createMoveMessage,
  createPhraseMessage,
  createSayMessage,
  findPlacement,
  findSpawnPoint,
  findMapPath,
  findTobyPose,
  isWithinStrike,
} from '@clovervale/shared';
import type {
  CaveContainer,
  GameEvent,
  GroundVector,
  MapId,
  MonsterState,
  PhrasedMessage,
  PlayerInput,
  PlayerState,
  PrivateView,
  Quest,
  SaidMessage,
  ServerMessage,
  SnapshotMessage,
  WorldItems,
} from '@clovervale/shared';
import { SLASH_DURATION } from '../../shared/src/actions.ts';
import { NavigationGraph } from '../../shared/src/navigation.ts';

import { Realm } from '../src/realm.ts';
import { RESIDENT_FACTORIES } from '../src/resident-factories.ts';
import type { World } from '../src/world.ts';

/** How far a walking player goes in one simulation step, in meters. */
const STEP_DISTANCE: number = WALK_SPEED / SIMULATION_RATE;

/** The number of simulation steps a dead player lies where it fell. */
const DEATH_STEPS: number = DEATH_DURATION * SIMULATION_RATE;

/** The middle of the burrow of the wild dog, among the spawn stones. */
const BURROW: GroundVector = findPlacement('spawn-stones');

/** Where a player stands in the cave by the rope, east of it. */
const BY_ROPE: GroundVector = { x: CAVE_ROPE.x + 0.8, z: CAVE_ROPE.z };

/** A point near the home of the wild dog, where nothing stands. */
const NEAR_DOG: GroundVector = { x: 8, z: 9 };

/**
 * A point outside the village gate, far enough east of the burrow that the
 * dog does not notice a player there, wherever it wanders.
 */
const FAR_EAST_OF_BURROW: GroundVector = { x: 19.5, z: 5 };

/**
 * A point west of the home of the wild dog, within the reach of its chase,
 * where nothing stands.
 */
const WEST_OF_DOG: GroundVector = { x: 4.5, z: 9 };

/** The number of the last input a test has given a realm. */
let lastSequence = 0;

/**
 * Makes a source of random numbers that gives the same numbers every time.
 *
 * @returns {() => number} Gives a number from 0 up to but not including 1.
 */
function createRandom(): () => number {
  let seed = 1;
  return (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/**
 * Gives a player of a realm its next input.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @param {PlayerInput} input - The input.
 * @returns {boolean} Whether the realm accepted the input.
 */
function giveInput(realm: Realm, id: number, input: PlayerInput): boolean {
  const stamp = { sequence: ++lastSequence, after: 0 };
  if (input.type === 'move') {
    return realm.receiveInput(id, createMoveMessage(stamp, input.direction));
  }
  if (input.type === 'interact') {
    return realm.receiveInput(id, createInteractMessage(stamp));
  }
  return realm.receiveInput(id, { ...input, ...stamp });
}

/**
 * Moves a realm several steps of the simulation forward.
 *
 * @param {Realm} realm - The realm.
 * @param {number} count - The number of steps.
 */
function stepTimes(realm: Realm, count: number): void {
  for (let step = 0; step < count; step++) {
    realm.step();
  }
}

/**
 * Finds a player of a realm as it is now, in the world it is in.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @returns {PlayerState} The player.
 * @throws {Error} If the player is in no world.
 */
function findPlayer(realm: Realm, id: number): PlayerState {
  const player: PlayerState | undefined = realm
    .findWorld(id)
    ?.listPlayers()
    .find((candidate: PlayerState) => candidate.id === id);
  if (player === undefined) {
    throw new Error(`Player ${String(id)} is in no world.`);
  }
  return player;
}

/**
 * Lists the identifiers of the players in the world a player is in.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @returns {number[]} The identifiers.
 */
function listCompany(realm: Realm, id: number): number[] {
  return (realm.findWorld(id)?.listPlayers() ?? []).map(
    (player: PlayerState) => player.id,
  );
}

/**
 * Finds the wild dog of the village.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of a player in the village.
 * @returns {MonsterState | undefined} The dog, if it is to be seen.
 */
function findDog(realm: Realm, id: number): MonsterState | undefined {
  return realm.findWorld(id)?.listMonsters()[0];
}

/**
 * Waits, with a player of a realm in its cave standing still, until the
 * first wild dog of the cave has come to it, and turns the player to face
 * it.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player, in its cave.
 * @returns {MonsterState} The dog, as it stands by the player.
 * @throws {Error} If the dog does not come.
 */
function awaitCaveDog(realm: Realm, id: number): MonsterState {
  for (let step = 0; step < 20 * SIMULATION_RATE; step++) {
    const dog: MonsterState | undefined = findDog(realm, id);
    const { x, z }: PlayerState = findPlayer(realm, id);
    if (
      dog?.mode === 'chase' &&
      dog.action !== 'Walk' &&
      Math.hypot(dog.x - x, dog.z - z) <= 1.2
    ) {
      turnPlayer(realm, id, dog);
      return dog;
    }
    realm.step();
  }
  throw new Error('The dog of the cave does not come.');
}

/**
 * Walks a player of a realm along points one straight walk after another,
 * steering it at every step, and stops it at the last.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @param {readonly GroundVector[]} path - The points.
 */
function walkAlong(
  realm: Realm,
  id: number,
  path: readonly GroundVector[],
): void {
  for (const point of path) {
    for (let step = 0; step < 100 * SIMULATION_RATE; step++) {
      const { x, z }: PlayerState = findPlayer(realm, id);
      if (Math.hypot(point.x - x, point.z - z) <= STEP_DISTANCE) {
        break;
      }
      giveInput(realm, id, {
        type: 'move',
        direction: { x: point.x - x, z: point.z - z },
      });
      realm.step();
    }
  }
  giveInput(realm, id, { type: 'move', direction: { x: 0, z: 0 } });
  realm.step();
}

/**
 * Walks several players of a realm, each along points one straight walk
 * after another, all at once, steering each at every step, and stops each
 * at its last point.
 *
 * @param {Realm} realm - The realm.
 * @param {readonly [number, readonly GroundVector[]][]} walks - The
 *   identifier of each player, and its points.
 */
function walkTogether(
  realm: Realm,
  walks: readonly [number, readonly GroundVector[]][],
): void {
  const legs = new Map<number, GroundVector[]>(
    walks.map(([id, path]: [number, readonly GroundVector[]]) => [
      id,
      [...path],
    ]),
  );
  for (let step = 0; step < 100 * SIMULATION_RATE && legs.size > 0; step++) {
    for (const [id, path] of legs) {
      const { x, z }: PlayerState = findPlayer(realm, id);
      while (
        path[0] !== undefined &&
        Math.hypot(path[0].x - x, path[0].z - z) <= STEP_DISTANCE
      ) {
        path.shift();
      }
      const next: GroundVector | undefined = path[0];
      const direction: GroundVector =
        next === undefined ? { x: 0, z: 0 } : { x: next.x - x, z: next.z - z };
      giveInput(realm, id, { type: 'move', direction });
      if (next === undefined) {
        legs.delete(id);
      }
    }
    realm.step();
  }
}

/**
 * Walks a player of the village of a realm to a point around the
 * obstacles.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @param {GroundVector} to - The point.
 * @throws {Error} If the player finds no way there.
 */
function walkInVillage(realm: Realm, id: number, to: GroundVector): void {
  const path: GroundVector[] | null = findMapPath('village', 
    findPlayer(realm, id),
    to,
  );
  if (path === null) {
    throw new Error('The player finds no way.');
  }
  walkAlong(realm, id, path);
}

/**
 * Turns a player of a realm toward a point, with a single step toward
 * it, and stops it.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @param {GroundVector} point - The point.
 */
function turnPlayer(realm: Realm, id: number, point: GroundVector): void {
  const { x, z }: PlayerState = findPlayer(realm, id);
  giveInput(realm, id, {
    type: 'move',
    direction: { x: point.x - x, z: point.z - z },
  });
  realm.step();
  giveInput(realm, id, { type: 'move', direction: { x: 0, z: 0 } });
  realm.step();
}

/**
 * Has a player of a realm travel at the next step, and takes that step.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 */
function travel(realm: Realm, id: number): void {
  giveInput(realm, id, { type: 'travel' });
  realm.step();
}

/**
 * Lets a new player into a realm, and walks it to the burrow of the wild
 * dog.
 *
 * @param {Realm} realm - The realm.
 * @returns {number} The identifier of the player, standing in the burrow.
 */
function addDigger(realm: Realm): number {
  const { id }: PlayerState = realm.addPlayer();
  walkInVillage(realm, id, BURROW);
  return id;
}

/**
 * Lets two new players into a realm, and walks them together to the
 * burrow of the wild dog, so that either can go down at once.
 *
 * @param {Realm} realm - The realm.
 * @returns {[number, number]} The identifiers of the players, standing in
 *   the burrow.
 */
function addDiggers(realm: Realm): [number, number] {
  const ids: number[] = [realm.addPlayer().id, realm.addPlayer().id];
  walkTogether(
    realm,
    ids.map((id: number): [number, GroundVector[]] => [
      id,
      findMapPath('village', findPlayer(realm, id), BURROW) ?? [],
    ]),
  );
  const [first = Number.NaN, second = Number.NaN] = ids;
  return [first, second];
}

/**
 * Has a player of a realm go down into the cave from where it stands in
 * the burrow, facing away from the wild dog, if it is there.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player, in the burrow.
 */
function goDown(realm: Realm, id: number): void {
  const dog: MonsterState | undefined = findDog(realm, id);
  const { x, z }: PlayerState = findPlayer(realm, id);
  const away: GroundVector =
    dog === undefined ? { x, z: z - 1 } : { x: 2 * x - dog.x, z: 2 * z - dog.z };
  turnPlayer(realm, id, away);
  travel(realm, id);
}

/**
 * Walks a player of a realm in the cave from the landing to the rope,
 * facing it.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player, in the cave.
 */
function walkToRope(realm: Realm, id: number): void {
  walkAlong(realm, id, [BY_ROPE]);
  turnPlayer(realm, id, CAVE_ROPE);
}

/**
 * Walks a player of a realm in the cave from where it stands up to a
 * container, around what stands in the way, and turns it to face it.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player, in the cave.
 * @param {CaveContainer} container - The container.
 * @throws {Error} If the player finds no way there.
 */
function walkToContainer(
  realm: Realm,
  id: number,
  container: CaveContainer,
): void {
  const yaw: number = (container.yaw * Math.PI) / 180;
  const path: GroundVector[] | null = new NavigationGraph(
    CAVE_TERRAIN,
  ).findPath(findPlayer(realm, id), {
    x: container.x + Math.sin(yaw) * 0.75,
    z: container.z + Math.cos(yaw) * 0.75,
  });
  if (path === null) {
    throw new Error('The player finds no way.');
  }
  walkAlong(realm, id, path);
  turnPlayer(realm, id, container);
}

/**
 * Lists the snapshots in the messages for a player, as the realm composes
 * them.
 *
 * @param {readonly ServerMessage[]} messages - The messages.
 * @returns {SnapshotMessage[]} The snapshots among them.
 */
function listSnapshots(messages: readonly ServerMessage[]): SnapshotMessage[] {
  return messages.filter(
    (message: ServerMessage): message is SnapshotMessage =>
      message.type === 'snapshot',
  );
}

/**
 * Finds the map a player is in.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @returns {MapId | null} The map, or `null` if the player is in none.
 */
function findMap(realm: Realm, id: number): MapId | null {
  return realm.findWorld(id)?.map ?? null;
}

describe('a player who comes into the realm', () => {
  it('is in the village, which holds every newcomer', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id: first }: PlayerState = realm.addPlayer();
    const { id: second }: PlayerState = realm.addPlayer();
    expect(findMap(realm, first)).toBe('village');
    expect(realm.findWorld(first)).toBe(realm.findWorld(second));
    expect(listCompany(realm, first)).toEqual([first, second]);
  });
});

describe('a player at the burrow of the wild dog', () => {
  it('goes down into a cave of its own, at the landing', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    goDown(realm, id);
    expect(findMap(realm, id)).toBe('cave');
    expect(findPlayer(realm, id)).toMatchObject({
      x: CAVE_LANDING.x,
      z: CAVE_LANDING.z,
      yaw: CAVE_LANDING.yaw,
      action: 'Idle',
    });
    expect(listCompany(realm, id)).toEqual([id]);
    expect(listCompany(realm, other)).toEqual([other]);
    expect(findMap(realm, other)).toBe('village');
  });

  it('goes down with the dog alive, close behind it', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    for (let step = 0; step < 10 * SIMULATION_RATE; step++) {
      const dog: MonsterState | undefined = findDog(realm, id);
      if (dog?.mode === 'chase' && dog.action === 'Attack') {
        break;
      }
      realm.step();
    }
    const dog: MonsterState | undefined = findDog(realm, id);
    expect(dog?.mode).toBe('chase');
    goDown(realm, id);
    expect(findMap(realm, id)).toBe('cave');
  });

  it('goes down with the dog alive and drawn away by another', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const { id: lure }: PlayerState = realm.addPlayer();
    walkInVillage(realm, id, FAR_EAST_OF_BURROW);
    walkInVillage(realm, lure, NEAR_DOG);
    walkTogether(realm, [
      [lure, [WEST_OF_DOG]],
      [id, findMapPath('village', findPlayer(realm, id), BURROW) ?? []],
    ]);
    const dog: MonsterState | undefined = findDog(realm, id);
    const here: PlayerState = findPlayer(realm, id);
    expect(dog?.mode).toBe('chase');
    expect(
      Math.hypot((dog?.x ?? 0) - here.x, (dog?.z ?? 0) - here.z),
    ).toBeGreaterThan(SLASH_REACH * 2);
    turnPlayer(realm, id, dog ?? BURROW);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('cave');
    expect(findMap(realm, lure)).toBe('village');
  });

  it('slashes rather than goes down with the living dog in reach in front', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    for (let step = 0; step < 10 * SIMULATION_RATE; step++) {
      const dog: MonsterState | undefined = findDog(realm, id);
      const { x, z }: PlayerState = findPlayer(realm, id);
      if (dog !== undefined && Math.hypot(dog.x - x, dog.z - z) <= 1.2) {
        break;
      }
      realm.step();
    }
    const dog: MonsterState | undefined = findDog(realm, id);
    if (dog !== undefined) {
      turnPlayer(realm, id, dog);
    }
    const near: MonsterState | undefined = findDog(realm, id);
    expect(near?.mode).toBe('chase');
    expect(
      near !== undefined &&
        isWithinStrike(findPlayer(realm, id), near, SLASH_REACH),
    ).toBe(true);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('village');
  });

  it('goes down with the dog dead', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    for (let tries = 0; tries < 20; tries++) {
      const dog: MonsterState | undefined = findDog(realm, id);
      if (dog === undefined || dog.mode === 'dead') {
        break;
      }
      turnPlayer(realm, id, dog);
      giveInput(realm, id, { type: 'interact' });
      stepTimes(realm, SLASH_DURATION * SIMULATION_RATE + 1);
    }
    expect(findDog(realm, id)?.mode ?? 'dead').toBe('dead');
    walkInVillage(realm, id, BURROW);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('cave');
  });

  it('stays in the village away from the burrow', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    travel(realm, id);
    expect(findMap(realm, id)).toBe('village');
  });

  it('leaves the dog of the village where it is when it goes down', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    const before: MonsterState | undefined = findDog(realm, id);
    goDown(realm, id);
    const after: MonsterState | undefined = findDog(realm, other);
    expect(after?.health).toBe(before?.health);
    expect(
      Math.hypot((after?.x ?? 0) - (before?.x ?? 0), (after?.z ?? 0) - (before?.z ?? 0)),
    ).toBeLessThan(1);
  });
});

describe('the caves of the realm', () => {
  it('are one for each player, apart from each other', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    goDown(realm, second);
    expect(findMap(realm, first)).toBe('cave');
    expect(findMap(realm, second)).toBe('cave');
    expect(realm.findWorld(first)).not.toBe(realm.findWorld(second));
    expect(listCompany(realm, first)).toEqual([first]);
    expect(listCompany(realm, second)).toEqual([second]);
  });

  it('have wild dogs of their own, which a slash in another leaves alone', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    goDown(realm, second);
    awaitCaveDog(realm, first);
    giveInput(realm, first, { type: 'interact' });
    realm.step();
    const health: number = MONSTER_KINDS['cave-dog'].health;
    expect(findDog(realm, first)?.health).toBe(health - SLASH_DAMAGE);
    expect(
      realm
        .findWorld(second)
        ?.listMonsters()
        .map((dog: MonsterState) => [dog.id, dog.health]),
    ).toEqual(
      CAVE_DOG_HOMES.map((_, index: number) => [index + 1, health]),
    );
  });

  it('are fresh every time a player goes down', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const patch: GroundVector = CLOVER_PATCHES[3] ?? {
      x: Number.NaN,
      z: Number.NaN,
    };
    walkInVillage(realm, id, { x: patch.x, z: patch.z + 1 });
    turnPlayer(realm, id, patch);
    giveInput(realm, id, { type: 'pick' });
    realm.step();
    expect(realm.findWorld(id)?.describePrivateView(id)?.inventory).toEqual([
      'clover',
    ]);
    walkInVillage(realm, id, BURROW);
    goDown(realm, id);
    const first: World | null = realm.findWorld(id);
    giveInput(realm, id, { type: 'drop', slot: 0 });
    realm.step();
    expect(first?.describeItems().items).toHaveLength(1);
    const chest: CaveContainer | undefined = CAVE_CONTAINERS.find(
      (container: CaveContainer) => container.item === 'sword',
    );
    if (chest === undefined) {
      throw new Error('No chest holds a sword.');
    }
    walkToContainer(realm, id, chest);
    giveInput(realm, id, { type: 'pick' });
    realm.step();
    expect(first?.describeItems().looted).toEqual([
      CAVE_CONTAINERS.indexOf(chest),
    ]);
    walkAlong(realm, id, [{ x: chest.x, z: 0 }]);
    walkToRope(realm, id);
    travel(realm, id);
    expect(realm.findWorld(id)?.describePrivateView(id)?.inventory).toEqual([
      'sword',
    ]);
    walkInVillage(realm, id, BURROW);
    goDown(realm, id);
    expect(realm.findWorld(id)).not.toBe(first);
    expect(realm.findWorld(id)?.describeItems()).toEqual({
      clovers: [],
      items: [],
      looted: [],
    });
  });
});

describe('a player at the rope in the cave', () => {
  it('climbs up to beside the old well, and its cave is gone', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    goDown(realm, id);
    walkToRope(realm, id);
    const below: PlayerState = findPlayer(realm, id);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('village');
    expect(findPlayer(realm, id)).toMatchObject({
      x: WELL_STAND.x,
      z: WELL_STAND.z,
      yaw: WELL_STAND.yaw,
      action: 'Idle',
      health: below.health,
    });
    expect(listCompany(realm, other)).toEqual([other, id]);
  });

  it('keeps what it carries, there and back', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const patch: GroundVector = CLOVER_PATCHES[3] ?? {
      x: Number.NaN,
      z: Number.NaN,
    };
    walkInVillage(realm, id, { x: patch.x, z: patch.z + 1 });
    turnPlayer(realm, id, patch);
    giveInput(realm, id, { type: 'pick' });
    realm.step();
    walkInVillage(realm, id, BURROW);
    goDown(realm, id);
    expect(realm.findWorld(id)?.describePrivateView(id)?.inventory).toEqual([
      'clover',
    ]);
    walkToRope(realm, id);
    travel(realm, id);
    expect(realm.findWorld(id)?.describePrivateView(id)?.inventory).toEqual([
      'clover',
    ]);
  });

  it('keeps the silver coins of the barrel up in the village, and is told of them', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    const barrel: CaveContainer | undefined = CAVE_CONTAINERS.find(
      (container: CaveContainer) => (container.silver ?? 0) > 0,
    );
    if (barrel === undefined) {
      throw new Error('No barrel holds silver coins.');
    }
    walkToContainer(realm, id, barrel);
    giveInput(realm, id, { type: 'pick' });
    realm.step();
    expect(realm.findWorld(id)?.describePrivateView(id)?.silver).toBe(5);
    const back: GroundVector[] | null = new NavigationGraph(
      CAVE_TERRAIN,
    ).findPath(findPlayer(realm, id), BY_ROPE);
    walkAlong(realm, id, back ?? []);
    walkToRope(realm, id);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('village');
    expect(realm.findWorld(id)?.describePrivateView(id)?.silver).toBe(5);
    const [snapshot] = listSnapshots(realm.composeMessages().get(id) ?? []);
    expect(snapshot?.silver).toBe(5);
    expect(snapshot?.inventory).toEqual([]);
  });

  it('opens the main plot below, and has Martha come up to it above', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    walkToRope(realm, id);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('village');
    const [snapshot] = listSnapshots(realm.composeMessages().get(id) ?? []);
    expect(snapshot?.quests.map((quest: Quest) => quest.toJSON())).toEqual([
      { id: 'clovervale', stage: 'entered', isConfronted: false },
    ]);
    realm.step();
    expect(
      realm
        .findWorld(id)
        ?.listMonsters()
        .find((monster: MonsterState) => monster.kind === 'martha')?.mode,
    ).toBe('approach');
  });

  it('stays below, away from the rope', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    travel(realm, id);
    expect(findMap(realm, id)).toBe('cave');
  });
});

describe('a player who dies in the cave', () => {
  it('dies to the dogs, comes back on the plaza, and its cave is gone', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    const cave: World | null = realm.findWorld(id);
    const arrival: PlayerState = findPlayer(realm, id);
    let fallen: PlayerState = arrival;
    for (let step = 0; step < 60 * SIMULATION_RATE; step++) {
      realm.step();
      fallen = findPlayer(realm, id);
      if (fallen.health === 0) {
        break;
      }
    }
    expect(fallen).toMatchObject({ action: 'Die', health: 0 });
    const hits: readonly GameEvent[] = cave?.takeNews().events ?? [];
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) {
      expect(hit).toMatchObject({
        type: 'hit',
        attacker: { kind: 'monster' },
        target: { kind: 'player', id },
      });
    }
    expect(
      hits.map((hit: GameEvent) =>
        hit.type === 'hit' ? hit.damage : Number.NaN,
      ),
    ).toEqual([
      ...new Array<number>(hits.length - 1).fill(
        MONSTER_KINDS['cave-dog'].biteDamage,
      ),
      arrival.health -
        (hits.length - 1) * MONSTER_KINDS['cave-dog'].biteDamage,
    ]);
    stepTimes(realm, DEATH_STEPS - 1);
    expect(findMap(realm, id)).toBe('cave');
    realm.step();
    expect(findMap(realm, id)).toBe('village');
    const player: PlayerState = findPlayer(realm, id);
    expect(player).toMatchObject({ action: 'Idle', health: PLAYER_HEALTH });
    const spawnPoints: GroundVector[] = Array.from(
      { length: SPAWN_POINT_COUNT },
      (_, index: number) => findSpawnPoint(index),
    );
    expect(
      spawnPoints.some(
        (point: GroundVector) => point.x === player.x && point.z === player.z,
      ),
    ).toBe(true);
    walkInVillage(realm, id, BURROW);
    goDown(realm, id);
    expect(realm.findWorld(id)).not.toBe(cave);
    expect(
      realm
        .findWorld(id)
        ?.listMonsters()
        .map((dog: MonsterState) => dog.health),
    ).toEqual(CAVE_DOG_HOMES.map(() => MONSTER_KINDS['cave-dog'].health));
  });
});

describe('a player who leaves from the cave', () => {
  it('takes its cave with it', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    realm.removePlayer(id);
    expect(findMap(realm, id)).toBeNull();
  });
});

/**
 * Finds Martha as she is to be seen in the village of a realm.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of a player in the village.
 * @returns {MonsterState | undefined} Martha, if the player is there.
 */
function findMartha(realm: Realm, id: number): MonsterState | undefined {
  return realm
    .findWorld(id)
    ?.listMonsters()
    .find((monster: MonsterState) => monster.kind === 'martha');
}

/**
 * Tells what a player of a realm alone is told of itself now.
 *
 * @param {Realm} realm - The realm.
 * @param {number} id - The identifier of the player.
 * @returns {PrivateView | null} What it is told, or `null` if it is in no
 *   world.
 */
function viewPlayer(realm: Realm, id: number): PrivateView | null {
  return realm.findWorld(id)?.describePrivateView(id) ?? null;
}

/**
 * Has a player of a realm climb out of the old well, and waits until
 * Martha, who comes up to it, has it in a dialogue with her.
 *
 * @param {Realm} realm - The realm.
 * @returns {number} The identifier of the player, in a dialogue with her.
 * @throws {Error} If she does not come.
 */
function awaitMarthaTalk(realm: Realm): number {
  const id: number = addDigger(realm);
  goDown(realm, id);
  walkToRope(realm, id);
  travel(realm, id);
  for (let step = 0; step < 60 * SIMULATION_RATE; step++) {
    if (viewPlayer(realm, id)?.dialogue?.villager === 'martha') {
      return id;
    }
    realm.step();
  }
  throw new Error('Martha does not come.');
}

describe('a player whose peer drops', () => {
  it('is in no world while it is away, and seen by nobody', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const { id: other }: PlayerState = realm.addPlayer();
    realm.parkPlayer(id);
    realm.step();
    expect(findMap(realm, id)).toBeNull();
    expect(listCompany(realm, other)).toEqual([other]);
    expect(realm.composeMessages().has(id)).toBe(false);
  });

  it('comes back where it stood, as it was, with what it has', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const { id: other }: PlayerState = realm.addPlayer();
    const patch: GroundVector = CLOVER_PATCHES[3] ?? {
      x: Number.NaN,
      z: Number.NaN,
    };
    walkInVillage(realm, id, { x: patch.x, z: patch.z + 1 });
    turnPlayer(realm, id, patch);
    giveInput(realm, id, { type: 'pick' });
    realm.step();
    const before: PlayerState = findPlayer(realm, id);
    const view: PrivateView | null = viewPlayer(realm, id);
    realm.parkPlayer(id);
    stepTimes(realm, 5 * SIMULATION_RATE);
    expect(realm.resumePlayer(id)).toMatchObject({
      id,
      appearance: before.appearance,
      x: before.x,
      z: before.z,
      yaw: before.yaw,
      health: before.health,
    });
    expect(findMap(realm, id)).toBe('village');
    expect(listCompany(realm, other)).toEqual([other, id]);
    expect(viewPlayer(realm, id)).toMatchObject({
      inventory: ['clover'],
      silver: view?.silver,
      acquaintances: view?.acquaintances,
      quests: view?.quests,
      isEndingReached: false,
      isEndingSeen: false,
    });
  });

  it('takes the inputs of its new peer from the first on', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    giveInput(realm, id, { type: 'move', direction: { x: 1, z: 0 } });
    stepTimes(realm, 3);
    realm.parkPlayer(id);
    realm.resumePlayer(id);
    expect(viewPlayer(realm, id)?.own).toMatchObject({ sequence: 0, steps: 0 });
    realm.step();
    expect(findPlayer(realm, id).action).toBe('Idle');
    const move = createMoveMessage({ sequence: 1, after: 0 }, { x: 0, z: 1 });
    expect(realm.receiveInput(id, move)).toBe(true);
    stepTimes(realm, 2);
    expect(findPlayer(realm, id)).toMatchObject({ action: 'Walk', yaw: 0 });
  });

  it('finds its cave as it left it, frozen, and goes back into it', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    const chest: CaveContainer | undefined = CAVE_CONTAINERS.find(
      (container: CaveContainer) => container.item === 'sword',
    );
    if (chest === undefined) {
      throw new Error('No chest holds a sword.');
    }
    walkToContainer(realm, id, chest);
    giveInput(realm, id, { type: 'pick' });
    giveInput(realm, id, { type: 'drop', slot: 0 });
    realm.step();
    const cave: World | null = realm.findWorld(id);
    const dogs: MonsterState[] = cave?.listMonsters() ?? [];
    const items: WorldItems | undefined = cave?.describeItems();
    expect(items?.items).toHaveLength(1);
    realm.parkPlayer(id);
    stepTimes(realm, (GROUND_ITEM_DURATION + 5) * SIMULATION_RATE);
    expect(cave?.listMonsters()).toEqual(dogs);
    realm.resumePlayer(id);
    expect(realm.findWorld(id)).toBe(cave);
    realm.step();
    expect(cave?.describeItems()).toEqual(items);
    const [snapshot] = listSnapshots(realm.composeMessages().get(id) ?? []);
    expect(snapshot?.step).toBe(realm.stepCount);
    expect(snapshot?.players.map((player: PlayerState) => player.id)).toEqual([
      id,
    ]);
    giveInput(realm, id, { type: 'interact' });
    realm.step();
    expect(viewPlayer(realm, id)?.slash?.step).toBe(realm.stepCount);
  });

  it('has Martha let it go, and come up to it again once it is back', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    goDown(realm, id);
    walkToRope(realm, id);
    travel(realm, id);
    realm.parkPlayer(id);
    stepTimes(realm, 3);
    expect(findMartha(realm, other)?.mode).not.toBe('approach');
    realm.resumePlayer(id);
    realm.step();
    expect(findMartha(realm, id)?.mode).toBe('approach');
  });

  it('leaves its dialogue with Martha, and nothing comes of the line', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = awaitMarthaTalk(realm);
    giveInput(realm, id, { type: 'reply', choice: 0 });
    realm.step();
    const quests: readonly Quest[] = viewPlayer(realm, id)?.quests ?? [];
    expect(viewPlayer(realm, id)?.dialogue?.line).toBe(
      'dialogue.martha.confession',
    );
    realm.parkPlayer(id);
    realm.step();
    realm.resumePlayer(id);
    expect(viewPlayer(realm, id)?.dialogue).toBeNull();
    stepTimes(realm, 2);
    expect(
      viewPlayer(realm, id)?.quests.map((quest: Quest) => quest.toJSON()),
    ).toEqual(quests.map((quest: Quest) => quest.toJSON()));
    expect(
      viewPlayer(realm, id)?.quests.map((quest: Quest) => quest.toJSON()),
    ).toEqual([{ id: 'clovervale', stage: 'entered', isConfronted: false }]);
  });

  it('has Martha come over again and go on after what it told her', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = awaitMarthaTalk(realm);
    giveInput(realm, id, { type: 'reply', choice: 0 });
    realm.step();
    realm.parkPlayer(id);
    stepTimes(realm, SIMULATION_RATE);
    realm.resumePlayer(id);
    expect(viewPlayer(realm, id)?.dialogue).toBeNull();
    for (let step = 0; step < 60 * SIMULATION_RATE; step++) {
      if (viewPlayer(realm, id)?.dialogue !== null) {
        break;
      }
      realm.step();
    }
    expect(viewPlayer(realm, id)?.dialogue).toMatchObject({
      villager: 'martha',
      line: 'dialogue.martha.confession',
    });
    expect(
      viewPlayer(realm, id)?.quests.map((quest: Quest) => quest.toJSON()),
    ).toEqual([{ id: 'clovervale', stage: 'entered', isConfronted: false }]);
    const move = { type: 'reply', choice: 0, sequence: 1, after: 0 } as const;
    expect(realm.receiveInput(id, move)).toBe(true);
    stepTimes(realm, 2);
    expect(
      viewPlayer(realm, id)?.quests.map((quest: Quest) => quest.toJSON()),
    ).toEqual([{ id: 'clovervale', stage: 'entered', isConfronted: true }]);
  });

  it('has Martha open her talk again if it told her nothing', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = awaitMarthaTalk(realm);
    realm.parkPlayer(id);
    stepTimes(realm, SIMULATION_RATE);
    realm.resumePlayer(id);
    for (let step = 0; step < 60 * SIMULATION_RATE; step++) {
      if (viewPlayer(realm, id)?.dialogue !== null) {
        break;
      }
      realm.step();
    }
    expect(viewPlayer(realm, id)?.dialogue).toMatchObject({
      villager: 'martha',
      line: 'dialogue.martha.ask',
    });
  });

  it('is pushed out of the way by Toby once it is back', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    const [first, second] = TOBY_ENDS;
    walkInVillage(realm, id, {
      x: (first.x + second.x) / 2,
      z: (first.z + second.z) / 2,
    });
    const stopped: PlayerState = findPlayer(realm, id);
    realm.parkPlayer(id);
    stepTimes(realm, TOBY_LOOP_STEPS);
    realm.resumePlayer(id);
    for (let step = 0; step < TOBY_LOOP_STEPS; step++) {
      realm.step();
      const toby: GroundVector = findTobyPose(realm.stepCount);
      const { x, z }: PlayerState = findPlayer(realm, id);
      expect(Math.hypot(x - toby.x, z - toby.z)).toBeGreaterThan(
        TOBY_RADIUS + PLAYER_RADIUS - 1e-9,
      );
    }
    const pushed: PlayerState = findPlayer(realm, id);
    expect(
      Math.hypot(pushed.x - stopped.x, pushed.z - stopped.z),
    ).toBeGreaterThan(0.2);
  });

  it('is gone for good once it is taken out of the realm', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    realm.parkPlayer(id);
    realm.removePlayer(id);
    expect(realm.resumePlayer(id)).toBeNull();
    expect(findMap(realm, id)).toBeNull();
  });
});

describe('a realm in which every map is shared', () => {
  it('lets every player who goes down into the one cave', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom(), () => true);
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    goDown(realm, second);
    expect(findMap(realm, first)).toBe('cave');
    expect(realm.findWorld(first)).toBe(realm.findWorld(second));
    expect(listCompany(realm, first)).toEqual([first, second]);
  });

  it('keeps the cave for those still in it when one climbs up', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom(), () => true);
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    goDown(realm, second);
    const cave: World | null = realm.findWorld(second);
    walkToRope(realm, first);
    travel(realm, first);
    expect(findMap(realm, first)).toBe('village');
    expect(realm.findWorld(second)).toBe(cave);
    expect(listCompany(realm, second)).toEqual([second]);
    realm.removePlayer(second);
    expect(findMap(realm, second)).toBeNull();
    expect(listCompany(realm, first)).toEqual([first]);
  });
});

describe('what the realm has sent to each player', () => {
  it('tells a player in the village of the village alone', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    goDown(realm, id);
    const messages: ReadonlyMap<number, readonly ServerMessage[]> =
      realm.composeMessages();
    const [snapshot] = listSnapshots(messages.get(other) ?? []);
    expect(messages.get(other)?.[0]?.type).toBe('snapshot');
    expect(snapshot?.players.map((player: PlayerState) => player.id)).toEqual([
      other,
    ]);
    expect(snapshot?.monsters).toEqual([
      expect.objectContaining({ id: 1, kind: 'village-dog' }),
      expect.objectContaining({ id: 2, kind: 'martha' }),
    ]);
    const village: WorldItems | undefined = realm
      .findWorld(other)
      ?.describeItems();
    expect(snapshot?.clovers).toEqual(village?.clovers);
    expect(snapshot?.tobyFind).toBe(village?.tobyFind);
    expect(village?.tobyFind).not.toBeUndefined();
    expect(snapshot?.step).toBe(realm.stepCount);
  });

  it('tells a player in its cave of its cave alone', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    realm.addPlayer();
    goDown(realm, id);
    const messages: readonly ServerMessage[] =
      realm.composeMessages().get(id) ?? [];
    expect(messages[0]).toEqual(createMapMessage('cave'));
    expect(messages[1]?.type).toBe('snapshot');
    const [snapshot] = listSnapshots(messages);
    expect(
      snapshot?.monsters.map(({ id: dogId, kind, x, z }: MonsterState) => ({
        id: dogId,
        kind,
        x,
        z,
      })),
    ).toEqual(
      CAVE_DOG_HOMES.map((home: GroundVector, index: number) => ({
        id: index + 1,
        kind: 'cave-dog',
        x: home.x,
        z: home.z,
      })),
    );
    expect(snapshot).toMatchObject({
      step: realm.stepCount,
      clovers: [],
      items: [],
      looted: [],
    });
    expect(snapshot?.players.map((player: PlayerState) => player.id)).toEqual([
      id,
    ]);
    expect(snapshot?.own.motion).toMatchObject({
      x: CAVE_LANDING.x,
      z: CAVE_LANDING.z,
    });
    realm.step();
    const later: readonly ServerMessage[] =
      realm.composeMessages().get(id) ?? [];
    expect(later.map((message: ServerMessage) => message.type)).toEqual([
      'snapshot',
    ]);
  });

  it('tells a player who climbs up of the village again', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    const { id: other }: PlayerState = realm.addPlayer();
    goDown(realm, id);
    realm.composeMessages();
    walkToRope(realm, id);
    travel(realm, id);
    const messages: readonly ServerMessage[] =
      realm.composeMessages().get(id) ?? [];
    expect(realm.findWorld(id)?.map).toBe('village');
    expect(messages[0]).toEqual(createMapMessage('village'));
    const [snapshot] = listSnapshots(messages);
    expect(
      snapshot?.players.map((player: PlayerState) => player.id).sort(),
    ).toEqual([id, other].sort());
  });

  it('tells a player back in its cave of the cave again', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    goDown(realm, id);
    realm.composeMessages();
    realm.parkPlayer(id);
    realm.resumePlayer(id);
    const messages: readonly ServerMessage[] =
      realm.composeMessages().get(id) ?? [];
    expect(messages[0]).toEqual(createMapMessage('cave'));
  });

  it('tells nothing to a player who has left', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const { id }: PlayerState = realm.addPlayer();
    realm.removePlayer(id);
    expect(realm.composeMessages().has(id)).toBe(false);
  });
});

/**
 * Lists what the messages for a player tell it the players have said, as
 * the realm composes them.
 *
 * @param {(readonly ServerMessage[]) | undefined} messages - The
 *   messages.
 * @returns {SaidMessage[]} The said messages among them.
 */
function listSaid(
  messages: readonly ServerMessage[] | undefined,
): SaidMessage[] {
  return (messages ?? []).filter(
    (message: ServerMessage): message is SaidMessage =>
      message.type === 'said',
  );
}

describe('what a player of the realm says', () => {
  it('is sent to it and to a player beside it in the village, once', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    realm.receiveChat(first, createSayMessage('Hello there!'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    const said: SaidMessage[] = [
      { type: 'said', player: first, text: 'Hello there!' },
    ];
    expect(listSaid(composed.get(first))).toEqual(said);
    expect(listSaid(composed.get(second))).toEqual(said);
    realm.step();
    const later: Map<number, ServerMessage[]> = realm.composeMessages();
    expect(listSaid(later.get(first))).toEqual([]);
    expect(listSaid(later.get(second))).toEqual([]);
  });

  it('is not heard down in a cave when said in the village above', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    realm.receiveChat(second, createSayMessage('Anybody there?'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    expect(listSaid(composed.get(first))).toEqual([]);
    expect(listSaid(composed.get(second))).toHaveLength(1);
  });

  it('is heard in its own cave alone when said in a cave', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    goDown(realm, second);
    realm.receiveChat(first, createSayMessage('It is dark in here.'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    expect(listSaid(composed.get(first))).toEqual([
      { type: 'said', player: first, text: 'It is dark in here.' },
    ]);
    expect(listSaid(composed.get(second))).toEqual([]);
  });

  it('is held to one line in the time between two, from map to map', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const id: number = addDigger(realm);
    realm.receiveChat(id, createSayMessage('Down I go.'));
    goDown(realm, id);
    realm.composeMessages();
    realm.receiveChat(id, createSayMessage('Made it.'));
    expect(listSaid(realm.composeMessages().get(id))).toEqual([]);
  });
});

/**
 * Lists the phrases the messages for a player tell it the players have
 * said, as the realm composes them.
 *
 * @param {(readonly ServerMessage[]) | undefined} messages - The
 *   messages.
 * @returns {PhrasedMessage[]} The phrased messages among them.
 */
function listPhrased(
  messages: readonly ServerMessage[] | undefined,
): PhrasedMessage[] {
  return (messages ?? []).filter(
    (message: ServerMessage): message is PhrasedMessage =>
      message.type === 'phrased',
  );
}

describe('a phrase a player of the realm says', () => {
  it('is sent to it and to a player beside it in the village, once', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    realm.receiveChat(first, createPhraseMessage('askInn'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    const phrased: PhrasedMessage[] = [
      { type: 'phrased', player: first, code: 'askInn' },
    ];
    expect(listPhrased(composed.get(first))).toEqual(phrased);
    expect(listPhrased(composed.get(second))).toEqual(phrased);
    realm.step();
    const later: Map<number, ServerMessage[]> = realm.composeMessages();
    expect(listPhrased(later.get(first))).toEqual([]);
    expect(listPhrased(later.get(second))).toEqual([]);
  });

  it('is not heard down in a cave when said in the village above', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    goDown(realm, first);
    realm.receiveChat(second, createPhraseMessage('askInn'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    expect(listPhrased(composed.get(first))).toEqual([]);
    expect(listPhrased(composed.get(second))).toHaveLength(1);
  });

  it('is not sent to anyone if it is no phrase a player can say', () => {
    const realm = new Realm(RESIDENT_FACTORIES, createRandom());
    const [first, second] = addDiggers(realm);
    realm.receiveChat(first, createPhraseMessage('Hello there!'));
    const composed: Map<number, ServerMessage[]> = realm.composeMessages();
    for (const id of [first, second]) {
      expect(listPhrased(composed.get(id))).toEqual([]);
      expect(listSaid(composed.get(id))).toEqual([]);
    }
  });
});

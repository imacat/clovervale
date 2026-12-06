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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/5
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/simulation The simulation loop of the worlds, and the
 *   snapshots it sends the peers.
 */

import { WebSocket } from 'ws';

import {
  SIMULATION_RATE,
  SNAPSHOT_RATE,
  STEP_MILLISECONDS,
  encodeServerMessage,
} from '@clovervale/shared';
import type { ServerMessage } from '@clovervale/shared';

import type { Realm } from './realm.ts';

/** The number of simulation steps from one snapshot to the next. */
const STEPS_PER_SNAPSHOT: number = SIMULATION_RATE / SNAPSHOT_RATE;

/**
 * The most simulation steps one catch-up may take, so that a stalled server
 * does not block everything else to replay the stall.
 */
const CATCH_UP_LIMIT: number = SIMULATION_RATE;

/**
 * Keeps the simulation of the worlds going at its fixed rate, and sends
 * every peer what the realm composes for its player at the snapshot rate,
 * as {@link Realm.composeMessages} tells.  A message that
 * several peers are sent alike is encoded once.  A peer that has more than
 * its limit waiting to be sent when it is due another snapshot is dropped
 * instead.  When the server has fallen more than a second behind, as after
 * a stall, the time beyond that is skipped instead of simulated.
 *
 * @param {Realm} realm - The worlds to simulate.
 * @param {ReadonlyMap<WebSocket, number>} playerIds - The identifiers of
 *   the players of the connected peers, by their connections.
 * @param {number} unsentLimit - The most bytes that may wait to be sent to
 *   a peer.
 * @returns {() => void} Stops the simulation and the snapshots.
 */
export function runSimulation(
  realm: Realm,
  playerIds: ReadonlyMap<WebSocket, number>,
  unsentLimit: number,
): () => void {
  let startTime: number = performance.now();
  let timer: NodeJS.Timeout;
  const catchUp = (): void => {
    let dueCount: number = Math.floor(
      (performance.now() - startTime) / STEP_MILLISECONDS,
    );
    const excess: number = dueCount - realm.stepCount - CATCH_UP_LIMIT;
    if (excess > 0) {
      startTime += excess * STEP_MILLISECONDS;
      dueCount -= excess;
    }
    let isSnapshotDue = false;
    while (realm.stepCount < dueCount) {
      realm.step();
      isSnapshotDue ||= realm.stepCount % STEPS_PER_SNAPSHOT === 0;
    }
    if (isSnapshotDue) {
      sendSnapshots(realm, playerIds, unsentLimit);
    }
    const nextTime: number =
      startTime + (realm.stepCount + 1) * STEP_MILLISECONDS;
    timer = setTimeout(catchUp, Math.max(nextTime - performance.now(), 0));
  };
  timer = setTimeout(catchUp, STEP_MILLISECONDS);
  return () => {
    clearTimeout(timer);
  };
}

/**
 * Sends every open peer what the realm composes for its player now, as
 * {@link Realm.composeMessages} tells.  A message that several peers are
 * sent alike is encoded once.  A peer that has more than its limit waiting
 * to be sent is dropped instead.
 *
 * @param {Realm} realm - The worlds whose snapshots to send.
 * @param {ReadonlyMap<WebSocket, number>} playerIds - The identifiers of
 *   the players of the connected peers, by their connections.
 * @param {number} unsentLimit - The most bytes that may wait to be sent to
 *   a peer.
 * @throws {Error} If the player of an open peer is in no world.
 */
function sendSnapshots(
  realm: Realm,
  playerIds: ReadonlyMap<WebSocket, number>,
  unsentLimit: number,
): void {
  const composed: Map<number, ServerMessage[]> = realm.composeMessages();
  const encoded = new Map<ServerMessage, string>();
  for (const [socket, id] of playerIds) {
    if (socket.readyState !== WebSocket.OPEN) {
      continue;
    }
    if (socket.bufferedAmount > unsentLimit) {
      socket.terminate();
      continue;
    }
    const messages: ServerMessage[] | undefined = composed.get(id);
    if (messages === undefined) {
      throw new Error(`Player ${String(id)} is in no world.`);
    }
    for (const message of messages) {
      let data: string | undefined = encoded.get(message);
      if (data === undefined) {
        data = encodeServerMessage(message);
        encoded.set(message, data);
      }
      socket.send(data);
    }
  }
}

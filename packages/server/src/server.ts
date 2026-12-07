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
 * @module server/server The WebSocket game server.
 */

import type { IncomingMessage, Server } from 'node:http';

import { WebSocket, WebSocketServer } from 'ws';
import type { RawData } from 'ws';

import {
  SERVER_FULL_CLOSE_CODE,
  SIMULATION_RATE,
  createWelcomeMessage,
  decodeClientMessage,
  encodeServerMessage,
  readResumeProtocol,
} from '@clovervale/shared';
import type { ClientMessage, DayCycle } from '@clovervale/shared';
import { AnonymousSource, log } from '@clovervale/shared/node';

import { isChatMessage } from './chat-channels.ts';
import { isBotRequest, openListener, readPeerAddress } from './listener.ts';
import { MessageAllowance } from './message-allowance.ts';
import type { Player } from './player.ts';
import { Realm } from './realm.ts';
import { RESIDENT_FACTORIES } from './resident-factories.ts';
import { Sessions } from './sessions.ts';
import { runSimulation } from './simulation.ts';

/** A running game server. */
export interface RunningServer {
  /**
   * The TCP port the server is listening on, or `null` if it is listening
   * on a Unix socket file.
   */
  readonly port: number | null;
  /**
   * The Unix socket file the server is listening on, or `null` if it is
   * listening on a TCP port.
   */
  readonly socketPath: string | null;
  /**
   * Stops the server and disconnects every peer, and releases every
   * player, those of the peers that have dropped among them.
   *
   * The Unix socket file of the server, if it has one, is removed.
   *
   * @returns {Promise<void>} A promise settled once the server has stopped.
   */
  stop(): Promise<void>;
}

/**
 * How long a server bears with its peers before it drops them, how fast
 * they may send it messages, and how long it keeps the player of a peer
 * that has dropped.
 */
export interface PeerLimits {
  /**
   * How often every peer is pinged, in milliseconds.  A peer that has not
   * answered by the next ping is dropped.
   */
  readonly heartbeatInterval: number;
  /**
   * The most bytes that may wait to be sent to a peer.  A peer that has
   * more waiting is dropped.
   */
  readonly unsentLimit: number;
  /**
   * How long the player of a peer whose connection has closed is kept for
   * a peer to have it back with its token, in milliseconds; 0 lets it go at
   * once.
   */
  readonly resumeWindow: number;
  /**
   * How many messages a peer may send a second over a long time.  A peer
   * earns that many a second, up to its burst, and spends one with every
   * message; a peer that sends one it has not earned is disconnected.
   */
  readonly messageRate: number;
  /**
   * The most messages a peer may send at once, which it has earned when it
   * connects.
   */
  readonly messageBurst: number;
}

/**
 * How long a server bears with its peers unless it is told otherwise: a
 * peer that has gone silent is dropped within half a minute, and one that
 * has fallen a megabyte behind, many seconds of snapshots, is dropped.  The
 * player of a peer that has dropped is kept for five minutes.  A peer may
 * send a quarter more messages than the one input a step a client sends, so
 * that a client whose clock runs fast is never disconnected.  It may also
 * send as many at once as the inputs of ten seconds, which pile up while a
 * connection stalls.
 */
export const DEFAULT_PEER_LIMITS: PeerLimits = {
  heartbeatInterval: 15_000,
  unsentLimit: 1024 * 1024,
  resumeWindow: 5 * 60_000,
  messageRate: SIMULATION_RATE * 1.25,
  messageBurst: SIMULATION_RATE * 10,
};

/** The most peers a server takes at once unless it is told otherwise. */
export const DEFAULT_MAX_CONNECTIONS = 32;

/**
 * The most bytes a message from a peer may have.  The longest message a
 * client sends is the longest line a player may say, each character of
 * which may take the six bytes of an escape: some 600 bytes in all.
 */
const MESSAGE_SIZE_LIMIT = 4096;

/** The WebSocket status code for a peer that breaks the protocol. */
const POLICY_VIOLATION = 1008;

/**
 * The WebSocket status code for a peer whose player another peer has taken
 * over.
 */
const NORMAL_CLOSURE = 1000;

/**
 * Starts a game server.
 *
 * Every peer that connects gets a player of its own in the village, which
 * it is welcomed with and steers with its messages.  The welcome also tells
 * the peer how the day goes, and gives it a token of its own, which no
 * welcome gave before.
 *
 * When the connection of a peer closes, its player leaves the world it is
 * in, as {@link Realm.parkPlayer} tells, and is kept for as long as the
 * limits tell, after which it leaves the game.  A peer that connects with
 * the token of a player kept, as `createResumeProtocol` names it, has that
 * player back where it left, as {@link Realm.resumePlayer} tells.  It is
 * welcomed with the player and with a new token, and the old token no
 * longer stands for the player.  A peer that connects with the token of a
 * player whose peer is still connected takes the player over, and the other
 * peer is disconnected, as if it had dropped and come back.  A peer that
 * connects with any other token, or with none, gets a new player.
 *
 * A peer that sends anything but well-formed
 * client messages, or inputs that are not numbered upward, or more inputs
 * than can wait for their turn, is disconnected.  A line or a phrase a
 * peer has its player say is heard as {@link Realm.receiveChat} tells, and
 * a peer that tells its player has closed the scroll of the ending has its
 * player have seen it, as {@link Realm.noteEndingSeen} tells.  A peer
 * that tells its player has read a quest in its journal has its player
 * have read it, as {@link Realm.noteQuestRead} tells.  A peer
 * that asks for another appearance has its player take it on, for every
 * peer to see, as {@link Realm.changeAppearance} tells.  A peer
 * that tells its player quits the game has its player leave at once,
 * its token with it, and is disconnected.
 * Every peer is sent what
 * {@link Realm.composeMessages} composes for its player, again and again
 * as the simulation of the worlds goes on: snapshots of the world its
 * player is in and the events that happen there.  Whenever the map its
 * player is in changes, the peer is first told which map that is.  A slash
 * that names the time of the world its peer showed is judged on the world
 * as it was then, as far as the world allows.
 *
 * A peer that sends a message longer than any client sends, or anything
 * that breaks the WebSocket protocol, is disconnected.  So is a peer that
 * sends messages faster than it may, that does not answer the pings of the
 * server in time, or that falls too far behind with what it is sent, as the
 * limits tell.
 *
 * A peer that connects for a new player while the server already holds as
 * many players as it takes, whether their peers are connected or have
 * dropped, is closed with {@link SERVER_FULL_CLOSE_CODE}, and gets no
 * player.  A peer that connects with the token of a player held is never
 * turned away.
 *
 * The log tells when a peer connects for a new player or has its player
 * back, and when it is turned away.  It also tells when a peer has its
 * player quit the game, when a peer disconnects, whether on its own or
 * taken over, and when a player is let go after its peer has been away too
 * long, and when a player finishes the game.  None of these is told of a
 * bot: a peer that connects with the Authorization header `Bearer <key>`,
 * where the key is the secret key the bots connect with.
 *
 * A Unix socket file is created for its owner and its group to connect to.
 * A socket file that nothing listens on anymore is replaced.
 *
 * @param {number | string} target - The TCP port to listen on, or 0 for any
 *   free port, or the path of the Unix socket file to listen on.
 * @param {DayCycle} day - How the time of day goes, counted from step 0
 *   of the simulation.
 * @param {PeerLimits} limits - How long the server bears with its peers,
 *   and keeps the players of those that drop.
 * @param {number} maxConnections - The most players the server holds at
 *   once; 0 turns every peer away.
 * @param {string | null} [botKey] - The secret key the bots connect with,
 *   or `null` if there are no bots to tell, by default.
 * @returns {Promise<RunningServer>} The running server.
 * @throws {Error} If the server cannot listen there: the port is taken,
 *   another server is listening on the socket file, or the path of the
 *   socket file is taken by something that is not a socket.
 */
export async function startServer(
  target: number | string,
  day: DayCycle,
  limits: PeerLimits,
  maxConnections: number,
  botKey: string | null = null,
): Promise<RunningServer> {
  const listener: Server = await openListener(target);
  const sockets = new WebSocketServer({
    server: listener,
    maxPayload: MESSAGE_SIZE_LIMIT,
  });
  const realm = new Realm(RESIDENT_FACTORIES);
  const playerIds = new Map<WebSocket, number>();
  // The players that quit the game, whose sessions end without expiring.
  const quitting = new Set<number>();
  const sessions = new Sessions(limits.resumeWindow, (id: number) => {
    const player: Player = realm.findPlayer(id);
    realm.removePlayer(id);
    if (!quitting.delete(id)) {
      log('info', 'Session expired; player removed.', player);
    }
  });
  /**
   * Takes the player of a peer out of its world, as its connection closes
   * or another peer takes it over, to be kept for a while.
   *
   * @param {WebSocket} socket - The connection of the peer.
   * @param {number} id - The identifier of its player.
   */
  const parkPlayer = (socket: WebSocket, id: number): void => {
    playerIds.delete(socket);
    realm.parkPlayer(id);
  };
  sockets.on('connection', (socket: WebSocket, request: IncomingMessage) => {
    const peerAddress: string | null = readPeerAddress(request);
    const playerId: number | null = admitPeer(
      socket,
      realm,
      sessions,
      playerIds,
      maxConnections,
      parkPlayer,
      peerAddress,
      isBotRequest(request, botKey),
    );
    if (playerId === null) {
      return;
    }
    // The player of the peer once it has quit the game, or else `null`.
    let quitter: Player | null = null;
    const allowance = new MessageAllowance(
      limits.messageRate,
      limits.messageBurst,
    );
    socket.on('message', (data: RawData) => {
      if (
        socket.readyState !== WebSocket.OPEN ||
        playerIds.get(socket) !== playerId
      ) {
        return;
      }
      if (!allowance.spend()) {
        socket.close(POLICY_VIOLATION, 'The messages come too fast.');
        return;
      }
      const message: ClientMessage | null = readMessage(socket, data);
      if (message === null) {
        return;
      }
      dispatchMessage(realm, playerId, message, socket, () => {
        parkPlayer(socket, playerId);
        quitter = realm.findPlayer(playerId);
        log('info', 'Quit the game.', quitter);
        quitting.add(playerId);
        sessions.remove(playerId);
      });
    });
    socket.on('close', () => {
      if (playerIds.get(socket) === playerId) {
        parkPlayer(socket, playerId);
        log('info', 'Disconnected.', realm.findPlayer(playerId));
        sessions.park(playerId);
      } else if (quitter !== null) {
        log('info', 'Disconnected.', quitter);
      }
    });
    socket.on('error', () => {
      socket.terminate();
    });
    socket.send(
      encodeServerMessage(
        createWelcomeMessage(playerId, day, sessions.issue(playerId)),
      ),
    );
  });
  const stopHeartbeat: () => void = keepHeartbeat(
    sockets,
    limits.heartbeatInterval,
  );
  const stopSimulation: () => void = runSimulation(
    realm,
    playerIds,
    limits.unsentLimit,
  );
  const address = listener.address();
  return {
    port: address === null || typeof address === 'string' ? null : address.port,
    socketPath: typeof target === 'string' ? target : null,
    stop: () => {
      stopHeartbeat();
      stopSimulation();
      const stopped: Promise<void> = stopServer(sockets, listener);
      sessions.clear();
      return stopped;
    },
  };
}

/**
 * Gives a peer that has just connected its player: the one its token stands
 * for, taken over from any other peer that has it, or a new one.
 *
 * A peer that connects for a new player while the server already holds as
 * many players as it takes is closed with {@link SERVER_FULL_CLOSE_CODE},
 * and gets no player.  Another peer whose player is taken over is
 * disconnected, its player parked first.  The player is given the IP
 * address of the peer, and is left out of the log if the peer is a bot.
 * The log tells whether the peer is turned away, has a new player, or has
 * its player back, and when another peer is disconnected, but none of
 * these of a bot.
 *
 * @param {WebSocket} socket - The connection of the peer.
 * @param {Realm} realm - The worlds the players are in.
 * @param {Sessions} sessions - The players the server holds.
 * @param {Map<WebSocket, number>} playerIds - The identifiers of the
 *   players of the connected peers, by their connections, which the peer is
 *   added to.
 * @param {number} maxConnections - The most players the server holds at
 *   once.
 * @param {(socket: WebSocket, id: number) => void} parkPlayer - Parks the
 *   player of another peer whose player is taken over.
 * @param {string | null} peerAddress - The IP address of the peer, or
 *   `null` if it is unknown.
 * @param {boolean} isBot - Whether the peer is a bot.
 * @returns {number | null} The identifier of the player of the peer, or
 *   `null` if the peer is turned away.
 */
function admitPeer(
  socket: WebSocket,
  realm: Realm,
  sessions: Sessions,
  playerIds: Map<WebSocket, number>,
  maxConnections: number,
  parkPlayer: (socket: WebSocket, id: number) => void,
  peerAddress: string | null,
  isBot: boolean,
): number | null {
  const resumed: number | null = sessions.claim(
    readResumeProtocol(socket.protocol),
  );
  if (resumed === null && sessions.size >= maxConnections) {
    socket.on('error', () => {
      socket.terminate();
    });
    socket.close(SERVER_FULL_CLOSE_CODE, 'The village is full.');
    log(
      'info',
      'Turned away: server full.',
      new AnonymousSource(peerAddress, isBot),
    );
    return null;
  }
  if (resumed !== null) {
    for (const [other, id] of playerIds) {
      if (id === resumed) {
        parkPlayer(other, id);
        other.close(NORMAL_CLOSURE, 'The player is played elsewhere.');
        log('info', 'Disconnected.', realm.findPlayer(id));
      }
    }
    realm.resumePlayer(resumed);
  }
  const playerId: number = resumed ?? realm.addPlayer().id;
  playerIds.set(socket, playerId);
  realm.notePeerAddress(playerId, peerAddress);
  realm.findPlayer(playerId).isSilent = isBot;
  const how: string =
    resumed === null ? 'Connected as a new player.' : 'Reconnected, resuming.';
  log('info', how, realm.findPlayer(playerId));
  return playerId;
}

/**
 * Decodes a message received from a peer, and disconnects the peer if it is
 * not a well-formed client message.
 *
 * @param {WebSocket} socket - The connection of the peer.
 * @param {RawData} data - The message as received.
 * @returns {ClientMessage | null} The message, or `null` if it is malformed.
 */
function readMessage(socket: WebSocket, data: RawData): ClientMessage | null {
  try {
    return decodeClientMessage(readText(data));
  } catch {
    socket.close(POLICY_VIOLATION, 'The message is malformed.');
    return null;
  }
}

/**
 * Hands a message from a peer to the realm for its player, by its type.
 *
 * A peer that tells its player quits the game has it leave and is
 * disconnected, and a peer that sends an input out of turn is disconnected.
 *
 * @param {Realm} realm - The worlds the player is in.
 * @param {number} playerId - The identifier of the player of the peer.
 * @param {ClientMessage} message - The message.
 * @param {WebSocket} socket - The connection of the peer.
 * @param {() => void} leave - Has the player leave the game, before its
 *   peer is disconnected for quitting.
 */
function dispatchMessage(
  realm: Realm,
  playerId: number,
  message: ClientMessage,
  socket: WebSocket,
  leave: () => void,
): void {
  if (isChatMessage(message)) {
    realm.receiveChat(playerId, message);
    return;
  }
  if (message.type === 'ending-seen') {
    realm.noteEndingSeen(playerId);
    return;
  }
  if (message.type === 'quest-read') {
    realm.noteQuestRead(playerId, message.quest);
    return;
  }
  if (message.type === 'look') {
    realm.changeAppearance(playerId, message.appearance);
    return;
  }
  if (message.type === 'quit') {
    leave();
    socket.close(NORMAL_CLOSURE, 'The player has left.');
    return;
  }
  if (!realm.receiveInput(playerId, message)) {
    socket.close(POLICY_VIOLATION, 'The input is out of turn.');
  }
}

/**
 * Reads the text of a message received from a peer.
 *
 * @param {RawData} data - The message as received.
 * @returns {string} The text of the message.
 */
function readText(data: RawData): string {
  // A socket hands a message over in fragments only if it is set to.
  return new TextDecoder().decode(data as Buffer | ArrayBuffer);
}

/**
 * Pings every peer again and again, and drops a peer that has not answered
 * by the next ping.
 *
 * @param {WebSocketServer} sockets - The WebSocket server the peers are
 *   connected to.
 * @param {number} interval - How often to ping, in milliseconds.
 * @returns {() => void} Stops the pings.
 */
function keepHeartbeat(
  sockets: WebSocketServer,
  interval: number,
): () => void {
  const answered = new WeakSet<WebSocket>();
  sockets.on('connection', (socket: WebSocket) => {
    answered.add(socket);
    socket.on('pong', () => {
      answered.add(socket);
    });
  });
  const timer: NodeJS.Timeout = setInterval(() => {
    for (const socket of sockets.clients) {
      if (answered.delete(socket)) {
        socket.ping();
      } else {
        socket.terminate();
      }
    }
  }, interval);
  return () => {
    clearInterval(timer);
  };
}

/**
 * Stops a game server and disconnects every peer.
 *
 * @param {WebSocketServer} sockets - The WebSocket server the peers are
 *   connected to.
 * @param {Server} listener - The HTTP server the WebSocket server listens
 *   through.
 * @returns {Promise<void>} A promise settled once the server has stopped.
 */
function stopServer(sockets: WebSocketServer, listener: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    for (const socket of sockets.clients) {
      socket.terminate();
    }
    sockets.close();
    listener.close((error) => {
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    });
    listener.closeAllConnections();
  });
}

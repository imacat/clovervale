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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/23
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/talks The talks of the players with the villagers of a
 *   world, and what comes of them.
 */

import { getVillager, hasServerWords } from '@clovervale/shared';
import type { DialogueView, VillagerId } from '@clovervale/shared';

import {
  chooseChatter,
  findApproach,
  findOpening,
  findReplyNode,
  getDialogueNode,
} from './dialogue.ts';
import type { DialogueNode, DialogueReply } from './dialogue.ts';
import type { ItemKeeper } from './item-keeper.ts';
import type { Outbox } from './outbox.ts';
import type { Dialogue, DialogueOrigin, Player } from './player.ts';
import type { StoryTeller } from './story.ts';

/** What a line comes of that opens a talk of the player. */
const OPENING: DialogueOrigin = { type: 'opening' };

/** What a line comes of that a villager says as it comes up to a player. */
const APPROACH: DialogueOrigin = { type: 'approach' };

/**
 * What comes of a talk a player keeps as it meets the villager again: it
 * goes on after the reply chosen in it, the reply leads to no line now,
 * or there is nothing to go on with, as there is not for a talk with
 * nothing answered.
 */
type KeptTalkOutcome = 'resumed' | 'lost' | 'none';

/**
 * The talks of the players with the villagers of a world: the lines the
 * villagers say, the replies of the players, and what the lines bring
 * about.
 *
 * What a line of a dialogue brings about comes about once the player
 * answers it, with any reply it is offered, or any at all to a line that
 * offers none, even one that ends the dialogue, and before the line the
 * reply leads to is found; it never comes about if the dialogue ends
 * before the player answers.  What a line said in passing brings about
 * comes about as it is said.  Either way, the villager may tell the player
 * who it is; may take an item of the kind it names out of the inventory of
 * the player, the items after it closing up; may take as many of its
 * silver coins as it names, or all it has if it has fewer; may then give
 * it an item, which is laid at its feet as if put down if its inventory
 * has no room for it; may then have the player reach the end of the story,
 * if it has not before, in this world or another; may then move the player
 * somewhere else in the world at once, out of anything it was doing, which
 * its peer draws as a jump; and may then tell its listeners of an event of
 * the story of the player, as {@link StoryTeller.tell} tells.
 *
 * Every line of a quest a villager says to a player, in a dialogue as it
 * is said or in passing, is jotted in the journal of the player, as the
 * book of its quests, {@link Player.book}, jots it, and so is every reply
 * the player chooses to such a line, as it answers, before anything the
 * line brings about comes about.  Small talk is not.
 */
export class Talks {
  readonly #items: ItemKeeper;
  /** What the players of the world are still to be told. */
  readonly #outbox: Outbox;
  /** Gives a random number from 0 up to but not including 1. */
  readonly #drawRandom: () => number;
  /** Finds a villager of the world, as one who tells of the story. */
  readonly #findTeller: (id: VillagerId) => StoryTeller | undefined;

  /**
   * Starts the talks of a world.
   *
   * @param {ItemKeeper} items - What there is to pick in the world, where
   *   an item given to a player without room is laid.
   * @param {Outbox} outbox - What the players of the world are still to be
   *   told, where a line said in passing is kept.
   * @param {() => number} drawRandom - Gives a random number from 0 up to
   *   but not including 1, for the chatter of the villagers.
   * @param {(id: VillagerId) => StoryTeller | undefined} findTeller - Finds
   *   a villager of the world, which tells of the events of the story the
   *   lines it says bring about.
   */
  constructor(
    items: ItemKeeper,
    outbox: Outbox,
    drawRandom: () => number,
    findTeller: (id: VillagerId) => StoryTeller | undefined,
  ) {
    this.#items = items;
    this.#outbox = outbox;
    this.#drawRandom = drawRandom;
    this.#findTeller = findTeller;
  }

  /**
   * Starts a talk of a player to a villager.
   *
   * A talk to a villager whose words the server chooses for the player, as
   * {@link hasServerWords} tells, opens with the first of the openings of
   * its script whose condition holds of the player, as {@link findOpening}
   * finds, or else with a line of its chatter, as {@link chooseChatter}
   * chooses, if any: a line said in passing is kept for the player to be
   * told once, and what it brings about comes about at once, and any other
   * line starts a dialogue, of which nothing comes about until the player
   * answers it.  Any other talk changes nothing.  A player that keeps a
   * talk with the villager in which it answered anything goes on with that
   * talk instead, as {@link Talks.resume} tells, unless the reply it chose
   * leads to no line now, when the talk opens afresh as if it kept none.
   *
   * @param {Player} player - The player.
   * @param {VillagerId} villager - The villager.
   */
  start(player: Player, villager: VillagerId): void {
    if (this.#goOnKeptTalk(player, villager) === 'resumed') {
      return;
    }
    if (!hasServerWords(getVillager(villager), player.quests)) {
      return;
    }
    const opening: string | null =
      findOpening(villager, player) ??
      chooseChatter(villager, player, this.#drawRandom);
    if (opening === null) {
      return;
    }
    const node: DialogueNode = getDialogueNode(villager, opening);
    if (node.isRemark === true) {
      this.#outbox.addSpeech(player.id, { villager, line: node.line });
      jotLine(player, villager, node);
      this.#bringAbout(player, villager, node);
      return;
    }
    say(player, villager, opening, OPENING, false);
  }

  /**
   * Has a player that keeps a talk, as {@link Player.keptTalk} tells, go on
   * with it now, and keep it no more: a talk the player opened and answered
   * nothing of opens again, as {@link Talks.start} tells, and one in which
   * the player chose a reply goes on to the line the reply leads to, as
   * {@link findReplyNode} tells of the player as it stands now, or ends.  A
   * talk the villager opened as it came up to the player, of which the
   * player answered nothing, does not go on.  Nothing that was to come
   * about of a line the player had not answered has come about.
   *
   * @param {Player} player - The player, in no dialogue.
   */
  resume(player: Player): void {
    const kept: Dialogue | null = player.keptTalk;
    if (
      kept !== null &&
      this.#goOnKeptTalk(player, kept.villager) === 'none' &&
      kept.origin.type === 'opening'
    ) {
      this.start(player, kept.villager);
    }
  }

  /**
   * Has a villager who has come up to a player start a dialogue with it,
   * with the first of the approaches of its script whose condition holds
   * of the player, as {@link findApproach} finds, if any, of which nothing
   * comes about until the player answers it.  A player that keeps a talk
   * with the villager in which it answered anything goes on with that talk
   * instead, as {@link Talks.resume} tells.
   *
   * @param {Player} player - The player.
   * @param {VillagerId} villager - The villager.
   */
  approach(player: Player, villager: VillagerId): void {
    if (this.#goOnKeptTalk(player, villager) !== 'none') {
      return;
    }
    const approach: string | null = findApproach(villager, player);
    if (approach !== null) {
      say(player, villager, approach, APPROACH, true);
    }
  }

  /**
   * Has a player answer the line said to it in its dialogue, if it is in
   * one: what the line brings about comes about first, as {@link Talks}
   * tells, and then the dialogue goes on to the line the reply leads to,
   * as {@link findReplyNode} tells of the player as it then stands, or
   * ends.  A reply that names none of those offered does nothing.
   *
   * @param {Player} player - The player.
   * @param {number} choice - The number of the reply among those offered,
   *   from 0.
   */
  answer(player: Player, choice: number): void {
    const { dialogue } = player;
    if (dialogue === null) {
      return;
    }
    const { villager } = dialogue;
    const node: DialogueNode = getDialogueNode(villager, dialogue.node);
    const reply: DialogueReply | undefined = node.replies[choice];
    if (node.replies.length > 0 && reply === undefined) {
      return;
    }
    if (reply !== undefined && node.quest !== undefined) {
      player.book.jot({
        type: 'reply',
        quest: node.quest,
        villager,
        reply: reply.text,
      });
    }
    this.#bringAbout(player, villager, node);
    const next: string | null | undefined = findReplyNode(
      villager,
      dialogue.node,
      choice,
      player,
    );
    if (next === null) {
      player.leaveDialogue();
    } else if (next !== undefined) {
      say(
        player,
        villager,
        next,
        { type: 'reply', node: dialogue.node, choice },
        dialogue.isApproach,
      );
    }
  }

  /**
   * Has a player that keeps a talk with a villager keep it no more, and go
   * on with it after the reply it last chose in it, if it chose any.
   *
   * @param {Player} player - The player.
   * @param {VillagerId} villager - The villager.
   * @returns {KeptTalkOutcome} What came of the talk kept: `resumed` if it
   *   went on after a reply, `lost` if the reply leads to no line now, and
   *   `none` if the player kept no talk with the villager, or answered
   *   nothing of it.
   */
  #goOnKeptTalk(player: Player, villager: VillagerId): KeptTalkOutcome {
    const kept: Dialogue | null = player.keptTalk;
    if (kept?.villager !== villager) {
      return 'none';
    }
    player.dropKeptTalk();
    const { origin, isApproach } = kept;
    if (origin.type !== 'reply') {
      return 'none';
    }
    const next: string | null | undefined = findReplyNode(
      villager,
      origin.node,
      origin.choice,
      player,
    );
    if (typeof next !== 'string') {
      return 'lost';
    }
    say(player, villager, next, origin, isApproach);
    return 'resumed';
  }

  /**
   * Has what comes of a line come, once it is said in passing to a player,
   * or once the player answers it.
   *
   * @param {Player} player - The player.
   * @param {VillagerId} villager - The villager who says it.
   * @param {DialogueNode} node - The line.
   */
  #bringAbout(player: Player, villager: VillagerId, node: DialogueNode): void {
    const {
      introduces = false,
      takes,
      charges = 0,
      gives,
      endsStory = false,
      moves,
      emits,
    } = node.outcome ?? {};
    if (introduces) {
      player.meet(villager);
    }
    if (takes !== undefined) {
      player.takeItem(takes);
    }
    player.paySilver(charges);
    if (gives !== undefined) {
      this.#items.give(player, gives);
    }
    if (endsStory) {
      player.reachEnding();
    }
    if (moves !== undefined) {
      player.mover.relocate(moves, moves.yaw);
    }
    if (emits !== undefined) {
      this.#findTeller(villager)?.tell(emits, player.id);
    }
  }
}

/**
 * Has a villager say a line of a dialogue to a player, which the player is
 * in from then on, as {@link Player.enterDialogue} tells, and jots the
 * line in the journal of the player if it is of a quest.
 *
 * @param {Player} player - The player.
 * @param {VillagerId} villager - The villager.
 * @param {string} name - The name of the node of the line.
 * @param {DialogueOrigin} origin - What the line comes of.
 * @param {boolean} isApproach - Whether the villager opened the dialogue by
 *   coming up to the player.
 */
function say(
  player: Player,
  villager: VillagerId,
  name: string,
  origin: DialogueOrigin,
  isApproach: boolean,
): void {
  player.enterDialogue(villager, name, origin, isApproach);
  jotLine(player, villager, getDialogueNode(villager, name));
}

/**
 * Jots a line a villager says to a player in the journal of the player, as
 * the book of its quests, {@link Player.book}, jots it, if it is of a
 * quest.
 *
 * @param {Player} player - The player.
 * @param {VillagerId} villager - The villager.
 * @param {DialogueNode} node - The line.
 */
function jotLine(
  player: Player,
  villager: VillagerId,
  node: DialogueNode,
): void {
  if (node.quest !== undefined) {
    player.book.jot({
      type: 'line',
      quest: node.quest,
      villager,
      line: node.line,
    });
  }
}

/**
 * Describes a dialogue a player is in, as the player is to be told of it.
 *
 * @param {Dialogue} dialogue - The dialogue.
 * @returns {DialogueView} The dialogue as it stands.
 */
export function describeDialogue(dialogue: Dialogue): DialogueView {
  const node: DialogueNode = getDialogueNode(dialogue.villager, dialogue.node);
  return {
    villager: dialogue.villager,
    line: node.line,
    replies: node.replies.map((reply: DialogueReply) => reply.text),
    turn: dialogue.turn,
  };
}

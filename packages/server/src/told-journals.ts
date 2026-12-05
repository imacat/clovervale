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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/3
// AI assistance: Claude Code (Anthropic)

/**
 * @module server/told-journals How much of the journal of its player each
 *   peer has been told.
 */

import { createJournalMessage } from '@clovervale/shared';
import type {
  JournalEntry,
  JournalMessage,
  Quest,
  QuestId,
} from '@clovervale/shared';

/**
 * How much of the journal of its player each peer has been told: how many
 * entries of each quest, only of the quests the player has opened.  A peer
 * is told nothing of a quest its player has not opened, until it opens it.
 * The peer is then told the whole journal again if the quest has any
 * entries, so that they stand in the order the player was shown them.
 */
export class ToldJournals {
  /** The number of entries each peer has been told, by quest. */
  readonly #counts = new Map<number, ReadonlyMap<QuestId, number>>();

  /**
   * Tells the peer of a player what it has not been told of the journal of
   * the player, of the quests the player has opened: the whole journal of
   * those quests, if the peer has been told none of it since it was last
   * forgotten, even if there is nothing in it, or if a quest with entries
   * has been opened since it was last told; or else the entries added
   * since, if any.
   *
   * @param {number} id - The identifier of the player.
   * @param {readonly Quest[]} quests - The quests the player has opened.
   * @param {readonly JournalEntry[]} journal - The whole journal of the
   *   player, in order, of any quest.
   * @returns {JournalMessage | null} The message to send the peer, or
   *   `null` if it has been told everything already.
   */
  tell(
    id: number,
    quests: readonly Quest[],
    journal: readonly JournalEntry[],
  ): JournalMessage | null {
    const told: ReadonlyMap<QuestId, number> | undefined =
      this.#counts.get(id);
    const opened = new Set<QuestId>(quests.map((quest: Quest) => quest.id));
    const counts = new Map<QuestId, number>(
      [...opened].map((quest: QuestId): [QuestId, number] => [quest, 0]),
    );
    const fresh: JournalEntry[] = [];
    for (const entry of journal) {
      if (!opened.has(entry.quest)) {
        continue;
      }
      const count: number = (counts.get(entry.quest) ?? 0) + 1;
      counts.set(entry.quest, count);
      if (count > (told?.get(entry.quest) ?? 0)) {
        fresh.push(entry);
      }
    }
    this.#counts.set(id, counts);
    const isOpenedWithEntries: boolean = [...counts].some(
      ([quest, count]: [QuestId, number]) => count > 0 && !told?.has(quest),
    );
    if (told === undefined || isOpenedWithEntries) {
      return createJournalMessage(
        journal.filter((entry: JournalEntry) => opened.has(entry.quest)),
        true,
      );
    }
    return fresh.length === 0 ? null : createJournalMessage(fresh, false);
  }

  /**
   * Forgets how much of the journal the peer of a player was told, as the
   * player has left, so that a peer that has it back is told it whole.
   *
   * @param {number} id - The identifier of the player.
   */
  forget(id: number): void {
    this.#counts.delete(id);
  }
}

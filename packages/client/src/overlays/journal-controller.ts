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
 * @module client/overlays/journal-controller The journal of the quests of
 *   the player of the page over play, with what shows it on the page.
 */

import type {
  JournalEntry,
  Quest,
  QuestId,
  VillagerId,
} from '@clovervale/shared';

import type { GameCommand } from '../input/input-device.ts';
import type { Translator } from '../words/translator.ts';
import { createJournalView } from './journal-view.ts';
import type { JournalView } from './journal-view.ts';
import type { Overlay, OverlayHost } from './overlay-stack.ts';
import { QuestJournal, listQuests } from './quest-journal.ts';
import type { JournalResponse, ListedQuest } from './quest-journal.ts';
import type { ButtonCues } from './view-elements.ts';

/** The journal of the quests of the player of the page, over play. */
export class JournalController implements Overlay {
  /** What the buttons of the gamepads do while the journal is open. */
  readonly padScreen: Overlay['padScreen'] = 'choice';
  /** The journal, which the person at the page opens. */
  readonly #journal: QuestJournal;
  /** What shows the journal on the page. */
  readonly #view: JournalView;
  /** What the journal opens among the others by. */
  readonly #host: OverlayHost;
  /**
   * The quests as the journal last listed them, and the villagers who had
   * told the player who they are then, as JSON, or `null` before the
   * journal has shown any.
   */
  #shown: string | null = null;
  /** What was said in the quests, as the journal last took it in. */
  #shownEntries: readonly JournalEntry[] = [];

  /**
   * Shows the journal on the page, closed, with its button.
   *
   * @param {HTMLElement} parent - What it is shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {OverlayHost} host - What it opens among the others by.
   * @param {ButtonCues} cues - Tell whether the page is shown on a touch
   *   device, whether it is played with a gamepad, and whether the button
   *   of the journal is shown.
   * @param {(quest: QuestId) => void} noteRead - Tells the server the
   *   player of the page has read a quest, as {@link QuestJournal} tells.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    host: OverlayHost,
    cues: ButtonCues,
    noteRead: (quest: QuestId) => void,
  ) {
    this.#host = host;
    this.#journal = new QuestJournal(noteRead);
    this.#view = createJournalView(
      parent,
      translator,
      this.#journal,
      {
        clickButton: () => {
          this.#clickButton();
        },
        clickQuest: (index: number) => {
          this.#journal.clickQuest(index);
          this.#view.render();
        },
        pointAtQuest: (index: number) => {
          if (this.#journal.pointAtQuest(index)) {
            this.#view.render();
          }
        },
        goBack: () => {
          this.#journal.goBack();
          this.#view.render();
        },
        close: () => {
          this.#journal.close();
          this.#view.render();
        },
      },
      cues,
    );
  }

  /**
   * Tells whether the journal is open.
   *
   * @returns {boolean} Whether it is.
   */
  isOpen(): boolean {
    return this.#journal.isOpen;
  }

  /**
   * Carries out a command for the journal, as {@link QuestJournal.pressKey}
   * tells: the J key opens and closes it, and while it is open the arrow
   * keys, Enter and Esc do nothing else, and the keys of play do nothing
   * at all.
   *
   * @param {GameCommand} command - The command.
   * @returns {boolean | null} Whether the game took the command, or `null`
   *   for a command the journal does not take while it is closed.
   */
  pressKey({ code, isRepeat }: GameCommand): boolean | null {
    const wasOpen: boolean = this.#journal.isOpen;
    const response: JournalResponse = this.#journal.pressKey(code, isRepeat);
    if (response.isHandled === null) {
      return null;
    }
    if (this.#journal.isOpen && !wasOpen) {
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
    this.#view.scroll(response.scroll);
    return response.isHandled;
  }

  /** Closes the journal, if it is open, without showing it closed. */
  close(): void {
    this.#journal.close();
  }

  /** Shows the journal and its button as they are now. */
  render(): void {
    this.#view.render();
  }

  /** Shows or hides the button of the journal as it is offered now. */
  renderButton(): void {
    this.#view.renderButton();
  }

  /**
   * Shows in the journal the quests the player of the page has opened, and
   * what was said in them, the villagers called by the names they go by
   * once they have told the player who they are.
   *
   * @param {readonly Quest[]} quests - The quests, as the server tells
   *   them: those the player is still on, in the order it opened them, and
   *   then those it has done, in the order it did them.
   * @param {readonly JournalEntry[]} entries - What was said in them, in
   *   the order the player was shown it.
   * @param {readonly VillagerId[]} acquaintances - The villagers who have
   *   told the player who they are.
   */
  show(
    quests: readonly Quest[],
    entries: readonly JournalEntry[],
    acquaintances: readonly VillagerId[],
  ): void {
    const listed: ListedQuest[] = listQuests(quests);
    const shown: string = JSON.stringify([listed, acquaintances]);
    if (shown === this.#shown && entries === this.#shownEntries) {
      return;
    }
    this.#shown = shown;
    this.#shownEntries = entries;
    this.#journal.noticeQuests(listed);
    this.#view.show(entries, acquaintances);
  }

  /**
   * Opens the journal if it is closed, and closes it if open, as a click on
   * its button does, unless a sheet or a box before it is open.
   */
  #clickButton(): void {
    if (!this.#host.canOpen(this)) {
      return;
    }
    this.#journal.toggle();
    if (this.#journal.isOpen) {
      this.#host.holdPlayUnder(this);
    }
    this.#view.render();
  }
}

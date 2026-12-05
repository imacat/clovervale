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
 * @module client/overlays/journal-view Showing the journal of the quests of
 *   the player of the page: its button beside the button of the radar, and,
 *   while it is open, a sheet of parchment with the list of the quests, or
 *   what was said in one of them.
 */

import { getVillager } from '@clovervale/shared';
import type { JournalEntry, QuestId, VillagerId } from '@clovervale/shared';

import type { InputSource } from '../input/input-device.ts';
import type { PlainMessageId } from '../messages/en.ts';
import { wordDialogueText } from '../words/dialogue-words.ts';
import type { Translator } from '../words/translator.ts';
import { describeVillager } from '../words/villager-words.ts';
import { drawClover, drawJournal } from './icons.ts';
import type { ListedQuest, QuestJournal } from './quest-journal.ts';
import {
  createClickable,
  createElement,
  createModal,
  layParchment,
} from './view-elements.ts';
import type { ButtonCues, Modal } from './view-elements.ts';

/** The journal as the page shows it. */
export interface JournalView {
  /**
   * Shows the journal with what was said in the quests of the player, the
   * villagers called by the names they go by once they have told the
   * player who they are.
   *
   * @param {readonly JournalEntry[]} entries - What was said, in the order
   *   the player was shown it.
   * @param {readonly VillagerId[]} acquaintances - The villagers who have
   *   told the player who they are.
   */
  readonly show: (
    entries: readonly JournalEntry[],
    acquaintances: readonly VillagerId[],
  ) => void;
  /** Shows the journal as it is now, after it has changed. */
  readonly render: () => void;
  /**
   * Shows or hides the button as it is offered now, and whether it is
   * pressed, as the journal is open.
   */
  readonly renderButton: () => void;
  /**
   * Scrolls what was said in the quest shown.
   *
   * @param {number} steps - How far, in steps, down positive.
   */
  readonly scroll: (steps: number) => void;
}

/** What the journal calls as the player clicks or taps on it. */
export interface JournalActions {
  /** Called when the button is clicked. */
  readonly clickButton: () => void;
  /**
   * Called when a quest in the list is clicked.
   *
   * @param {number} index - The place of the quest in the list, from 0.
   */
  readonly clickQuest: (index: number) => void;
  /**
   * Called when the mouse moves over a quest in the list.
   *
   * @param {number} index - The place of the quest in the list, from 0.
   */
  readonly pointAtQuest: (index: number) => void;
  /** Called when the arrow back to the list is clicked. */
  readonly goBack: () => void;
  /** Called when the cross that closes the journal is clicked. */
  readonly close: () => void;
}

/** Something said in a quest, as the journal shows it. */
export interface EntryView {
  /** Who said it: the name of a villager, or the player. */
  readonly speaker: string;
  /** What was said. */
  readonly text: string;
  /** Whether it is a reply the player chose. */
  readonly isReply: boolean;
}

/** The message of the title of each quest. */
const QUEST_TITLES: Readonly<Record<QuestId, PlainMessageId>> = {
  'toby-hurt': 'quest.tobyHurt',
  clovervale: 'quest.clovervale',
};

/**
 * The messages of the line at the foot of the journal for each kind of
 * device: on the list, and with a quest shown.
 */
const HINTS: Readonly<
  Record<InputSource, readonly [PlainMessageId, PlainMessageId]>
> = {
  keyboard: ['journal.hint', 'journal.questHint'],
  gamepad: ['journal.padHint', 'journal.padQuestHint'],
  touch: ['journal.touchHint', 'journal.touchQuestHint'],
};

/** How far a step of a key scrolls what was said, in pixels. */
const SCROLL_STEP = 48;

/**
 * Names a quest, in the language of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {QuestId} id - The quest.
 * @returns {string} The title of the quest.
 */
function nameQuest(translator: Translator, id: QuestId): string {
  return translator.translate(QUEST_TITLES[id]);
}

/**
 * Describes what was said in a quest, as the journal shows it, in the
 * language of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {readonly JournalEntry[]} entries - What was said in every quest,
 *   in the order the player was shown it.
 * @param {QuestId} quest - The quest.
 * @param {readonly VillagerId[]} acquaintances - The villagers who have
 *   told the player who they are, who are called by the names they go by
 *   then.
 * @returns {EntryView[]} What was said in the quest, in the same order:
 *   each line with the villager who said it, and each reply the player
 *   chose as said by the player.
 */
export function describeEntries(
  translator: Translator,
  entries: readonly JournalEntry[],
  quest: QuestId,
  acquaintances: readonly VillagerId[],
): EntryView[] {
  const you: string = translator.translate('journal.you');
  return entries
    .filter((entry: JournalEntry) => entry.quest === quest)
    .map((entry: JournalEntry): EntryView => {
      if (entry.type === 'reply') {
        return {
          speaker: you,
          text: wordDialogueText(translator, entry.reply),
          isReply: true,
        };
      }
      return {
        speaker: describeVillager(
          translator,
          getVillager(entry.villager),
          acquaintances,
        ).name,
        text: wordDialogueText(translator, entry.line),
        isReply: false,
      };
    });
}

/**
 * Draws the red dot that marks something unread.
 *
 * @param {string} className - The class of the dot.
 * @returns {HTMLSpanElement} The dot drawn.
 */
function drawNewDot(className: string): HTMLSpanElement {
  const dot: HTMLSpanElement = document.createElement('span');
  dot.className = className;
  return dot;
}

/**
 * Draws something said in a quest.
 *
 * @param {EntryView} view - What was said, and who said it.
 * @returns {HTMLDivElement} What was said, drawn.
 */
function drawEntry(view: EntryView): HTMLDivElement {
  const entry: HTMLDivElement = document.createElement('div');
  entry.className = view.isReply ? 'journal-entry is-reply' : 'journal-entry';
  const speaker: HTMLDivElement = document.createElement('div');
  speaker.className = 'journal-speaker';
  speaker.textContent = view.speaker;
  const text: HTMLDivElement = document.createElement('div');
  text.className = 'journal-text';
  text.textContent = view.text;
  entry.append(speaker, text);
  return entry;
}

/**
 * Creates the journal of the quests of the player of the page: its button,
 * a closed book with a quill on its cover, after the button of the radar,
 * with the key that opens and closes it, J, on it, or X while the gamepad
 * is played with, and neither on a touch device, and a red dot at its top
 * right, and its label telling so, while any quest is unread, shown only
 * while it is offered, pressed while the journal is open, and lying over
 * the veil of the journal, so that a click on it closes the journal again.
 * While the journal is open, a sheet of parchment stands in the middle of
 * the page, with a cross that closes it at its top right.  On the list, the
 * sheet has its title, and under it the quests, the one the cursor is on
 * marked, each unread marked with a red dot after its title, which tells it
 * is new in words to assistive technology, each done marked as done, or a
 * line that tells there is none yet; with a quest shown, the sheet has the
 * title of the quest, an arrow back to the list at its top left, and under
 * them what was said in the quest, each line under the name of the villager
 * who said it, and each reply the player chose under a word for the player,
 * set apart from the lines.  What does not fit scrolls, and a quest opened
 * shows from its start.  At the foot of the sheet a line tells the keys, or
 * the buttons of the gamepad, or what to tap on a touch device.  A click on
 * the button, a quest, the arrow or the cross is left to the caller; no
 * click on any part of the journal reaches the game underneath.  What the
 * journal shows is worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the journal is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {QuestJournal} journal - The journal.
 * @param {JournalActions} actions - What the journal calls as the player
 *   clicks or taps on it.
 * @param {ButtonCues} cues - Tell whether the page is used by touch, so
 *   that the line at the foot tells what to tap rather than the keys;
 *   whether it is played with a gamepad, so that the line at the foot and
 *   the label of the button tell of its buttons rather than the keys,
 *   unless the page is used by touch; and whether the button is to be
 *   shown now.
 * @returns {JournalView} The journal as shown.
 */
export function createJournalView(
  parent: HTMLElement,
  translator: Translator,
  journal: QuestJournal,
  actions: JournalActions,
  cues: ButtonCues,
): JournalView {
  const {
    clickButton,
    clickQuest,
    pointAtQuest,
    goBack,
    close,
  }: JournalActions = actions;
  const { isTouch, isPad, isOffered }: ButtonCues = cues;
  let shownEntries: readonly JournalEntry[] = [];
  let shownAcquaintances: readonly VillagerId[] = [];
  let readQuest: QuestId | null = null;
  // The quest the mouse has just moved the cursor to, which is in sight
  // already and is not scrolled to.
  let pointedQuest: number | null = null;
  const { veil, frame }: Modal = createModal(
    parent,
    'journal',
    'journal-sheet',
    'dialog',
  );
  layParchment(frame, ['top-left', 'top-right']);
  frame.setAttribute('aria-labelledby', 'journal-title');
  const header: HTMLDivElement = document.createElement('div');
  header.className = 'journal-header';
  const back: HTMLDivElement = createClickable('journal-back', goBack);
  const title: HTMLHeadingElement = document.createElement('h2');
  title.className = 'journal-title';
  title.id = 'journal-title';
  const cross: HTMLDivElement = createClickable('journal-close', close);
  header.append(back, title, cross);
  const body: HTMLDivElement = document.createElement('div');
  body.className = 'journal-body';
  const list: HTMLDivElement = document.createElement('div');
  list.className = 'journal-list';
  list.setAttribute('role', 'list');
  const empty: HTMLParagraphElement = document.createElement('p');
  empty.className = 'journal-empty';
  const said: HTMLDivElement = document.createElement('div');
  said.className = 'journal-entries';
  body.append(list, empty, said);
  const hint: HTMLDivElement = document.createElement('div');
  hint.className = 'journal-hint';
  frame.append(header, body, hint);
  const button: HTMLDivElement = createClickable(
    'journal-button',
    clickButton,
  );
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'journal-key';
  key.textContent = 'J';
  // X on the gamepad, drawn as on the help sheet, shown in place of the key
  // while the gamepad is played with.
  const padKey: HTMLElement = document.createElement('kbd');
  padKey.className = 'help-pad-face is-x journal-pad-key';
  padKey.textContent = 'X';
  // The red dot of something unread, which the label of the button tells
  // of in words.
  const newDot: HTMLSpanElement = drawNewDot('journal-new');
  newDot.setAttribute('aria-hidden', 'true');
  button.append(drawJournal(), key, padKey, newDot);
  // After the veil, so that the button lies over it.
  parent.append(button);

  /**
   * Draws a quest in the list.
   *
   * @param {ListedQuest} quest - The quest.
   * @param {number} index - Its place in the list, from 0.
   * @returns {HTMLDivElement} The quest drawn.
   */
  const drawQuest = (quest: ListedQuest, index: number): HTMLDivElement => {
    const item: HTMLDivElement = createClickable('journal-quest', () => {
      clickQuest(index);
    });
    item.setAttribute('role', 'listitem');
    item.classList.toggle('is-done', quest.isDone);
    // Only a move of the mouse itself, not the page changing under a mouse
    // at rest, nor a touch, moves the cursor.
    item.addEventListener('pointermove', (event: PointerEvent) => {
      const isMoved: boolean = event.movementX !== 0 || event.movementY !== 0;
      if (event.pointerType !== 'touch' && isMoved) {
        pointedQuest = index;
        pointAtQuest(index);
      }
    });
    item.classList.toggle('is-cursor', index === journal.cursor);
    const mark: HTMLSpanElement = createElement('span', 'cursor-mark');
    mark.append(drawClover());
    const name: HTMLSpanElement = document.createElement('span');
    name.className = 'journal-quest-title';
    name.textContent = nameQuest(translator, quest.id);
    if (quest.isUnread) {
      const dot: HTMLSpanElement = drawNewDot('journal-quest-new');
      const newLabel: string = translator.translate('journal.new');
      dot.setAttribute('role', 'img');
      dot.setAttribute('aria-label', newLabel);
      dot.title = newLabel;
      name.append(dot);
    }
    item.append(mark, name);
    if (quest.isDone) {
      const done: HTMLSpanElement = document.createElement('span');
      done.className = 'journal-quest-done';
      done.textContent = translator.translate('journal.done');
      item.append(done);
    }
    return item;
  };

  const renderButton = (): void => {
    const isHidden = !isOffered();
    if (button.hidden !== isHidden) {
      button.hidden = isHidden;
    }
    const isPressed = String(journal.isOpen);
    if (button.getAttribute('aria-pressed') !== isPressed) {
      button.setAttribute('aria-pressed', isPressed);
    }
  };

  const render = (): void => {
    const isPadShown: boolean = !isTouch() && isPad();
    const hasUnread: boolean = journal.hasUnread;
    let labelId: PlainMessageId = 'journal.icon';
    if (isPadShown) {
      labelId = hasUnread ? 'journal.padIconNew' : 'journal.padIcon';
    } else if (hasUnread) {
      labelId = 'journal.iconNew';
    }
    const label: string = translator.translate(labelId);
    button.title = label;
    button.setAttribute('aria-label', label);
    newDot.hidden = !hasUnread;
    renderButton();
    veil.hidden = !journal.isOpen;
    frame.hidden = !journal.isOpen;
    const quest: QuestId | null = journal.shownQuest;
    const closeLabel: string = translator.translate('help.close');
    cross.title = closeLabel;
    cross.setAttribute('aria-label', closeLabel);
    const backLabel: string = translator.translate('journal.back');
    back.title = backLabel;
    back.setAttribute('aria-label', backLabel);
    back.hidden = quest === null;
    list.hidden = quest !== null;
    said.hidden = quest === null;
    empty.hidden = quest !== null || journal.quests.length > 0;
    empty.textContent = translator.translate('journal.empty');
    let source: InputSource = 'keyboard';
    if (isTouch()) {
      source = 'touch';
    } else if (isPadShown) {
      source = 'gamepad';
    }
    const [listHint, questHint] = HINTS[source];
    hint.textContent = translator.translate(
      quest === null ? listHint : questHint,
    );
    if (quest === null) {
      title.textContent = translator.translate('journal.title');
      list.replaceChildren(
        ...journal.quests.map((listed, index) => drawQuest(listed, index)),
      );
      said.replaceChildren();
    } else {
      title.textContent = nameQuest(translator, quest);
      list.replaceChildren();
      said.replaceChildren(
        ...describeEntries(
          translator,
          shownEntries,
          quest,
          shownAcquaintances,
        ).map(drawEntry),
      );
    }
    if (!journal.isOpen) {
      readQuest = null;
      return;
    }
    if (quest !== readQuest) {
      // A quest opened shows from its start, and the list, gone back to,
      // shows the quest the cursor is on.
      body.scrollTop = 0;
      readQuest = quest;
    }
    if (quest === null && journal.cursor !== pointedQuest) {
      list.children
        .item(journal.cursor)
        ?.scrollIntoView({ block: 'nearest' });
    }
    pointedQuest = null;
  };
  render();
  translator.addListener(render);
  return {
    show: (
      entries: readonly JournalEntry[],
      acquaintances: readonly VillagerId[],
    ): void => {
      shownEntries = entries;
      shownAcquaintances = [...acquaintances];
      render();
    },
    render,
    renderButton,
    scroll: (steps: number): void => {
      if (steps !== 0) {
        body.scrollBy({ top: steps * SCROLL_STEP });
      }
    },
  };
}

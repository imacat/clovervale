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
 * @module client/app/play-controls The controls of play: the keys, the
 *   gamepads and the fingers on the screen, the button of the radar, and the
 *   bag, the journal of the quests, the box of the chat, the settings menu,
 *   the help sheet, the picker of the look, the question whether to start
 *   over, the ending sheet and the dialogue box they open and work over
 *   play, under the notice of the connection.
 */

import type {
  DialogueView,
  ItemKindId,
  JournalEntry,
  PlayerInput,
  PlayerState,
  Quest,
  QuestId,
  VillagerId,
} from '@clovervale/shared';

import type { ChatView, DebugHook } from '../debug/debug-contract.ts';
import type { CameraHold } from '../input/camera-keys.ts';
import { GamepadDevice } from '../input/gamepad-device.ts';
import type { InputSource } from '../input/input-device.ts';
import { InputMode } from '../input/input-mode.ts';
import type { InputKind } from '../input/input-mode.ts';
import { KeyboardDevice } from '../input/keyboard-device.ts';
import { PlayInput } from '../input/play-input.ts';
import { TouchControls } from '../input/touch-controls.ts';
import type { NoticeReason } from '../netcode/reconnection.ts';
import { BagController } from '../overlays/bag-controller.ts';
import { ChatController } from '../overlays/chat-controller.ts';
import {
  ConnectionNoticeController,
} from '../overlays/connection-notice-controller.ts';
import { DialogueController } from '../overlays/dialogue-controller.ts';
import type { DialogueShown } from '../overlays/dialogue-view.ts';
import { EndingController } from '../overlays/ending-controller.ts';
import { HelpController } from '../overlays/help-controller.ts';
import { createPrompt } from '../overlays/interaction-prompt.ts';
import type { Prompt } from '../overlays/interaction-prompt.ts';
import type { ItemRequest } from '../overlays/inventory-bag.ts';
import { JournalController } from '../overlays/journal-controller.ts';
import { LookController } from '../overlays/look-controller.ts';
import { OverlayStack } from '../overlays/overlay-stack.ts';
import type { Overlay, OverlayHost } from '../overlays/overlay-stack.ts';
import { RestartController } from '../overlays/restart-controller.ts';
import { SettingsController } from '../overlays/settings-controller.ts';
import { createTouchView } from '../overlays/touch-view.ts';
import type { TouchView } from '../overlays/touch-view.ts';
import type { MusicSettings } from '../page/background-music.ts';
import type { PageStorage } from '../page/page-storage.ts';
import { createRadarButton } from '../radar/radar-button.ts';
import type { RadarButton } from '../radar/radar-button.ts';
import type { LanguageCode } from '../words/language.ts';
import type { Translator } from '../words/translator.ts';

/**
 * The class of the root of the page while the person at the page plays
 * with a gamepad, as {@link InputMode} tells.
 */
const PAD_CLASS = 'is-pad';

/**
 * The class of the root of the page while it is used by touch, as
 * {@link InputMode} tells.
 */
const TOUCH_CLASS = 'is-touch';

/**
 * Tells whether the browser reports its main pointer as coarse, as a
 * finger on the screen of a phone or a tablet is.
 *
 * @returns {boolean} Whether it does.
 */
function isCoarsePointer(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * The descriptions of the debug hook that tell of the box of the chat and
 * the dialogue box.
 */
export type ControlDescriptions = Pick<
  DebugHook,
  'describeChat' | 'describeDialogue'
>;

/** What the controls of play act on outside themselves. */
export interface PlayHooks {
  /**
   * Gives the player of the page an input.
   *
   * @param {PlayerInput} input - The input.
   * @returns {boolean} Whether the player was given the input.
   */
  readonly sendInput: (input: PlayerInput) => boolean;
  /**
   * Has the player of the page say a line.
   *
   * @param {string} line - The line.
   */
  readonly sayLine: (line: string) => void;
  /**
   * Tells the server the player of the page has seen the ending through,
   * closing the scroll of the ending.
   */
  readonly noteEndingSeen: () => void;
  /**
   * Tells the server the player of the page has read a quest in its
   * journal.
   *
   * @param {QuestId} quest - The quest.
   */
  readonly noteQuestRead: (quest: QuestId) => void;
  /**
   * Starts the game over with a new player, as the person at the page has
   * asked to.
   */
  readonly restart: () => void;
  /**
   * Tells whether the page has a player, as the server has told.
   *
   * @returns {boolean} Whether it has.
   */
  readonly hasPlayer: () => boolean;
  /**
   * Tells whether the player of the page is dead, as predicted.
   *
   * @returns {boolean} Whether it is, which it is not while there is no
   *   prediction.
   */
  readonly isPlayerDead: () => boolean;
  /**
   * Finds what the space bar has the player of the page do now, as the
   * prompt tells it.
   *
   * @returns {PlayerInput | null} The input, or `null` while there is no
   *   prediction or the player is dead.
   */
  readonly findSpaceInput: () => PlayerInput | null;
  /** Lets the music play, as a press of a gamepad lets the page. */
  readonly allowMusic: () => void;
  /** How the music is played, which the settings menu changes. */
  readonly music: MusicSettings;
  /**
   * Has the page speak a language chosen in the settings menu, and
   * remembers the choice, once the page speaks it.
   *
   * @param {LanguageCode} code - The language.
   * @returns {Promise<void>} A promise settled once the page speaks it, or
   *   once it cannot.
   */
  readonly chooseLanguage: (code: LanguageCode) => Promise<void>;
  /**
   * Tells the look the player of the page has, as the server last told.
   *
   * @returns {number | null} The number of the appearance, or `null` while
   *   the server has not told it.
   */
  readonly readLook: () => number | null;
  /**
   * Has the player of the page take on a look chosen in the settings menu,
   * for every player to see.
   *
   * @param {number} appearance - The number of the appearance, from 1.
   */
  readonly chooseLook: (appearance: number) => void;
  /**
   * Tells the way the camera looks.
   *
   * @returns {number} The heading, in degrees.
   */
  readonly readHeading: () => number;
  /**
   * Zooms the camera.
   *
   * @param {number} factor - How much farther the camera is to be.
   */
  readonly zoom: (factor: number) => void;
  /** Shows the radar if it is hidden, and hides it if it is shown. */
  readonly toggleRadar: () => void;
  /**
   * Tells whether the radar is shown.
   *
   * @returns {boolean} Whether it is.
   */
  readonly isRadarOpen: () => boolean;
}

/**
 * The controls of play, the button of the radar, which shows and hides it
 * as M and Back on the gamepad do, without holding play, and the sheets and
 * the boxes over play: the bag, the journal of the quests, the box of the
 * chat, the settings menu, the help sheet, the picker of the look, the
 * question whether to start over, the ending sheet, the dialogue box, and
 * the prompt of what the space bar does.
 */
export class PlayControls {
  /** The prompt that tells what the space bar does. */
  readonly prompt: Prompt;
  /** What the person at the page holds to turn the camera. */
  readonly cameraHolds: readonly CameraHold[];
  /** What the controls act on outside themselves. */
  readonly #hooks: PlayHooks;
  /** The fingers on the screen of a touch device. */
  readonly #touchControls = new TouchControls();
  /** What shows the controls of a touch device on the page. */
  readonly #touchView: TouchView;
  /** The bag of the player of the page, over play. */
  readonly #bag: BagController;
  /** The button of the radar. */
  readonly #radarButton: RadarButton;
  /** The journal of the quests of the player of the page, over play. */
  readonly #journal: JournalController;
  /** The box of the chat, over play. */
  readonly #chat: ChatController;
  /** The help sheet, over play. */
  readonly #help: HelpController;
  /** The question whether to start the game over, over play. */
  readonly #restart: RestartController;
  /** The picker of the look of the player of the page, over play. */
  readonly #look: LookController;
  /** The settings menu, over play. */
  readonly #settings: SettingsController;
  /** The ending sheet, over play. */
  readonly #ending: EndingController;
  /** The dialogue box, over play. */
  readonly #dialogue: DialogueController;
  /** The notice of the connection, over everything else. */
  readonly #connectionNotice: ConnectionNoticeController;
  /** The sheets and the boxes over play. */
  readonly #overlays: OverlayStack;
  /** What the devices give, taken to the sheets and the boxes, and play. */
  readonly #input: PlayInput;
  /**
   * Whether the person at the page plays with a gamepad, and whether the
   * page is used by touch, from the start if the main pointer of the
   * browser is coarse.
   */
  readonly #inputMode = new InputMode(isCoarsePointer());

  /**
   * Shows the controls, the sheets and the boxes on the page, with the help
   * sheet open on the first visit with the welcome to the game, which moves
   * on to the page of touch on a touch device.  Once the page comes to be
   * used by touch, or by a mouse again, the hints of the devices are shown
   * again.
   *
   * @param {HTMLElement} parent - What they are shown in.
   * @param {Translator} translator - The translator of the page.
   * @param {PageStorage | null} storage - Where the browser lets the page
   *   remember whether the help sheet has been opened before.
   * @param {PlayHooks} hooks - What the controls act on outside themselves.
   */
  constructor(
    parent: HTMLElement,
    translator: Translator,
    storage: PageStorage | null,
    hooks: PlayHooks,
  ) {
    this.#hooks = hooks;
    document.documentElement.classList.toggle(
      TOUCH_CLASS,
      this.#inputMode.isTouch,
    );
    const host: OverlayHost = {
      canOpen: (overlay: Overlay) => this.#overlays.canOpen(overlay),
      holdPlayUnder: (opened: Overlay) => {
        this.#overlays.holdPlayUnder(opened);
      },
    };
    this.#touchView = createTouchView(
      parent,
      translator,
      this.#touchControls,
      () => {
        this.#touchControls.pressAction(this.#input);
      },
    );
    const isTouch = (): boolean => this.#inputMode.isTouch;
    const isPad = (): boolean => this.#inputMode.isPad;
    this.prompt = createPrompt(parent);
    // Made before the buttons, which are hidden while it is open.
    this.#look = new LookController(
      parent,
      translator,
      host,
      { readLook: hooks.readLook, chooseLook: hooks.chooseLook },
      isTouch,
      isPad,
    );
    this.#bag = new BagController(
      parent,
      translator,
      host,
      (request: ItemRequest) => {
        this.#carryOutItemAction(request);
      },
      {
        isTouch,
        isPad,
        isOffered: () => this.#isButtonOffered(this.#bag),
      },
    );
    // The button of the radar, between the icon of the bag and the button
    // of the journal, is made after the bag and would lie over its veil, as
    // that of the chat would, so it is shown only while the bag is closed;
    // and, as the icon of the bag, only while the box of the chat is.
    this.#radarButton = createRadarButton(
      parent,
      translator,
      { click: hooks.toggleRadar, isOpen: hooks.isRadarOpen },
      {
        isTouch,
        isPad,
        isOffered: () => this.#isButtonOffered(null),
      },
    );
    // The button of the chat is made after the bag and would lie over its
    // veil, so it is shown only while the bag is closed.
    this.#chat = new ChatController(
      parent,
      translator,
      host,
      hooks.sayLine,
      hooks.hasPlayer,
      () => this.#isButtonOffered(this.#chat),
    );
    // The button of the journal, between the button of the radar and that
    // of the chat, would lie over the veil of the open bag, as they would,
    // so it is shown only while the bag is closed; and, as the icon of the
    // bag, only while the box of the chat is.  Made after the buttons before
    // it, so that the veil of the open journal lies over them, but not over
    // its own button, which closes it again.
    this.#journal = new JournalController(
      parent,
      translator,
      host,
      {
        isTouch,
        isPad,
        isOffered: () => this.#isButtonOffered(null),
      },
      hooks.noteQuestRead,
    );
    this.#help = new HelpController(
      parent,
      translator,
      host,
      isTouch,
      isPad,
      storage,
    );
    this.#restart = new RestartController(
      parent,
      translator,
      host,
      hooks.restart,
    );
    // The button of the menu, the last of the buttons, after that of the
    // chat on the page too, would lie over the veil of the open bag, as that
    // of the chat would, so it is shown only while the bag is closed; and,
    // as the icon of the bag, only while the box of the chat is.
    this.#settings = new SettingsController(
      parent,
      translator,
      host,
      hooks.music,
      {
        openHelp: (source: InputSource, comeBack: () => void) => {
          this.#help.open(source, comeBack);
        },
        openRestart: (comeBack: () => void) => {
          this.#restart.open(comeBack);
        },
        openLook: (comeBack: () => void) => {
          this.#look.open(comeBack);
        },
        chooseLanguage: hooks.chooseLanguage,
      },
      {
        isTouch,
        isPad,
        isOffered: () => this.#isButtonOffered(null),
      },
    );
    this.#ending = new EndingController(
      parent,
      translator,
      host,
      hooks.noteEndingSeen,
    );
    this.#dialogue = new DialogueController(
      parent,
      translator,
      host,
      hooks.sendInput,
      isTouch,
      isPad,
    );
    // Shown after everything else, so that its veil lies over all of it.
    this.#connectionNotice = new ConnectionNoticeController(
      parent,
      translator,
      host,
    );
    this.#overlays = new OverlayStack(
      [
        this.#connectionNotice,
        this.#dialogue,
        this.#ending,
        this.#help,
        this.#restart,
        this.#look,
        this.#journal,
        this.#bag,
        this.#chat,
        this.#settings,
      ],
      () => {
        this.#holdPlay();
      },
    );
    this.#input = new PlayInput(
      [
        new KeyboardDevice(),
        new GamepadDevice(hooks.allowMusic, () => {
          this.#noticeInput('gamepad');
        }),
        this.#touchControls,
      ],
      this.#overlays,
      {
        sendInput: hooks.sendInput,
        findSpaceInput: hooks.findSpaceInput,
        readHeading: hooks.readHeading,
        zoom: hooks.zoom,
        isTyping: () => this.#chat.isOpen(),
        canChat: () => this.#chat.canOpen(),
        openChat: () => {
          this.#chat.open();
        },
        toggleRadar: hooks.toggleRadar,
      },
    );
    this.cameraHolds = this.#input.devices;
  }

  /**
   * Whether the player of the page is in a dialogue.
   *
   * @returns {boolean} Whether it is.
   */
  get isInDialogue(): boolean {
    return this.#dialogue.isOpen();
  }

  /**
   * Whether the box of the chat is open.
   *
   * @returns {boolean} Whether it is.
   */
  get isChatOpen(): boolean {
    return this.#chat.isOpen();
  }

  /**
   * Whether the look of the player of the page is being chosen.
   *
   * @returns {boolean} Whether it is.
   */
  get isLookOpen(): boolean {
    return this.#look.isOpen();
  }

  /**
   * Shows the player of the page among the players in the look being
   * chosen, or in the look just chosen until the server tells it, as
   * {@link LookController.dress} tells.
   *
   * @param {readonly PlayerState[]} players - The players, as they are to
   *   be shown.
   * @param {number | null} ownId - The identifier of the player of the
   *   page, or `null` while the server has not told it.
   * @param {number} now - The time of the page, in milliseconds.
   * @returns {readonly PlayerState[]} The players as they are shown.
   */
  dressPlayers(
    players: readonly PlayerState[],
    ownId: number | null,
    now: number,
  ): readonly PlayerState[] {
    return this.#look.dress(players, ownId, now);
  }

  /**
   * Tells whether the page is shown on a touch device.
   *
   * @returns {boolean} Whether it is.
   */
  isTouch(): boolean {
    return this.#inputMode.isTouch;
  }

  /**
   * Tells whether the page is played with a gamepad now, as
   * {@link InputMode} tells.
   *
   * @returns {boolean} Whether the latest input came from a gamepad.
   */
  isPad(): boolean {
    return this.#inputMode.isPad;
  }

  /**
   * Makes the descriptions of the debug hook that tell of the box of the
   * chat and the dialogue box, as they are shown.
   *
   * @returns {ControlDescriptions} The descriptions.
   */
  createDebugDescriptions(): ControlDescriptions {
    return {
      describeChat: (): ChatView => ({ isOpen: this.isChatOpen }),
      describeDialogue: (): DialogueShown | null => this.#dialogue.describe(),
    };
  }

  /**
   * Starts listening to the devices, and lets go of everything held on them
   * as the window loses the focus, as {@link PlayInput.listen} tells.  The
   * buttons of the bag and the settings menu show the buttons of the gamepad
   * that open them from the latest input on a gamepad until the next key
   * pressed, pointer pressed or wheel turned.  The page counts as used by
   * touch from any touch on it, and no longer from a press of a mouse; no
   * long press opens a menu while it is used by touch, except on elements
   * that keep the browser's menu.
   *
   * @param {Window} target - The window of the page.
   */
  listen(target: Window): void {
    this.#input.listen(target);
    const kinds: readonly (readonly [string, InputKind])[] = [
      ['keydown', 'keyboard'],
      ['pointerdown', 'pointer'],
      ['wheel', 'pointer'],
    ];
    for (const [type, kind] of kinds) {
      target.addEventListener(
        type,
        (event: Event) => {
          this.#noticeInput(
            kind,
            event instanceof PointerEvent ? event.pointerType : '',
          );
        },
        { capture: true, passive: true },
      );
    }
    target.addEventListener('contextmenu', (event: Event) => {
      if (this.#inputMode.isTouch) {
        event.preventDefault();
      }
    });
  }

  /**
   * Shows what the player of the page carries in the bag, with its health
   * and its silver coins.
   *
   * @param {readonly ItemKindId[]} inventory - What it carries.
   * @param {number} health - Its health.
   * @param {number} silver - Its silver coins.
   */
  showBag(
    inventory: readonly ItemKindId[],
    health: number,
    silver: number,
  ): void {
    this.#bag.show(inventory, health, silver);
  }

  /**
   * Shows the dialogue the player of the page is in, as the server tells,
   * with the villagers called by the names they go by once they have told the
   * player who they are.  As a dialogue opens, the bag, the help sheet and
   * the ending sheet close, and the keys held down walk the player and turn
   * the camera no more.
   *
   * @param {DialogueView | null} dialogue - The dialogue, or `null` while
   *   the player is in none.
   * @param {readonly VillagerId[]} known - The villagers who have told the
   *   player who they are.
   * @returns {boolean} Whether a dialogue has opened now.
   */
  showDialogue(
    dialogue: DialogueView | null,
    known: readonly VillagerId[],
  ): boolean {
    return this.#dialogue.show(dialogue, known);
  }

  /**
   * Shows in the journal the quests the player of the page has opened, and
   * what was said in them, as {@link JournalController.show} tells.
   *
   * @param {readonly Quest[]} quests - The quests, in the order the player
   *   opened them.
   * @param {readonly JournalEntry[]} entries - What was said in them, in
   *   the order the player was shown it.
   * @param {readonly VillagerId[]} known - The villagers who have told the
   *   player who they are.
   */
  showJournal(
    quests: readonly Quest[],
    entries: readonly JournalEntry[],
    known: readonly VillagerId[],
  ): void {
    this.#journal.show(quests, entries, known);
  }

  /** Closes the box of the chat without sending, if it is open. */
  closeChat(): void {
    this.#chat.dismiss();
  }

  /**
   * Opens the notice of the connection over the game, as
   * {@link ConnectionNoticeController.show} tells: everything else over
   * play closes, and while it is open, no key of the game, no button of a
   * gamepad and no touch does anything, while the keys the game does not
   * use are left to the browser.  The notice that the village is full
   * stays open for good; that the connection is lost, until it closes.
   *
   * @param {NoticeReason | null} reason - Why the notice opens, or `null`
   *   to close the notice that the connection is lost.
   */
  showNotice(reason: NoticeReason | null): void {
    this.#connectionNotice.show(reason);
  }

  /**
   * Forgets that the ending sheet has opened with the ending, as the page
   * disconnects, as {@link EndingController.forget} tells.
   */
  forgetEnding(): void {
    this.#ending.forget();
  }

  /**
   * Reads the devices at a frame, as {@link PlayInput.update} tells, shows
   * the touch controls, the icon of the bag and the buttons of the radar,
   * the journal, the chat and the settings menu as they are now, and tells
   * the server which way the devices walk the player, if that has changed.
   *
   * @param {number} seconds - The time since the last frame, in seconds.
   */
  update(seconds: number): void {
    this.#input.update(seconds);
    this.#touchView.render();
    this.#chat.render();
    this.#bag.renderIcon();
    this.#radarButton.renderButton();
    this.#journal.renderButton();
    this.#settings.renderButton();
    this.#input.sendMove();
  }

  /**
   * Shows the ending sheet as it unrolls and rolls up, and opens it with the
   * ending, as {@link EndingController.update} tells, as the page knows
   * whether its player has reached the end of the story and seen the
   * ending through.  From the time the sheet opens with the ending, or the
   * page knows its player has seen the ending through, the help sheet
   * offers the credits on a page of their own.
   *
   * @param {boolean} isEndingReached - Whether the server has told that the
   *   player of the page has reached the end of the story.
   * @param {boolean} isEndingSeen - Whether the server has told that the
   *   player of the page has seen the ending through.
   */
  showEnding(isEndingReached: boolean, isEndingSeen: boolean): void {
    const isOpened: boolean = this.#ending.update(
      isEndingReached,
      isEndingSeen,
      this.#dialogue.isOpen(),
    );
    if (isOpened || (isEndingReached && isEndingSeen)) {
      this.#help.offerCredits();
    }
  }

  /**
   * Opens the ending sheet with the ending for the owner to preview, as
   * {@link EndingController.preview} tells.
   */
  previewEnding(): void {
    this.#ending.preview();
  }

  /**
   * Carries out an action chosen in the menu of an item in the bag: a use
   * has the player of the page use the item of the slot, and a drop has it
   * drop the item at its feet, unless it is dead.  Whether anything comes
   * of it is for the server to decide, and shows once the server tells it.
   *
   * @param {ItemRequest} request - The action, and the slot of the item.
   */
  #carryOutItemAction(request: ItemRequest): void {
    // The request of each action is its input.
    if (!this.#hooks.isPlayerDead()) {
      this.#hooks.sendInput({ type: request.action, slot: request.slot });
    }
  }

  /**
   * Takes note of an input, and marks the root of the page while the person
   * at the page plays with a gamepad, and while the page is used by touch.
   * The hints of the device played with are shown again as either changes,
   * as {@link #renderDeviceHints} tells.
   *
   * @param {InputKind} kind - Where the input comes from.
   * @param {string} pointerType - The type of the pointer pressed, as in a
   *   pointer event, or an empty string for an input that is not a pointer
   *   press.
   */
  #noticeInput(kind: InputKind, pointerType = ''): void {
    if (!this.#inputMode.notice(kind, pointerType)) {
      return;
    }
    const { classList } = document.documentElement;
    classList.toggle(PAD_CLASS, this.#inputMode.isPad);
    classList.toggle(TOUCH_CLASS, this.#inputMode.isTouch);
    this.#renderDeviceHints();
  }

  /**
   * Shows the bag, the button of the radar, the journal, the settings
   * menu, the picker of the look, the help sheet and the dialogue box
   * again, so that their hints tell of the device played with and whether
   * the page is shown on a touch device.
   */
  #renderDeviceHints(): void {
    this.#bag.render();
    this.#radarButton.render();
    this.#journal.render();
    this.#settings.render();
    this.#look.render();
    this.#help.render();
    this.#dialogue.render();
  }

  /**
   * Tells whether an on-screen button is shown now: not while the bag, the
   * box of the chat or the picker of the look is open, other than the sheet
   * or the box the button belongs to.
   *
   * @param {Overlay | null} own - The sheet or the box the button belongs
   *   to, which its button stays shown over, or `null` for none of them.
   * @returns {boolean} Whether the button is shown.
   */
  #isButtonOffered(own: Overlay | null): boolean {
    const hiding: Overlay[] = [this.#bag, this.#chat, this.#look];
    return hiding.every(
      (overlay: Overlay) => overlay === own || !overlay.isOpen(),
    );
  }

  /**
   * Holds the controls of play while the bag, the journal, the help sheet,
   * the ending sheet, a dialogue or the box of the chat opens, as
   * {@link PlayInput.holdPlay} tells.  The box of the chat closes without
   * sending, if it was open.
   */
  #holdPlay(): void {
    this.closeChat();
    this.#input.holdPlay();
  }
}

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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/21
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/overlays/help-view The help sheet as the page shows it: its
 *   button beside the bag, and, while it is open, a sheet of parchment in the
 *   middle of the page that lists the controls of the game, on a page of
 *   the keyboard and the mouse, a page of the gamepad and a page of touch,
 *   and the welcome to the game it may show before them.
 */

import { drawHand } from '../input/touch-view.ts';
import type { PlainMessageId } from '../messages/en.ts';
import type { Translator } from '../words/translator.ts';
import { drawBag } from './bag-view.ts';
import { drawChatIcon } from './chat-view.ts';
import { drawCredits } from './credits-view.ts';
import type { CreditsView } from './credits-view.ts';
import type { HelpSheet } from './help-sheet.ts';
import {
  createClickable,
  createSvgElement,
  drawPicture,
} from './view-elements.ts';

/** The help sheet as the page shows it. */
export interface HelpView {
  /** Shows the sheet as it is now, after it has opened or closed. */
  readonly render: () => void;
}

/** What the help sheet calls as the player clicks or taps on it. */
export interface HelpActions {
  /** Called when the button is clicked. */
  readonly clickButton: () => void;
  /**
   * Called when the cross or the button at the foot of the sheet is
   * clicked.
   */
  readonly close: () => void;
  /** Called when the page is clicked while the sheet shows the welcome. */
  readonly moveOn: () => void;
}

/** A control of the game, as the sheet lists it. */
interface ControlRow {
  /**
   * The key caps of the control, in clusters side by side, each cluster in
   * lines, centered one above another as on a keyboard, and each line a list
   * of the labels of its caps; or `mouse` for the mouse.
   */
  readonly caps: readonly (readonly (readonly string[])[])[] | 'mouse';
  /** The message that tells what the control does. */
  readonly labelKey: PlainMessageId;
}

/**
 * A button or a stick of a gamepad, as the sheet draws it: a face button,
 * colored as on a Logitech F310, a shoulder button, Start, Back, or a
 * stick.
 */
type PadBadge =
  | { readonly kind: 'face'; readonly label: 'A' | 'B' | 'Y' }
  | { readonly kind: 'shoulder'; readonly label: 'LB' | 'RB' }
  | { readonly kind: 'start' }
  | { readonly kind: 'back' }
  | { readonly kind: 'stick'; readonly label: 'L' | 'R' };

/** A control of the gamepad, as the sheet lists it. */
interface PadRow {
  /** The buttons and sticks of the control, side by side. */
  readonly badges: readonly PadBadge[];
  /** The message that tells what the control does. */
  readonly labelKey: PlainMessageId;
}

/**
 * A touch control, as the sheet draws it: the stick, a finger dragged, two
 * fingers pinching, the action button, a finger tapping, or the buttons of
 * the bag, the help sheet and the chat.
 */
type TouchBadge = 'stick' | 'drag' | 'pinch' | 'action' | 'tap' | 'buttons';

/** A touch control, as the sheet lists it. */
interface TouchRow {
  /** What the control is drawn as. */
  readonly badge: TouchBadge;
  /** The message that tells what the control does. */
  readonly labelKey: PlainMessageId;
}

/**
 * The controls of the keyboard and the mouse the sheet lists, in the order
 * it lists them: first those of play, the chat among them, and then those
 * of the bag, the dialogues and the sheet itself.
 */
const CONTROL_ROWS: readonly ControlRow[] = [
  { caps: [[['W'], ['A', 'S', 'D']]], labelKey: 'help.walk' },
  { caps: [[['↑'], ['←', '↓', '→']]], labelKey: 'help.turn' },
  { caps: 'mouse', labelKey: 'help.mouse' },
  { caps: [[['Space']]], labelKey: 'help.interact' },
  { caps: [[['Enter']]], labelKey: 'help.chat' },
  { caps: [[['I']]], labelKey: 'help.bag' },
  {
    caps: [[['↑'], ['←', '↓', '→']], [['Enter']]],
    labelKey: 'help.choose',
  },
  { caps: [[['Esc']]], labelKey: 'help.escape' },
  { caps: [[['H']]], labelKey: 'help.help' },
  { caps: [[['R']]], labelKey: 'help.restart' },
];

/**
 * The controls of the gamepad the sheet lists, in the order it lists them,
 * as on the page of the keyboard.
 */
const PAD_ROWS: readonly PadRow[] = [
  { badges: [{ kind: 'stick', label: 'L' }], labelKey: 'help.walk' },
  { badges: [{ kind: 'stick', label: 'R' }], labelKey: 'help.turn' },
  {
    badges: [
      { kind: 'shoulder', label: 'LB' },
      { kind: 'shoulder', label: 'RB' },
    ],
    labelKey: 'help.zoom',
  },
  { badges: [{ kind: 'face', label: 'A' }], labelKey: 'help.padInteract' },
  { badges: [{ kind: 'face', label: 'Y' }], labelKey: 'help.padBag' },
  {
    badges: [
      { kind: 'stick', label: 'L' },
      { kind: 'face', label: 'A' },
    ],
    labelKey: 'help.choose',
  },
  { badges: [{ kind: 'face', label: 'B' }], labelKey: 'help.escape' },
  { badges: [{ kind: 'start' }], labelKey: 'help.padHelp' },
  { badges: [{ kind: 'back' }], labelKey: 'help.restart' },
];

/** The touch controls the sheet lists, in the order it lists them. */
const TOUCH_ROWS: readonly TouchRow[] = [
  { badge: 'stick', labelKey: 'help.touchWalk' },
  { badge: 'drag', labelKey: 'help.touchTurn' },
  { badge: 'pinch', labelKey: 'help.touchZoom' },
  { badge: 'action', labelKey: 'help.touchAction' },
  { badge: 'tap', labelKey: 'help.touchChoose' },
  { badge: 'buttons', labelKey: 'help.touchButtons' },
];

/** The messages of the paragraphs of the welcome, under its title. */
const WELCOME_PARAGRAPHS: readonly PlainMessageId[] = [
  'welcome.village',
  'welcome.unrest',
  'welcome.invite',
];

/** The messages that name the pages, in the order of the pages. */
const PAGE_NAMES: readonly PlainMessageId[] = [
  'help.keyboard',
  'help.gamepad',
  'help.touch',
  'help.credits',
];

/**
 * The arrows of the four ways a stick is pushed or a finger dragged, around
 * the edge of a picture.
 */
const ARROWS_PATH =
  'M32 2 L37 8 L27 8Z M32 62 L37 56 L27 56Z ' +
  'M2 32 L8 27 L8 37Z M62 32 L56 27 L56 37Z';

/** Where the source code of the game is. */
const SOURCE_URL = 'https://github.com/imacat/clovervale';

/** Where the documentation of the game for developers is. */
const DOCS_URL = 'https://clovervale.imacat.idv.tw/docs/';

/** The labels of the key caps drawn wide. */
const WIDE_CAPS: ReadonlySet<string> = new Set(['Space', 'Enter', 'Esc']);

/**
 * Draws a small piece of parchment, its corners curled, with a question
 * mark in the middle.
 *
 * @returns {SVGElement} The parchment.
 */
function drawParchment(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M14 8 L46 6 C50 6 52 9 51 13 L50 30 L53 48 C54 54 50 57 46 57 ' +
        'L18 58 C13 58 11 55 12 51 L14 34 L11 15 C10 10 11 8 14 8Z',
      class: 'help-icon-sheet',
    }),
    createSvgElement('path', {
      d: 'M46 6 C50 6 52 9 51 13 C48 12 46 10 46 6Z',
      class: 'help-icon-curl',
    }),
    createSvgElement('path', {
      d: 'M18 58 C13 58 11 55 12 51 C15 52 17 54 18 58Z',
      class: 'help-icon-curl',
    }),
    createSvgElement('path', {
      d: 'M24 25 C24 17 40 16 40 25 C40 31 32 31 32 38',
      class: 'help-icon-mark',
    }),
    createSvgElement('circle', {
      cx: '32',
      cy: '46',
      r: '3',
      class: 'help-icon-dot',
    }),
  ]);
}

/**
 * Draws a mouse, its left button pressed, with arrows of a drag beside it.
 *
 * @returns {SVGElement} The mouse.
 */
function drawMouse(): SVGElement {
  return drawPicture([
    createSvgElement('rect', {
      x: '20',
      y: '8',
      width: '24',
      height: '40',
      rx: '12',
      class: 'help-mouse-body',
    }),
    createSvgElement('path', {
      d: 'M32 8 L32 24 L20 24 L20 20 C20 13 25 8 32 8Z',
      class: 'help-mouse-button',
    }),
    createSvgElement('path', {
      d: 'M20 24 L44 24 M32 8 L32 24',
      class: 'help-mouse-line',
    }),
    createSvgElement('path', {
      d: 'M6 56 L58 56 M12 51 L6 56 L12 61 M52 51 L58 56 L52 61',
      class: 'help-mouse-drag',
    }),
  ]);
}

/**
 * Draws the key caps of a control.
 *
 * @param {ControlRow} row - The control.
 * @returns {HTMLDivElement} The key caps.
 */
function drawCaps(row: ControlRow): HTMLDivElement {
  const caps: HTMLDivElement = document.createElement('div');
  caps.className = 'help-caps';
  if (row.caps === 'mouse') {
    const mouse: HTMLDivElement = document.createElement('div');
    mouse.className = 'help-mouse';
    mouse.append(drawMouse());
    caps.append(mouse);
    return caps;
  }
  for (const lines of row.caps) {
    const cluster: HTMLDivElement = document.createElement('div');
    cluster.className = 'help-cap-cluster';
    for (const labels of lines) {
      const line: HTMLDivElement = document.createElement('div');
      line.className = 'help-cap-line';
      for (const label of labels) {
        const cap: HTMLElement = document.createElement('kbd');
        cap.className = WIDE_CAPS.has(label)
          ? 'help-cap is-wide'
          : 'help-cap';
        cap.textContent = label;
        line.append(cap);
      }
      cluster.append(line);
    }
    caps.append(cluster);
  }
  return caps;
}

/**
 * Draws a stick of a gamepad from above, with arrows of the ways it is
 * pushed around it, and the side it is on in the middle.
 *
 * @param {'L' | 'R'} label - The side of the stick.
 * @returns {SVGElement} The stick.
 */
function drawStick(label: 'L' | 'R'): SVGElement {
  const text: SVGElement = createSvgElement('text', {
    x: '32',
    y: '33',
    class: 'help-pad-stick-label',
  });
  text.textContent = label;
  return drawPicture([
    createSvgElement('path', { d: ARROWS_PATH, class: 'help-pad-arrow' }),
    createSvgElement('circle', {
      cx: '32',
      cy: '32',
      r: '22',
      class: 'help-pad-stick-ring',
    }),
    createSvgElement('circle', {
      cx: '32',
      cy: '32',
      r: '15',
      class: 'help-pad-stick-cap',
    }),
    text,
  ]);
}

/**
 * Draws a button or a stick of a gamepad.
 *
 * @param {PadBadge} badge - The button or the stick.
 * @returns {HTMLElement} What it is drawn as.
 */
function drawBadge(badge: PadBadge): HTMLElement {
  if (badge.kind === 'stick') {
    const picture: HTMLDivElement = document.createElement('div');
    picture.className = 'help-pad-picture';
    picture.append(drawStick(badge.label));
    return picture;
  }
  const button: HTMLElement = document.createElement('kbd');
  if (badge.kind === 'face') {
    button.className = `help-pad-face is-${badge.label.toLowerCase()}`;
    button.textContent = badge.label;
  } else if (badge.kind === 'shoulder') {
    button.className = 'help-pad-shoulder';
    button.textContent = badge.label;
  } else {
    // Back is drawn as Start is, small and oval.
    button.className = 'help-pad-start';
    button.textContent = badge.kind === 'start' ? 'START' : 'BACK';
  }
  return button;
}

/**
 * Draws the buttons and sticks of a control of the gamepad.
 *
 * @param {PadRow} row - The control.
 * @returns {HTMLDivElement} The buttons and sticks.
 */
function drawBadges(row: PadRow): HTMLDivElement {
  const caps: HTMLDivElement = document.createElement('div');
  caps.className = 'help-caps is-pad';
  caps.append(...row.badges.map(drawBadge));
  return caps;
}

/**
 * Draws a fingertip, as a round mark.
 *
 * @param {number} x - Its middle, across the picture.
 * @param {number} y - Its middle, down the picture.
 * @param {number} radius - Its radius.
 * @returns {SVGElement} The fingertip.
 */
function drawFingertip(x: number, y: number, radius: number): SVGElement {
  return createSvgElement('circle', {
    cx: String(x),
    cy: String(y),
    r: String(radius),
    class: 'help-touch-finger',
  });
}

/**
 * Draws a touch control in a picture.
 *
 * @param {TouchBadge} badge - The control.
 * @returns {HTMLDivElement} The picture.
 */
function drawTouchPicture(badge: TouchBadge): HTMLDivElement {
  const picture: HTMLDivElement = document.createElement('div');
  picture.className = 'help-touch-picture';
  if (badge === 'stick') {
    picture.append(
      drawPicture([
        createSvgElement('path', { d: ARROWS_PATH, class: 'help-pad-arrow' }),
        createSvgElement('circle', {
          cx: '32',
          cy: '32',
          r: '22',
          class: 'help-touch-base',
        }),
        createSvgElement('circle', {
          cx: '39',
          cy: '25',
          r: '11',
          class: 'help-touch-knob',
        }),
      ]),
    );
  } else if (badge === 'drag') {
    picture.append(
      drawPicture([
        createSvgElement('path', { d: ARROWS_PATH, class: 'help-pad-arrow' }),
        drawFingertip(32, 32, 10),
      ]),
    );
  } else if (badge === 'pinch') {
    picture.append(
      drawPicture([
        createSvgElement('path', {
          d: 'M8 56 L56 8 M8 56 L8 45 M8 56 L19 56 M56 8 L45 8 M56 8 L56 19',
          class: 'help-touch-line',
        }),
        drawFingertip(22, 42, 8),
        drawFingertip(42, 22, 8),
      ]),
    );
  } else if (badge === 'action') {
    const button: HTMLDivElement = document.createElement('div');
    button.className = 'help-touch-action';
    button.append(drawHand());
    picture.append(button);
  } else if (badge === 'tap') {
    picture.append(
      drawPicture([
        createSvgElement('circle', {
          cx: '32',
          cy: '32',
          r: '26',
          class: 'help-touch-ripple',
        }),
        createSvgElement('circle', {
          cx: '32',
          cy: '32',
          r: '18',
          class: 'help-touch-ripple',
        }),
        drawFingertip(32, 32, 9),
      ]),
    );
  } else {
    picture.classList.add('is-wide');
    for (const draw of [drawBag, drawParchment, drawChatIcon]) {
      const button: HTMLDivElement = document.createElement('div');
      button.className = 'help-touch-button';
      button.append(draw());
      picture.append(button);
    }
  }
  return picture;
}

/**
 * Draws a touch control in its place on the sheet.
 *
 * @param {TouchRow} row - The control.
 * @returns {HTMLDivElement} The control drawn.
 */
function drawTouchBadge(row: TouchRow): HTMLDivElement {
  const caps: HTMLDivElement = document.createElement('div');
  caps.className = 'help-caps is-pad';
  caps.append(drawTouchPicture(row.badge));
  return caps;
}

/**
 * Draws a link that opens in a new tab, so that the game stays open.
 * Enter pressed while the link has the focus opens it and is for nothing
 * else on the page.
 *
 * @param {string} url - Where the link goes.
 * @returns {HTMLAnchorElement} The link.
 */
function drawLink(url: string): HTMLAnchorElement {
  const link: HTMLAnchorElement = document.createElement('a');
  link.className = 'help-link';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      event.stopPropagation();
    }
  });
  return link;
}

/**
 * Draws a page of the sheet: a list of controls, each with its keys and
 * what it does, which is to be told.
 *
 * @param {readonly HTMLDivElement[]} keys - The keys of each control.
 * @returns {[HTMLDivElement, HTMLDivElement[]]} The page, and the places
 *   to tell what each control does in.
 */
function drawPage(
  keys: readonly HTMLDivElement[],
): [HTMLDivElement, HTMLDivElement[]] {
  const list: HTMLDivElement = document.createElement('div');
  list.className = 'help-controls';
  const labels: HTMLDivElement[] = keys.map(
    (caps: HTMLDivElement): HTMLDivElement => {
      const item: HTMLDivElement = document.createElement('div');
      item.className = 'help-control';
      const label: HTMLDivElement = document.createElement('div');
      label.className = 'help-label';
      item.append(caps, label);
      list.append(item);
      return label;
    },
  );
  return [list, labels];
}

/**
 * Creates the help sheet of the page: its button right of the icon of the
 * bag, a piece of parchment with a question mark, with the key that opens
 * it, H, on it, and, while the sheet is open, the sheet itself in the
 * middle of the page, with its title, under it the name of its page and a
 * dot for each page, the dot of the page shown marked, between arrows that
 * turn to the page before and after, the controls of the page, each with
 * its keys and what it does, a cross that closes it at its top right, a
 * button that closes it at its foot, and under that, in smaller words, a
 * line with links to the source code of the game and to its documentation
 * for developers, which open in a new tab and leave the sheet as it is,
 * as clicked or tapped, or with Enter while they have the focus.
 * The first page tells the keyboard and the mouse, the second the gamepad,
 * its buttons drawn as on a Logitech F310, and the third the touch
 * controls, drawn as small pictures; while the sheet offers the credits of
 * the game, a fourth page tells them, and before that there is no trace of
 * it.  While the sheet shows the welcome to the game, a smaller sheet of
 * the same parchment stands in the middle of the page in its place, with
 * the welcome as its title, a few lines under it that tell the world the
 * player has entered, and at its foot, in smaller words, a line that tells
 * to press any key or, on a touch device, to tap to go on, and a click or a
 * tap anywhere on the page outside the panel moves on to the sheet.  While
 * the sheet is open, no click on the page outside the panel reaches the
 * game underneath.  What the sheet shows is worded again in each language
 * the page comes to speak.
 *
 * @param {HTMLElement} parent - What the sheet is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {HelpSheet} sheet - The help sheet.
 * @param {HelpActions} actions - What the sheet calls as the player clicks
 *   or taps on it.
 * @param {() => boolean} isTouch - Tells whether the page is used by
 *   touch, so that the line at the foot of the welcome tells to tap rather
 *   than to press a key.
 * @param {() => boolean} isPad - Tells whether the page is played with a
 *   gamepad, so that the line at the foot of the welcome and the label of
 *   the button tell of its buttons rather than the keys, unless the page is
 *   used by touch.
 * @returns {HelpView} The sheet as shown.
 */
export function createHelpView(
  parent: HTMLElement,
  translator: Translator,
  sheet: HelpSheet,
  actions: HelpActions,
  isTouch: () => boolean,
  isPad: () => boolean,
): HelpView {
  const { clickButton, close, moveOn }: HelpActions = actions;
  const button: HTMLDivElement = createClickable('help-button', clickButton);
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'help-key';
  key.textContent = 'H';
  // Start on the gamepad, shown in place of the key while the gamepad is
  // played with.
  const padKey: HTMLElement = drawBadge({ kind: 'start' });
  padKey.classList.add('help-pad-key');
  button.append(drawParchment(), key, padKey);

  const veil: HTMLDivElement = document.createElement('div');
  veil.className = 'help';
  const frame: HTMLDivElement = document.createElement('div');
  frame.className = 'help-sheet';
  const welcome: HTMLDivElement = document.createElement('div');
  welcome.className = 'help-welcome';
  for (const element of [veil, frame, welcome]) {
    for (const type of ['pointerdown', 'click', 'wheel', 'contextmenu']) {
      element.addEventListener(type, (event: Event) => {
        if (type === 'pointerdown' || type === 'contextmenu') {
          event.preventDefault();
        }
        event.stopPropagation();
      });
    }
  }
  for (const element of [veil, welcome]) {
    element.addEventListener('click', () => {
      if (sheet.isWelcoming) {
        moveOn();
      }
    });
  }
  welcome.setAttribute('role', 'dialog');
  welcome.setAttribute('aria-modal', 'true');
  welcome.setAttribute('aria-labelledby', 'help-welcome-title');
  const welcomeTitle: HTMLHeadingElement = document.createElement('h2');
  welcomeTitle.className = 'help-welcome-title';
  welcomeTitle.id = 'help-welcome-title';
  const welcomeParagraphs: HTMLParagraphElement[] = WELCOME_PARAGRAPHS.map(
    (): HTMLParagraphElement => {
      const paragraph: HTMLParagraphElement = document.createElement('p');
      paragraph.className = 'help-welcome-text';
      return paragraph;
    },
  );
  const welcomeHint: HTMLParagraphElement = document.createElement('p');
  welcomeHint.className = 'help-welcome-hint';
  welcome.append(welcomeTitle, ...welcomeParagraphs, welcomeHint);
  frame.setAttribute('role', 'dialog');
  frame.setAttribute('aria-modal', 'true');
  frame.setAttribute('aria-labelledby', 'help-title');
  const title: HTMLHeadingElement = document.createElement('h2');
  title.className = 'help-title';
  title.id = 'help-title';
  const subtitle: HTMLDivElement = document.createElement('div');
  subtitle.className = 'help-subtitle';
  const cross: HTMLDivElement = createClickable('help-close', close);
  const [keyboardPage, keyboardLabels] = drawPage(CONTROL_ROWS.map(drawCaps));
  const [padPage, padLabels] = drawPage(PAD_ROWS.map(drawBadges));
  const [touchPage, touchLabels] = drawPage(TOUCH_ROWS.map(drawTouchBadge));
  keyboardPage.classList.add('is-keyboard-page');
  padPage.classList.add('is-pad-page');
  touchPage.classList.add('is-touch-page');
  const credits: CreditsView = drawCredits(translator);
  const creditsPage: HTMLDivElement = document.createElement('div');
  creditsPage.className = 'help-credits-page';
  creditsPage.append(credits.element);
  const pages: readonly HTMLDivElement[] = [
    keyboardPage,
    padPage,
    touchPage,
    creditsPage,
  ];
  const turnBy = (step: number): void => {
    sheet.turnToPage(sheet.page + step);
    render();
  };
  const previous: HTMLDivElement = createClickable('help-previous', () => {
    turnBy(-1);
  });
  const next: HTMLDivElement = createClickable('help-next', () => {
    turnBy(1);
  });
  const dots: HTMLDivElement = document.createElement('div');
  dots.className = 'help-dots';
  dots.setAttribute('role', 'img');
  const dotList: HTMLSpanElement[] = pages.map((): HTMLSpanElement => {
    const dot: HTMLSpanElement = document.createElement('span');
    dot.className = 'help-dot';
    dots.append(dot);
    return dot;
  });
  const pager: HTMLDivElement = document.createElement('div');
  pager.className = 'help-pager';
  pager.append(previous, subtitle, dots, next);
  const ok: HTMLDivElement = createClickable('help-ok', close);
  const links: HTMLParagraphElement = document.createElement('p');
  links.className = 'help-links';
  const sourceLabel: HTMLSpanElement = document.createElement('span');
  const sourceLink: HTMLAnchorElement = drawLink(SOURCE_URL);
  sourceLink.textContent = 'GitHub';
  const separator: HTMLSpanElement = document.createElement('span');
  separator.className = 'help-links-separator';
  separator.setAttribute('aria-hidden', 'true');
  separator.textContent = '·';
  const docsLink: HTMLAnchorElement = drawLink(DOCS_URL);
  links.append(sourceLabel, sourceLink, separator, docsLink);
  frame.append(title, cross, pager, ...pages, ok, links);
  parent.append(button, veil, frame, welcome);

  const render = (): void => {
    const isPadShown: boolean = !isTouch() && isPad();
    const label: string = translator.translate(
      isPadShown ? 'help.padIcon' : 'help.icon',
    );
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(sheet.isOpen));
    veil.hidden = !sheet.isOpen;
    frame.hidden = !sheet.isOpen || sheet.isWelcoming;
    welcome.hidden = !sheet.isWelcoming;
    welcomeTitle.textContent = translator.translate('welcome.title');
    WELCOME_PARAGRAPHS.forEach((key: PlainMessageId, index: number) => {
      const paragraph: HTMLParagraphElement | undefined =
        welcomeParagraphs[index];
      if (paragraph !== undefined) {
        paragraph.textContent = translator.translate(key);
      }
    });
    let hintKey: PlainMessageId = 'welcome.hint';
    if (isTouch()) {
      hintKey = 'welcome.touchHint';
    } else if (isPadShown) {
      hintKey = 'welcome.padHint';
    }
    welcomeHint.textContent = translator.translate(hintKey);
    title.textContent = translator.translate('help.title');
    const closeLabel: string = translator.translate('help.close');
    cross.title = closeLabel;
    cross.setAttribute('aria-label', closeLabel);
    const tellLabels = (
      rows: readonly (ControlRow | PadRow | TouchRow)[],
      labels: readonly HTMLDivElement[],
    ): void => {
      rows.forEach((row: ControlRow | PadRow | TouchRow, index: number) => {
        const text: HTMLDivElement | undefined = labels[index];
        if (text !== undefined) {
          text.textContent = translator.translate(row.labelKey);
        }
      });
    };
    tellLabels(CONTROL_ROWS, keyboardLabels);
    tellLabels(PAD_ROWS, padLabels);
    tellLabels(TOUCH_ROWS, touchLabels);
    credits.relabel();
    const { page, pageCount } = sheet;
    pages.forEach((shown: HTMLDivElement, index: number) => {
      shown.hidden = index !== page;
    });
    dotList.forEach((dot: HTMLSpanElement, index: number) => {
      dot.classList.toggle('is-current', index === page);
      dot.hidden = index >= pageCount;
    });
    dots.setAttribute(
      'aria-label',
      translator.translate('help.page', {
        page: String(page + 1),
        count: String(pageCount),
      }),
    );
    subtitle.textContent = translator.translate(
      PAGE_NAMES[page] ?? 'help.keyboard',
    );
    const arrows: readonly [HTMLDivElement, PlainMessageId, boolean][] = [
      [previous, 'help.previous', page > 0],
      [next, 'help.next', page < pageCount - 1],
    ];
    for (const [arrow, key, isEnabled] of arrows) {
      const arrowLabel: string = translator.translate(key);
      arrow.title = arrowLabel;
      arrow.setAttribute('aria-label', arrowLabel);
      arrow.setAttribute('aria-disabled', String(!isEnabled));
      arrow.classList.toggle('is-disabled', !isEnabled);
    }
    ok.textContent = translator.translate('help.ok');
    sourceLabel.textContent = translator.translate('help.source');
    docsLink.textContent = translator.translate('help.docs');
  };
  render();
  translator.addListener(render);
  return { render };
}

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
 * @module client/overlays/bag-view Showing the bag of the player of the page:
 *   its icon in a corner of the page, and, while it is open, a backpack in
 *   the middle of the page with its slots and the menu of an item.
 */

import { INVENTORY_SIZE } from '@clovervale/shared';
import type { ItemKindId } from '@clovervale/shared';

import type { PlainMessageId } from '../messages/en.ts';
import { nameItem } from '../words/item-words.ts';
import type { Translator } from '../words/translator.ts';
import { drawBackpack } from './icons.ts';
import { BAG_COLUMNS, ITEM_ACTIONS } from './inventory-bag.ts';
import type { InventoryBag, MenuEntry } from './inventory-bag.ts';
import {
  createClickable,
  createModal,
  createSvgElement,
  drawPicture,
} from './view-elements.ts';
import type { ButtonCues, Modal } from './view-elements.ts';

/** The bag as the page shows it. */
export interface BagView {
  /**
   * Shows the bag with what the player carries now and its silver coins.
   *
   * @param {readonly ItemKindId[]} inventory - The items, in the order of
   *   the slots they fill.
   * @param {number} silver - The number of silver coins the player has.
   */
  readonly show: (inventory: readonly ItemKindId[], silver: number) => void;
  /** Shows the bag as it is now, after a key has changed it. */
  readonly render: () => void;
  /** Shows or hides the icon as it is offered now. */
  readonly renderIcon: () => void;
}

/** What the bag calls as the player clicks or taps on it. */
export interface BagActions {
  /** Called when the icon is clicked. */
  readonly clickIcon: () => void;
  /**
   * Called when a slot is clicked.
   *
   * @param {number} slot - The place of the slot, from 0.
   */
  readonly clickSlot: (slot: number) => void;
  /**
   * Called when an action of the menu of an item is clicked.
   *
   * @param {number} index - The place of the action in the menu, from 0.
   */
  readonly clickAction: (index: number) => void;
  /** Called when the cross that closes the bag is clicked. */
  readonly close: () => void;
}

/** A slot of the inventory, as it is shown. */
export interface SlotView {
  /** The kind of the item in the slot, or `null` for an empty slot. */
  readonly kind: ItemKindId | null;
  /**
   * The name of the item in the slot, in the language of the page, or
   * `null` for an empty slot.
   */
  readonly name: string | null;
}

/** The picture of the open bag, a backpack of leather. */
const BACKPACK_URL = `${import.meta.env.BASE_URL}images/backpack.webp`;

/** The outline of a heart-shaped leaflet of a clover, pointing up. */
const LEAFLET_PATH =
  'M32 34 C27 31 18 27 18 19 C18 11 28 8 32 18 C36 8 46 11 46 19 ' +
  'C46 27 37 31 32 34Z';

/**
 * Draws a small four-leaf clover.
 *
 * @returns {SVGElement} The clover.
 */
function drawClover(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d: 'M32 34 C33 44 36 51 42 56',
      class: 'bag-clover-stalk',
    }),
    ...[0, 1, 2, 3].map((quarter: number) =>
      createSvgElement('path', {
        d: LEAFLET_PATH,
        transform: `rotate(${String(quarter * 90)} 32 32)`,
        class: 'bag-clover-leaflet',
      }),
    ),
  ]);
}

/**
 * Draws a small sword, its point up and to the right: its blade, its
 * crossguard, its grip and its pommel.
 *
 * @returns {SVGElement} The sword.
 */
function drawSword(): SVGElement {
  const turn = 'rotate(45 32 32)';
  return drawPicture([
    createSvgElement('path', {
      d: 'M32 3 L36.5 10 L36.5 41 L27.5 41 L27.5 10Z',
      transform: turn,
      class: 'bag-sword-blade',
    }),
    createSvgElement('path', {
      d: 'M32 9 L32 39',
      transform: turn,
      class: 'bag-sword-fuller',
    }),
    createSvgElement('rect', {
      x: '30',
      y: '45',
      width: '4',
      height: '10',
      transform: turn,
      class: 'bag-sword-grip',
    }),
    createSvgElement('rect', {
      x: '21',
      y: '40',
      width: '22',
      height: '5',
      rx: '2',
      transform: turn,
      class: 'bag-sword-guard',
    }),
    createSvgElement('circle', {
      cx: '32',
      cy: '58',
      r: '3.5',
      transform: turn,
      class: 'bag-sword-guard',
    }),
  ]);
}

/**
 * Draws a small piece of leather armor, seen from the front:
 * its body, cut low at the neck and round at the arms, laced up its front
 * and belted at its waist.
 *
 * @returns {SVGElement} The armor.
 */
function drawLeatherArmor(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M21 9 L27 9 C28 16 36 16 37 9 L43 9 L53 16 L50 27 C47 27 46 29 ' +
        '46 32 L46 54 C38 58 26 58 18 54 L18 32 C18 29 17 27 14 27 ' +
        'L11 16Z',
      class: 'bag-armor-body',
    }),
    createSvgElement('path', {
      d: 'M32 16 L32 46',
      class: 'bag-armor-lacing',
    }),
    createSvgElement('path', {
      d: 'M18 46 C26 48 38 48 46 46',
      class: 'bag-armor-belt',
    }),
  ]);
}

/**
 * Draws a small healing potion: a round bottle of red liquid with a
 * narrow neck, stopped with a cork, and a gleam on its glass.
 *
 * @returns {SVGElement} The potion.
 */
function drawHealingPotion(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M27 14 L37 14 L37 25 C46 28 52 35 52 43 C52 53 43 59 32 59 ' +
        'C21 59 12 53 12 43 C12 35 18 28 27 25Z',
      class: 'bag-potion-glass',
    }),
    createSvgElement('path', {
      d:
        'M15 41 C21 38 27 44 32 41 C37 38 43 44 49 41 C50 51 42 56 32 56 ' +
        'C22 56 14 51 15 41Z',
      class: 'bag-potion-liquid',
    }),
    createSvgElement('path', {
      d: 'M19 38 C20 34 23 31 27 29',
      class: 'bag-potion-gleam',
    }),
    createSvgElement('rect', {
      x: '26',
      y: '5',
      width: '12',
      height: '10',
      rx: '2',
      class: 'bag-potion-cork',
    }),
  ]);
}

/**
 * Draws a small message from Clovervale: a torn, pale piece of cloth, with
 * lines of writing scrawled across it.
 *
 * @returns {SVGElement} The message.
 */
function drawClovervaleMessage(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M10 14 L18 11 L24 14 L31 10 L38 13 L46 10 L54 14 L52 22 L55 30 ' +
        'L51 38 L54 46 L50 54 L42 51 L35 55 L27 52 L19 55 L11 51 L13 43 ' +
        'L9 35 L12 27 L9 20Z',
      class: 'bag-message-cloth',
    }),
    createSvgElement('path', {
      d:
        'M17 21 C21 18 24 24 28 20 C32 17 35 23 40 20 C43 18 45 21 47 20 ' +
        'M17 30 C20 27 24 33 27 29 C31 26 34 31 38 28 C42 26 44 30 47 28 ' +
        'M17 39 C21 36 23 42 27 38 C31 35 34 41 38 37 C41 35 43 38 46 37 ' +
        'M17 47 C20 45 23 49 26 46 C29 44 31 48 34 46',
      class: 'bag-message-writing',
    }),
  ]);
}

/**
 * Draws a small token of the Clovervale spy: a chunky gold signet ring,
 * seen from the front a little from above, with a thick band, swelling
 * shoulders and a broad oval bezel on top, the enemy's emblem on its face.
 *
 * @returns {SVGElement} The token.
 */
function drawSpyToken(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M32 20 C44 20 52 29 52 40 C52 51 43 59 32 59 C21 59 12 51 12 40 ' +
        'C12 29 20 20 32 20Z M32 29 C25 29 21 34 21 40 C21 46 26 50 32 50 ' +
        'C38 50 43 46 43 40 C43 34 39 29 32 29Z',
      'fill-rule': 'evenodd',
      class: 'bag-token-band',
    }),
    ...[
      [19, 25],
      [45, 25],
    ].map(([cx, cy]: number[]) =>
      createSvgElement('circle', {
        cx: String(cx),
        cy: String(cy),
        r: '6',
        class: 'bag-token-band',
      }),
    ),
    createSvgElement('ellipse', {
      cx: '32',
      cy: '19',
      rx: '18',
      ry: '12',
      class: 'bag-token-bezel',
    }),
    createSvgElement('ellipse', {
      cx: '32',
      cy: '18',
      rx: '13',
      ry: '8',
      class: 'bag-token-seal',
    }),
    createSvgElement('path', {
      d: 'M32 12 L38 18 L32 24 L26 18Z M23 18 L25 18 M39 18 L41 18',
      class: 'bag-token-emblem',
    }),
  ]);
}

/**
 * Draws a small jar of Martha's ointment: a squat earthenware jar with a
 * band of darker clay around its belly, its mouth covered with a cloth tied
 * around the neck with string, the ends of the knot hanging down.
 *
 * @returns {SVGElement} The jar.
 */
function drawMarthaOintment(): SVGElement {
  return drawPicture([
    createSvgElement('path', {
      d:
        'M25 23 L39 23 C49 28 53 37 52 45 C51 53 44 58 32 58 ' +
        'C20 58 13 53 12 45 C11 37 15 28 25 23Z',
      class: 'bag-ointment-jar',
    }),
    createSvgElement('path', {
      d: 'M13 39 C24 42 40 42 51 39',
      class: 'bag-ointment-band',
    }),
    createSvgElement('path', {
      d:
        'M20 22 C20 14 26 9 32 9 C38 9 44 14 44 22 L47 28 ' +
        'C40 26 24 26 17 28Z',
      class: 'bag-ointment-cloth',
    }),
    createSvgElement('path', {
      d: 'M20 22 C27 24.5 37 24.5 44 22 M44 23 L48 32 M44 23 L42 33',
      class: 'bag-ointment-string',
    }),
  ]);
}

/** What each kind of item is drawn as in a slot of the bag. */
const ITEM_PICTURES: Readonly<Record<ItemKindId, () => SVGElement>> = {
  clover: drawClover,
  sword: drawSword,
  'leather-armor': drawLeatherArmor,
  'healing-potion': drawHealingPotion,
  'clovervale-message': drawClovervaleMessage,
  'spy-token': drawSpyToken,
  'martha-ointment': drawMarthaOintment,
};

/**
 * Draws a small silver coin, seen from the front: its milled rim, its
 * raised face, a four-leaf clover struck on it, and a gleam.
 *
 * @returns {SVGElement} The coin.
 */
function drawSilverCoin(): SVGElement {
  return drawPicture([
    createSvgElement('circle', {
      cx: '32',
      cy: '32',
      r: '28',
      class: 'bag-coin-rim',
    }),
    createSvgElement('circle', {
      cx: '32',
      cy: '32',
      r: '20',
      class: 'bag-coin-face',
    }),
    ...[0, 1, 2, 3].map((quarter: number) =>
      createSvgElement('path', {
        d: LEAFLET_PATH,
        transform:
          `rotate(${String(quarter * 90)} 32 32) ` +
          'translate(32 32) scale(0.5) translate(-32 -32)',
        class: 'bag-coin-clover',
      }),
    ),
    createSvgElement('path', {
      d: 'M15 24 C18 17 24 12 31 10',
      class: 'bag-coin-gleam',
    }),
  ]);
}

/** The room between the menu of an item and the slot it is open on. */
const MENU_SPACING = 4;

/**
 * Keeps a number within a range, the low end winning over the high.
 *
 * @param {number} value - The number.
 * @param {number} low - The low end of the range.
 * @param {number} high - The high end of the range.
 * @returns {number} The nearest number within the range.
 */
function clampWithin(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high));
}

/**
 * Places the menu of an item over the slots: below the slot it is open on,
 * if it fits within the slots there, or else above the slot, if it fits
 * there, or else as near below it as the slots allow; and starting at the
 * left of the slot, as far as the slots allow.
 *
 * @param {HTMLElement} menu - The menu, shown.
 * @param {HTMLElement} slot - The slot it is open on.
 * @param {HTMLElement} grid - The slots, beside which the menu and the slot
 *   are placed alike.
 */
function placeMenu(
  menu: HTMLElement,
  slot: HTMLElement,
  grid: HTMLElement,
): void {
  const height: number = menu.offsetHeight;
  const gridTop: number = grid.offsetTop;
  const gridBottom: number = gridTop + grid.offsetHeight;
  const below: number = slot.offsetTop + slot.offsetHeight + MENU_SPACING;
  const above: number = slot.offsetTop - MENU_SPACING - height;
  let top: number = below;
  if (below + height > gridBottom) {
    top =
      above >= gridTop
        ? above
        : clampWithin(below, gridTop, gridBottom - height);
  }
  const gridLeft: number = grid.offsetLeft;
  const left: number = clampWithin(
    slot.offsetLeft,
    gridLeft,
    gridLeft + grid.offsetWidth - menu.offsetWidth,
  );
  menu.style.top = `${String(top)}px`;
  menu.style.left = `${String(left)}px`;
}

/**
 * Describes the slots of the inventory of the player of the page.
 *
 * @param {Translator} translator - The translator of the text of the page.
 * @param {readonly ItemKindId[]} inventory - What the player carries, in
 *   the order of the slots it fills.
 * @returns {SlotView[]} Every slot of the inventory, the filled ones first,
 *   in their order, and then the empty ones.
 */
export function describeSlots(
  translator: Translator,
  inventory: readonly ItemKindId[],
): SlotView[] {
  return Array.from({ length: INVENTORY_SIZE }, (_, index: number) => {
    const kind: ItemKindId | undefined = inventory[index];
    return kind === undefined
      ? { kind: null, name: null }
      : { kind, name: nameItem(translator, kind, 'plain') };
  });
}

/**
 * Creates the backpack of the player of the page: its icon, a backpack, in the
 * bottom left corner, or the top left on a touch device, with the key that
 * opens it, I, on it, or Y while the gamepad is played with, and neither on a
 * touch device, shown only while it is offered, and lying over the veil of the
 * backpack, so that a click on it closes the backpack again.  While the
 * backpack is open, a picture of it stands in the middle of the page, named by
 * its title to assistive technology alone, with a cross that closes it at its
 * top right, and its slots in a square grid on its flap, each item drawn small
 * as what it is, with its cursor, and the menu of the item the cursor is on
 * while it is open, over the other slots, below the slot or, where the slots
 * have no room for it there, above it, with the actions that cannot be chosen
 * now grayed out.  In light words, on the flap where the page has room for
 * them, and beside or below the backpack, together on a dark backing, where it
 * does not, are the silver coins of the player, drawn as a small silver coin
 * followed by their number, none as well, at the top right of the flap, and,
 * under the slots, a line that names the item the cursor is on, blank for an
 * empty slot, and, a little apart from it, a smaller line that tells the keys,
 * or the buttons of the gamepad, or what to tap on a touch device.  A click on
 * the icon, a slot, an action of the menu or the cross is left to the caller;
 * no click on any part of the backpack reaches the game underneath.  What the
 * backpack shows is worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the bag is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {InventoryBag} bag - The bag.
 * @param {BagActions} actions - What the bag calls as the player clicks or
 *   taps on it.
 * @param {ButtonCues} cues - Tell whether the page is used by touch, so
 *   that the line under the slots tells what to tap rather than the keys;
 *   whether it is played with a gamepad, so that the line under the slots
 *   and the label of the icon tell of its buttons rather than the keys,
 *   unless the page is used by touch; and whether the icon is to be shown
 *   now.
 * @returns {BagView} The bag as shown.
 */
export function createBagView(
  parent: HTMLElement,
  translator: Translator,
  bag: InventoryBag,
  actions: BagActions,
  cues: ButtonCues,
): BagView {
  const { clickIcon, clickSlot, clickAction, close }: BagActions = actions;
  const { isTouch, isPad, isOffered }: ButtonCues = cues;
  let shown: readonly ItemKindId[] = [];
  let shownSilver = 0;
  const { veil, frame }: Modal = createModal(
    parent,
    'bag',
    'bag-window',
    'dialog',
  );
  frame.style.backgroundImage = `url("${BACKPACK_URL}")`;
  const cross: HTMLDivElement = createClickable('bag-close', close);
  const silver: HTMLDivElement = document.createElement('div');
  silver.className = 'bag-silver';
  silver.setAttribute('role', 'img');
  const silverCount: HTMLSpanElement = document.createElement('span');
  silverCount.className = 'bag-silver-count';
  silverCount.setAttribute('aria-hidden', 'true');
  silver.append(drawSilverCoin(), silverCount);
  const body: HTMLDivElement = document.createElement('div');
  body.className = 'bag-body';
  const grid: HTMLDivElement = document.createElement('div');
  grid.className = 'bag-slots';
  grid.style.gridTemplateColumns = `repeat(${String(BAG_COLUMNS)}, auto)`;
  const slots: HTMLDivElement[] = Array.from(
    { length: INVENTORY_SIZE },
    (_, index: number) => {
      const slot: HTMLDivElement = createClickable('bag-slot', () => {
        clickSlot(index);
      });
      grid.append(slot);
      return slot;
    },
  );
  const menu: HTMLDivElement = document.createElement('div');
  menu.className = 'bag-menu';
  menu.setAttribute('role', 'menu');
  const entries: HTMLDivElement[] = ITEM_ACTIONS.map(
    (_, index: number): HTMLDivElement => {
      const entry: HTMLDivElement = createClickable('bag-action', () => {
        clickAction(index);
      });
      entry.setAttribute('role', 'menuitem');
      return entry;
    },
  );
  body.append(grid, menu);
  const itemName: HTMLDivElement = document.createElement('div');
  itemName.className = 'bag-item-name';
  const hint: HTMLDivElement = document.createElement('div');
  hint.className = 'bag-hint';
  // The coins, the name of the item and the line that tells the keys, kept
  // together where they stand off the flap.
  const notes: HTMLDivElement = document.createElement('div');
  notes.className = 'bag-notes';
  notes.append(silver, itemName, hint);
  frame.append(cross, body, notes);
  const icon: HTMLDivElement = createClickable('bag-icon', clickIcon);
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'bag-key';
  key.textContent = 'I';
  // Y on the gamepad, drawn as on the help sheet, shown in place of the key
  // while the gamepad is played with.
  const padKey: HTMLElement = document.createElement('kbd');
  padKey.className = 'help-pad-face is-y bag-pad-key';
  padKey.textContent = 'Y';
  icon.append(drawBackpack(), key, padKey);
  // After the veil, so that the icon lies over it.
  parent.append(icon);

  const render = (): void => {
    const isPadShown: boolean = !isTouch() && isPad();
    const label: string = translator.translate(
      isPadShown ? 'inventory.padIcon' : 'inventory.icon',
    );
    icon.title = label;
    icon.setAttribute('aria-label', label);
    icon.setAttribute('aria-expanded', String(bag.isOpen));
    veil.hidden = !bag.isOpen;
    frame.hidden = !bag.isOpen;
    frame.setAttribute('aria-label', translator.translate('inventory.title'));
    const closeLabel: string = translator.translate('help.close');
    cross.title = closeLabel;
    cross.setAttribute('aria-label', closeLabel);
    const coins: string =
      shownSilver === 1
        ? translator.translate('inventory.silverOne')
        : translator.translate('inventory.silver', {
            count: String(shownSilver),
          });
    silver.title = coins;
    silver.setAttribute('aria-label', coins);
    silverCount.textContent = String(shownSilver);
    let hintKey: PlainMessageId = 'inventory.hint';
    if (isTouch()) {
      hintKey = 'inventory.touchHint';
    } else if (isPadShown) {
      hintKey = 'inventory.padHint';
    }
    hint.textContent = translator.translate(hintKey);
    const kind: ItemKindId | null = bag.cursorItem;
    itemName.textContent =
      kind === null ? '' : nameItem(translator, kind, 'plain');
    describeSlots(translator, shown).forEach(
      (view: SlotView, index: number) => {
        const slot: HTMLDivElement | undefined = slots[index];
        if (slot === undefined) {
          return;
        }
        slot.classList.toggle('is-cursor', index === bag.cursor);
        const isSame: boolean = slot.dataset.kind === view.kind;
        if (view.kind === null) {
          delete slot.dataset.kind;
          slot.removeAttribute('title');
          slot.removeAttribute('aria-label');
          slot.replaceChildren();
          return;
        }
        slot.dataset.kind = view.kind;
        slot.title = view.name ?? '';
        slot.setAttribute('aria-label', view.name ?? '');
        if (!isSame) {
          slot.replaceChildren(ITEM_PICTURES[view.kind]());
        }
      },
    );
    menu.hidden = bag.menuCursor === null;
    const listed: readonly MenuEntry[] = bag.menuEntries;
    menu.replaceChildren(...entries.slice(0, listed.length));
    listed.forEach((listing: MenuEntry, index: number) => {
      const entry: HTMLDivElement | undefined = entries[index];
      if (entry === undefined) {
        return;
      }
      entry.textContent = translator.translate(listing.action.labelKey);
      entry.classList.toggle('is-cursor', index === bag.menuCursor);
      entry.classList.toggle('is-disabled', !listing.isEnabled);
      entry.setAttribute('aria-disabled', String(!listing.isEnabled));
    });
    const slot: HTMLDivElement | undefined = slots[bag.cursor];
    if (!menu.hidden && slot !== undefined) {
      placeMenu(menu, slot, grid);
    }
  };
  render();
  translator.addListener(render);
  return {
    show: (inventory: readonly ItemKindId[], coins: number): void => {
      shown = [...inventory];
      shownSilver = coins;
      render();
    },
    render,
    renderIcon: (): void => {
      const isHidden = !isOffered();
      if (icon.hidden !== isHidden) {
        icon.hidden = isHidden;
      }
    },
  };
}

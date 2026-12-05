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
 * @module client/overlays/view-elements The elements the views of the page are
 *   made of: elements of SVG, small pictures, elements that are clicked, and
 *   sheets shown over the game with a veil around them.
 */

import { tearOnOpening } from './torn-edge.ts';
import type { Corner } from './torn-edge.ts';

/** The namespace of the elements of SVG. */
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/**
 * Makes an element with a class.
 *
 * @param {K} name - The name of the element.
 * @param {string} className - Its class.
 * @returns {HTMLElementTagNameMap[K]} The element.
 * @template K
 */
export function createElement<K extends keyof HTMLElementTagNameMap>(
  name: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const element: HTMLElementTagNameMap[K] = document.createElement(name);
  element.className = className;
  return element;
}

/**
 * Makes an element of SVG.
 *
 * @param {string} name - The name of the element.
 * @param {Readonly<Record<string, string>>} attributes - Its attributes.
 * @returns {SVGElement} The element.
 */
export function createSvgElement(
  name: string,
  attributes: Readonly<Record<string, string>>,
): SVGElement {
  const element: SVGElement = document.createElementNS(SVG_NAMESPACE, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

/**
 * Draws a small picture, 64 units square, hidden from assistive
 * technology.
 *
 * @param {readonly SVGElement[]} parts - What the picture is made of.
 * @returns {SVGElement} The picture.
 */
export function drawPicture(parts: readonly SVGElement[]): SVGElement {
  const svg: SVGElement = createSvgElement('svg', {
    viewBox: '0 0 64 64',
    'aria-hidden': 'true',
  });
  svg.append(...parts);
  return svg;
}

/**
 * Keeps events of the pointer on an element from reaching the game
 * underneath it, and keeps the browser from acting on some of them.
 *
 * @param {HTMLElement} element - The element.
 * @param {readonly string[]} types - The types of the events kept from the
 *   game.
 * @param {readonly string[]} preventedTypes - The types of the events the
 *   browser is kept from acting on.
 */
export function keepPointerFromGame(
  element: HTMLElement,
  types: readonly string[] = ['pointerdown', 'click', 'wheel', 'contextmenu'],
  preventedTypes: readonly string[] = ['pointerdown', 'contextmenu'],
): void {
  for (const type of types) {
    element.addEventListener(type, (event: Event) => {
      if (preventedTypes.includes(type)) {
        event.preventDefault();
      }
      event.stopPropagation();
    });
  }
}

/**
 * Makes an element that does something when it is clicked or tapped, and
 * keeps the pointer from the game underneath it and itself from taking the
 * focus.  No click on it reaches the game underneath.
 *
 * @param {string} className - The class of the element.
 * @param {() => void} onClick - What it does when clicked.
 * @returns {HTMLDivElement} The element.
 */
export function createClickable(
  className: string,
  onClick: () => void,
): HTMLDivElement {
  const element: HTMLDivElement = document.createElement('div');
  element.className = className;
  element.setAttribute('role', 'button');
  element.addEventListener('pointerdown', (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
  });
  element.addEventListener('click', (event: MouseEvent) => {
    event.stopPropagation();
    onClick();
  });
  return element;
}

/** What a view over play asks of the page as it is shown: how it is used. */
export interface DeviceCues {
  /** Tells whether the page is used by touch. */
  readonly isTouch: () => boolean;
  /** Tells whether the page is played with a gamepad. */
  readonly isPad: () => boolean;
}

/**
 * What a view with a button over play asks of the page as it is shown: how
 * the page is used, and whether the button is to be shown now.
 */
export interface ButtonCues extends DeviceCues {
  /** Tells whether the button is to be shown now. */
  readonly isOffered: () => boolean;
}

/**
 * A view over play whose hints tell of the device played with, as its
 * {@link DeviceCues} tell.
 */
export interface DeviceHintView {
  /**
   * Shows the view as it is now, its hints telling of the device played
   * with and whether the page is shown on a touch device.
   */
  readonly render: () => void;
}

/**
 * A button on the screen over play, shown only while it is offered, as its
 * {@link ButtonCues} tell.
 */
export interface OnScreenButton {
  /**
   * Shows the button as it is now, and shows or hides it as it is offered
   * now.
   */
  readonly renderButton: () => void;
}

/** A sheet of the page shown over the game, and the surrounding veil. */
export interface Modal {
  /** The veil over the whole page but the panel. */
  readonly veil: HTMLDivElement;
  /** The sheet in the middle of the page. */
  readonly frame: HTMLDivElement;
  /**
   * Shows or hides the veil and the sheet.
   *
   * @param {boolean} isOpen - Whether they are shown.
   */
  readonly show: (isOpen: boolean) => void;
}

/**
 * Adds to a parent a veil and, after it, a sheet that is a modal dialog,
 * neither of which lets events of the pointer reach the game underneath.
 *
 * @param {HTMLElement} parent - What the veil and the sheet are added to.
 * @param {string} veilClass - The class of the veil.
 * @param {string} frameClass - The class of the sheet.
 * @param {'dialog' | 'alertdialog'} role - The role of the sheet.
 * @param {readonly string[]} [types] - The types of the events of the
 *   pointer kept from the game, if not the usual ones.
 * @returns {Modal} The veil and the sheet.
 */
export function createModal(
  parent: HTMLElement,
  veilClass: string,
  frameClass: string,
  role: 'dialog' | 'alertdialog',
  types?: readonly string[],
): Modal {
  const veil: HTMLDivElement = document.createElement('div');
  veil.className = veilClass;
  const frame: HTMLDivElement = document.createElement('div');
  frame.className = frameClass;
  frame.setAttribute('role', role);
  frame.setAttribute('aria-modal', 'true');
  for (const element of [veil, frame]) {
    keepPointerFromGame(element, types);
  }
  parent.append(veil, frame);
  const show = (isOpen: boolean): void => {
    veil.hidden = !isOpen;
    frame.hidden = !isOpen;
  };
  return { veil, frame, show };
}

/**
 * Lays a sheet of parchment that is already on the page on a layer of its
 * own over the whole page.  The layer casts the shadow of the sheet and
 * draws its outline along its torn edge, and lets events of the pointer
 * through around the sheet.  Its edge is torn anew each time it opens.
 *
 * @param {HTMLElement} sheet - The sheet.
 * @param {readonly Corner[]} keptCorners - The corners of the sheet that
 *   hold a button, left whole.
 */
export function layParchment(
  sheet: HTMLElement,
  keptCorners: readonly Corner[] = [],
): void {
  const layer: HTMLDivElement = createElement('div', 'parchment-layer');
  sheet.replaceWith(layer);
  layer.append(sheet);
  tearOnOpening(sheet, keptCorners);
}

/**
 * Lays a framed panel that is already on the page on a layer of its own
 * over the whole page, which draws the outline of the panel and casts its
 * shadow, both along its cut corners, and which lets events of the pointer
 * through around the panel.
 *
 * @param {HTMLElement} panel - The panel.
 */
export function layPanel(panel: HTMLElement): void {
  const layer: HTMLDivElement = createElement('div', 'panel-layer');
  panel.replaceWith(layer);
  layer.append(panel);
}

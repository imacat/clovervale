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
 * @module client/overlays/touch-view The touch controls as the page shows them
 *   on a touch device: the stick at the bottom left, the action button at the
 *   bottom right, and the fingers on the scene.
 */

import type {
  StickPlace,
  StickPush,
  TouchControls,
} from '../input/touch-controls.ts';
import type { Translator } from '../words/translator.ts';
import { drawHand } from './icons.ts';

/** The touch controls as the page shows them. */
export interface TouchView {
  /**
   * Shows the controls as they are now: hidden while they are held, and
   * the knob of the stick where it is pushed.
   */
  readonly render: () => void;
}

/**
 * Creates the touch controls of the page: a stick at the bottom left, its
 * knob following the finger within its base, and a large round action
 * button at the bottom right with an open hand on it, shown only while the
 * page is used by touch, and hidden while they are held.  A finger on the
 * stick walks the player, one on the scene turns the view and two there
 * zoom, as {@link TouchControls} tells; a finger on the scene is kept from
 * the mouse controls of the camera.  The action button is carried out as
 * it is pressed.  Turning the device around lets go of every finger.  No
 * long press on the controls opens a menu.
 *
 * @param {HTMLElement} parent - What the controls are added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {TouchControls} controls - The fingers.
 * @param {() => void} pressAction - Called when the action button is
 *   pressed.
 * @returns {TouchView} The controls as shown.
 */
export function createTouchView(
  parent: HTMLElement,
  translator: Translator,
  controls: TouchControls,
  pressAction: () => void,
): TouchView {
  const root: HTMLDivElement = document.createElement('div');
  root.className = 'touch-controls';
  const stick: HTMLDivElement = document.createElement('div');
  stick.className = 'touch-stick';
  stick.setAttribute('role', 'img');
  const knob: HTMLDivElement = document.createElement('div');
  knob.className = 'touch-knob';
  stick.append(knob);
  const action: HTMLDivElement = document.createElement('div');
  action.className = 'touch-action';
  action.setAttribute('role', 'button');
  action.append(drawHand());
  root.append(stick, action);
  parent.append(root);
  root.addEventListener('contextmenu', (event: Event) => {
    event.preventDefault();
  });

  stick.addEventListener('pointerdown', (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const box: DOMRect = stick.getBoundingClientRect();
    const place: StickPlace = {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      radius: box.width / 2,
    };
    if (
      controls.pressStick(event.pointerId, event.clientX, event.clientY, place)
    ) {
      render();
    }
  });
  action.addEventListener('pointerdown', (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (controls.isPaused) {
      return;
    }
    action.classList.add('is-pressed');
    pressAction();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    action.addEventListener(type, () => {
      action.classList.remove('is-pressed');
    });
  }

  // The window hears every press first, which keeps a finger on the scene
  // from the mouse controls of the camera.
  window.addEventListener(
    'pointerdown',
    (event: PointerEvent) => {
      if (
        event.pointerType !== 'touch' ||
        !(event.target instanceof HTMLCanvasElement)
      ) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      controls.pressView(event.pointerId, event.clientX, event.clientY);
    },
    { capture: true },
  );
  window.addEventListener('pointermove', (event: PointerEvent) => {
    controls.movePointer(event.pointerId, event.clientX, event.clientY);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (event: Event) => {
      if (event instanceof PointerEvent) {
        controls.releasePointer(event.pointerId);
      }
    });
  }
  window
    .matchMedia('(orientation: portrait)')
    .addEventListener('change', () => {
      controls.releaseAll();
      action.classList.remove('is-pressed');
    });

  let shownPush = '';
  let shownHeld: boolean | null = null;
  const render = (): void => {
    const isHeld: boolean = controls.isPaused;
    if (isHeld !== shownHeld) {
      shownHeld = isHeld;
      root.classList.toggle('is-held', isHeld);
    }
    const push: StickPush = controls.stickPush;
    const transform = `translate(${String(push.x * 100)}%, ${String(
      push.y * 100,
    )}%)`;
    if (transform !== shownPush) {
      shownPush = transform;
      // The knob is as wide as the radius of the base, so that a full push
      // moves it by its own width.
      knob.style.transform = transform;
      stick.classList.toggle('is-pushed', push.x !== 0 || push.y !== 0);
    }
  };
  const relabel = (): void => {
    const actionLabel: string = translator.translate('touch.action');
    action.title = actionLabel;
    action.setAttribute('aria-label', actionLabel);
    stick.setAttribute('aria-label', translator.translate('touch.stick'));
  };
  relabel();
  translator.addListener(relabel);
  render();
  return { render };
}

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
 * @module client/radar/radar-button The button that shows and hides the
 *   radar, between the icon of the bag and the button of the journal.
 */

import { drawMap } from '../overlays/icons.ts';
import { createClickable } from '../overlays/view-elements.ts';
import type {
  ButtonCues,
  DeviceHintView,
  OnScreenButton,
} from '../overlays/view-elements.ts';
import type { Translator } from '../words/translator.ts';

/** The button of the radar as the page shows it. */
export interface RadarButton extends DeviceHintView, OnScreenButton {
  /**
   * Shows the button as it is now: its label, for the device played with,
   * whether it is pressed, as the radar is shown, and whether it is shown,
   * as it is offered.
   */
  readonly render: () => void;
  /**
   * Shows whether the button is pressed, as the radar is shown, and
   * whether it is shown, as it is offered now.
   */
  readonly renderButton: () => void;
}

/** What the button of the radar asks of the page. */
export interface RadarButtonActions {
  /** Called when the button is clicked. */
  readonly click: () => void;
  /**
   * Tells whether the radar is shown.
   *
   * @returns {boolean} Whether it is.
   */
  readonly isOpen: () => boolean;
}

/**
 * Creates the button of the radar: a folded map, between the icon of the
 * bag and the button of the journal, with the key that shows and hides the
 * radar, M, on it, or Back while the gamepad is played with, and neither
 * on a touch device.  It is pressed while the radar is shown, and shown
 * only while it is offered.  No click on it reaches the game underneath.
 * Its label is worded again in each language the page comes to speak.
 *
 * @param {HTMLElement} parent - What the button is added to.
 * @param {Translator} translator - The translator of the text of the page.
 * @param {RadarButtonActions} actions - What the button asks of the page.
 * @param {ButtonCues} cues - Tell whether the page is used by touch and
 *   whether it is played with a gamepad, so that its label tells of the
 *   button of the gamepad rather than the key, unless the page is used by
 *   touch, and whether the button is to be shown now.
 * @returns {RadarButton} The button as shown.
 */
export function createRadarButton(
  parent: HTMLElement,
  translator: Translator,
  actions: RadarButtonActions,
  cues: ButtonCues,
): RadarButton {
  const { isTouch, isPad, isOffered }: ButtonCues = cues;
  const button: HTMLDivElement = createClickable(
    'radar-button',
    actions.click,
  );
  const key: HTMLSpanElement = document.createElement('span');
  key.className = 'radar-key';
  key.textContent = 'M';
  // Back on the gamepad, drawn as on the help sheet, shown in place of the
  // key while the gamepad is played with.
  const padKey: HTMLElement = document.createElement('kbd');
  padKey.className = 'help-pad-start radar-pad-key';
  padKey.textContent = 'BACK';
  button.append(drawMap(), key, padKey);
  parent.append(button);

  const renderButton = (): void => {
    const isHidden = !isOffered();
    if (button.hidden !== isHidden) {
      button.hidden = isHidden;
    }
    const isPressed = String(actions.isOpen());
    if (button.getAttribute('aria-pressed') !== isPressed) {
      button.setAttribute('aria-pressed', isPressed);
    }
  };
  const relabel = (): void => {
    const label: string = translator.translate(
      !isTouch() && isPad() ? 'radar.padIcon' : 'radar.icon',
    );
    button.title = label;
    button.setAttribute('aria-label', label);
  };
  // Whether the button is offered is asked only from the first frame on,
  // once everything it is offered by is on the page.
  relabel();
  translator.addListener(relabel);
  return {
    render: (): void => {
      renderButton();
      relabel();
    },
    renderButton,
  };
}

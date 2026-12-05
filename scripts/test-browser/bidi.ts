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
 * @module scripts/test-browser/bidi Drives headless Chromium, through
 *   Playwright, with the WebDriver BiDi commands the checks send.
 */

import { setTimeout as sleep } from 'node:timers/promises';

import { chromium } from 'playwright';
import type {
  Browser,
  BrowserContext,
  CDPSession,
  ConsoleMessage,
  Page,
  PageScreenshotOptions,
} from 'playwright';

import { PAGE_LANGUAGE } from './constants.ts';
import { cleanups } from './processes.ts';

/** The size of the view of a page, unless a check sets another. */
const VIEW_SIZE = { width: 800, height: 600 } as const;

/** How long the browser may take to answer a command, in milliseconds. */
const COMMAND_TIMEOUT = 15_000;

/** How often a pointer that moves over a while moves on, in milliseconds. */
const MOVE_INTERVAL = 16;

/** How many more times a capture that fails is tried. */
const CAPTURE_RETRIES = 20;

/** How long to wait before a capture that failed is tried again, in ms. */
const CAPTURE_RETRY_DELAY = 250;

/** The keys of Playwright for the key values WebDriver gives special keys. */
const SPECIAL_KEYS: Readonly<Record<string, string>> = {
  '\uE007': 'Enter',
  '\uE00C': 'Escape',
  '\uE012': 'ArrowLeft',
  '\uE013': 'ArrowUp',
  '\uE014': 'ArrowRight',
  '\uE015': 'ArrowDown',
  ' ': 'Space',
};

/** The names of the software renderers Chromium falls back to. */
const SOFTWARE_RENDERER_PATTERN = /SwiftShader|llvmpipe|softpipe|lavapipe/i;

/** Reads the name of the WebGL renderer of a page, or `null` if none. */
const RENDERER_EXPRESSION = `(() => {
  const gl = document.createElement('canvas').getContext('webgl');
  if (gl === null) {
    return null;
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(
    gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
  );
})()`;

/** The mouse buttons, by their WebDriver numbers. */
const MOUSE_BUTTONS = ['left', 'middle', 'right'] as const;

/** A point in the view of a page, in CSS pixels. */
interface Point {
  /** The distance from the left edge. */
  x: number;
  /** The distance from the top edge. */
  y: number;
}

/** A finger on a page. */
interface Finger extends Point {
  /** The identifier of its touch point. */
  readonly id: number;
  /** Whether it is touching the page. */
  isDown: boolean;
}

/** A page of the browser, with the input the session keeps for it. */
interface OpenPage {
  /** The page. */
  readonly page: Page;
  /** The DevTools session with the page. */
  readonly cdp: CDPSession;
  /** The device pixel ratio set for the page. */
  pixelRatio: number;
  /** The keys held down, as Playwright names them. */
  readonly keys: Set<string>;
  /** Where the mouse is. */
  readonly mouse: Point;
  /** The fingers, by the identifiers of their input sources. */
  readonly fingers: Map<string, Finger>;
}

/** An action of an input source, as WebDriver BiDi describes it. */
interface InputAction {
  /** The kind of action, such as `keyDown`, `pointerMove` or `scroll`. */
  readonly type: string;
  /** The key value of a key action. */
  readonly value?: string;
  /** The WebDriver number of the button of a pointer action. */
  readonly button?: number;
  /** Where across the view a pointer moves to or a wheel scrolls. */
  readonly x?: number;
  /** Where down the view a pointer moves to or a wheel scrolls. */
  readonly y?: number;
  /** How far a wheel scrolls across. */
  readonly deltaX?: number;
  /** How far a wheel scrolls down. */
  readonly deltaY?: number;
  /** How long the action takes, in milliseconds. */
  readonly duration?: number;
}

/** An input source, as WebDriver BiDi describes it. */
interface InputSource {
  /** The kind of source: `key`, `pointer`, `wheel` or `none`. */
  readonly type: string;
  /** The identifier of the source. */
  readonly id: string;
  /** The parameters of a pointer source. */
  readonly parameters?: { readonly pointerType?: string };
  /** The actions of the source, one for each tick. */
  readonly actions: readonly InputAction[];
}

/** A pointer moving in a tick of actions. */
interface PointerMove {
  /** The input source of the pointer. */
  readonly source: InputSource;
  /** Where the pointer moves from. */
  readonly from: Point;
  /** Where the pointer moves to. */
  readonly to: Point;
  /** How long the move takes, in milliseconds. */
  readonly duration: number;
}

/** The parameters of a command on a page. */
interface ContextParams {
  /** The browsing context of the page. */
  readonly context: string;
}

/** The parameters of `browsingContext.navigate`. */
interface NavigateParams extends ContextParams {
  /** The URL to load. */
  readonly url: string;
}

/** The parameters of `browsingContext.captureScreenshot`. */
interface CaptureParams extends ContextParams {
  /** The box to capture, the whole view if left out. */
  readonly clip?: Readonly<Point & { width: number; height: number }>;
}

/** The parameters of `browsingContext.setViewport`. */
interface ViewportParams extends ContextParams {
  /** The size of the view, or `null` to set it back. */
  readonly viewport: Readonly<{ width: number; height: number }> | null;
  /** The device pixel ratio, or `null` to set it back. */
  readonly devicePixelRatio?: number | null;
}

/** The parameters of `script.evaluate`. */
interface EvaluateParams {
  /** The expression to evaluate. */
  readonly expression: string;
  /** The page to evaluate it in. */
  readonly target: ContextParams;
}

/** The parameters of `input.performActions`. */
interface ActionsParams extends ContextParams {
  /** The input sources and their actions. */
  readonly actions: readonly InputSource[];
}

/**
 * Tells whether an input source is a finger.
 *
 * @param {InputSource} source - The input source.
 * @returns {boolean} Whether it is a touch pointer.
 */
function isTouch(source: InputSource): boolean {
  return (
    source.type === 'pointer' && source.parameters?.pointerType === 'touch'
  );
}

/**
 * Names a key value of WebDriver as Playwright names its key.
 *
 * @param {string | undefined} value - The key value.
 * @returns {string} The name of the key.
 */
function nameKey(value: string | undefined): string {
  return SPECIAL_KEYS[value ?? ''] ?? value ?? '';
}

/**
 * Makes sure a browser draws WebGL on the GPU, not on a software renderer.
 *
 * @param {BrowserContext} context - A browser context of the browser.
 * @returns {Promise<void>} A promise settled once the renderer is known to
 *   be on the GPU.
 * @throws {Error} If the browser has no WebGL, or draws it on a software
 *   renderer.
 */
async function requireGpu(context: BrowserContext): Promise<void> {
  const page: Page = await context.newPage();
  const renderer: string | null = await page.evaluate<string | null>(
    RENDERER_EXPRESSION,
  );
  await page.close();
  if (renderer === null) {
    throw new Error(
      'The browser check needs a GPU, but the browser has no WebGL.',
    );
  }
  if (SOFTWARE_RENDERER_PATTERN.test(renderer)) {
    throw new Error(
      'The browser check needs a GPU, but the browser draws on the ' +
        `software renderer "${renderer}".`,
    );
  }
}

/**
 * A session with headless Chromium that takes the WebDriver BiDi commands
 * the checks send.
 */
export class BidiSession {
  /** The errors the page has logged to its console. */
  readonly pageErrors: string[] = [];
  readonly #context: BrowserContext;
  readonly #pages = new Map<string, OpenPage>();
  #lastId = 0;

  /**
   * Wraps a browser context the pages are opened in.
   *
   * @param {BrowserContext} context - The browser context.
   */
  private constructor(context: BrowserContext) {
    this.#context = context;
  }

  /**
   * Starts headless Chromium on the GPU, silenced, so that the music of the
   * page is not heard, to be closed on cleanup.
   *
   * @returns {Promise<BidiSession>} The session, with no page open.
   * @throws {Error} If the browser draws WebGL on a software renderer, or
   *   has no WebGL, for want of a GPU.
   */
  static async launch(): Promise<BidiSession> {
    const browser: Browser = await chromium.launch({
      headless: true,
      args: ['--use-angle=gl-egl', '--mute-audio'],
    });
    cleanups.push(() => browser.close());
    // The pages speak English, whatever language the system has.
    const context: BrowserContext = await browser.newContext({
      viewport: VIEW_SIZE,
      locale: PAGE_LANGUAGE,
    });
    // The pages see no gamepad of the machine, so that a real one cannot
    // disturb the checks; the gamepad check puts in a fake one of its own.
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [],
      });
      const stopReal = (event: Event): void => {
        if (event.isTrusted) {
          event.stopImmediatePropagation();
        }
      };
      window.addEventListener('gamepadconnected', stopReal, true);
      window.addEventListener('gamepaddisconnected', stopReal, true);
    });
    await requireGpu(context);
    return new BidiSession(context);
  }

  /**
   * Sends a command to the browser.
   *
   * @param {string} method - The name of the command.
   * @param {object} params - The parameters of the command.
   * @returns {Promise<unknown>} The result of the command.
   * @throws {Error} If the command is unknown, or the browser fails it or
   *   does not answer it in time.
   */
  async send(method: string, params: object): Promise<unknown> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`The browser did not answer ${method} in time.`));
      }, COMMAND_TIMEOUT);
    });
    try {
      return await Promise.race([this.#run(method, params), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Runs a command in the browser.
   *
   * @param {string} method - The name of the command.
   * @param {object} params - The parameters of the command.
   * @returns {Promise<unknown>} The result of the command.
   * @throws {Error} If the command is unknown, or the browser fails it.
   */
  async #run(method: string, params: object): Promise<unknown> {
    switch (method) {
      case 'browsingContext.create':
        return { context: await this.#openPage() };
      case 'browsingContext.close':
        await this.#closePage(params as ContextParams);
        return {};
      case 'browsingContext.navigate': {
        const { context, url } = params as NavigateParams;
        await this.#findPage(context).page.goto(url, { waitUntil: 'load' });
        return {};
      }
      case 'browsingContext.reload': {
        const { context } = params as ContextParams;
        await this.#findPage(context).page.reload({ waitUntil: 'load' });
        return {};
      }
      case 'browsingContext.captureScreenshot':
        return { data: await this.#capture(params as CaptureParams) };
      case 'browsingContext.setViewport':
        await this.#setViewport(params as ViewportParams);
        return {};
      case 'script.evaluate':
        return this.#evaluate(params as EvaluateParams);
      case 'input.performActions':
        await this.#performActions(params as ActionsParams);
        return {};
      case 'input.releaseActions':
        await this.#releaseActions(params as ContextParams);
        return {};
      default:
        throw new Error(`The browser check does not know ${method}.`);
    }
  }

  /**
   * Opens a page, whose console errors go to the page errors.
   *
   * @returns {Promise<string>} The browsing context of the page.
   */
  async #openPage(): Promise<string> {
    const page: Page = await this.#context.newPage();
    page.on('console', (message: ConsoleMessage) => {
      if (message.type() === 'error') {
        this.pageErrors.push(message.text());
      }
    });
    page.on('pageerror', (error: Error) => {
      this.pageErrors.push(error.message);
    });
    const context = `page${String(++this.#lastId)}`;
    this.#pages.set(context, {
      page,
      cdp: await this.#context.newCDPSession(page),
      pixelRatio: 1,
      keys: new Set(),
      mouse: { x: 0, y: 0 },
      fingers: new Map(),
    });
    return context;
  }

  /**
   * Closes a page.
   *
   * @param {ContextParams} params - The parameters of the command.
   * @returns {Promise<void>} A promise settled once the page is closed.
   */
  async #closePage(params: ContextParams): Promise<void> {
    await this.#findPage(params.context).page.close();
    this.#pages.delete(params.context);
  }

  /**
   * Finds an open page.
   *
   * @param {string} context - The browsing context of the page.
   * @returns {OpenPage} The page.
   * @throws {Error} If no such page is open.
   */
  #findPage(context: string): OpenPage {
    const open: OpenPage | undefined = this.#pages.get(context);
    if (open === undefined) {
      throw new Error(`The browser has no page ${context}.`);
    }
    return open;
  }

  /**
   * Captures what a page draws now.
   *
   * @param {CaptureParams} params - The parameters of the command.
   * @returns {Promise<string>} The PNG image, encoded in base64.
   * @throws {Error} If the capture fails every time it is tried.
   */
  async #capture(params: CaptureParams): Promise<string> {
    const { page } = this.#findPage(params.context);
    const { clip } = params;
    const options: PageScreenshotOptions =
      clip === undefined
        ? {}
        : {
            clip: {
              x: clip.x,
              y: clip.y,
              width: clip.width,
              height: clip.height,
            },
          };
    // Chromium now and then fails a capture, which is tried again.
    for (let retried = 0; ; retried++) {
      try {
        const png: Buffer = await page.screenshot(options);
        return png.toString('base64');
      } catch (error: unknown) {
        if (retried >= CAPTURE_RETRIES) {
          throw error;
        }
        await sleep(CAPTURE_RETRY_DELAY);
      }
    }
  }

  /**
   * Sets the size of the view and the device pixel ratio of a page, or sets
   * them back.
   *
   * @param {ViewportParams} params - The parameters of the command.
   * @returns {Promise<void>} A promise settled once the page has them.
   */
  async #setViewport(params: ViewportParams): Promise<void> {
    const open: OpenPage = this.#findPage(params.context);
    if (params.viewport === null) {
      open.pixelRatio = 1;
      await open.cdp.send('Emulation.clearDeviceMetricsOverride');
      // Setting the ratio back sets the size of the view back too.
      await open.page.setViewportSize(VIEW_SIZE);
      return;
    }
    open.pixelRatio = params.devicePixelRatio ?? 1;
    await open.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: params.viewport.width,
      height: params.viewport.height,
      deviceScaleFactor: open.pixelRatio,
      mobile: false,
    });
  }

  /**
   * Evaluates an expression in a page, waiting for the promise it gives,
   * if any.
   *
   * @param {EvaluateParams} params - The parameters of the command.
   * @returns {Promise<object>} The value as a result of the command, or
   *   the exception it threw.
   */
  async #evaluate(params: EvaluateParams): Promise<object> {
    const { page } = this.#findPage(params.target.context);
    try {
      const value: unknown = await page.evaluate(params.expression);
      return { type: 'success', result: { value } };
    } catch (error: unknown) {
      const text: string =
        error instanceof Error ? error.message : String(error);
      return { type: 'exception', exceptionDetails: { text } };
    }
  }

  /**
   * Performs the actions of input sources on a page, tick by tick, each
   * tick taking as long as its longest action.
   *
   * @param {ActionsParams} params - The parameters of the command.
   * @returns {Promise<void>} A promise settled once the actions are done.
   */
  async #performActions(params: ActionsParams): Promise<void> {
    const open: OpenPage = this.#findPage(params.context);
    const ticks: number = Math.max(
      0,
      ...params.actions.map((source: InputSource) => source.actions.length),
    );
    for (let tick = 0; tick < ticks; tick++) {
      const moves: PointerMove[] = [];
      let duration = 0;
      for (const source of params.actions) {
        const action: InputAction | undefined = source.actions[tick];
        if (action === undefined) {
          continue;
        }
        duration = Math.max(duration, action.duration ?? 0);
        if (action.type === 'pointerMove') {
          moves.push(this.#planMove(open, source, action));
        } else {
          await this.#dispatch(open, source, action);
        }
      }
      if (moves.length > 0) {
        await this.#movePointers(open, moves, duration);
      } else if (duration > 0) {
        await sleep(duration);
      }
    }
  }

  /**
   * Plans the move of a pointer from where it is, or of a finger not seen
   * before from where it is to go.
   *
   * @param {OpenPage} open - The page.
   * @param {InputSource} source - The input source of the pointer.
   * @param {InputAction} action - The `pointerMove` action.
   * @returns {PointerMove} The move.
   */
  #planMove(
    open: OpenPage,
    source: InputSource,
    action: InputAction,
  ): PointerMove {
    const to: Point = { x: action.x ?? 0, y: action.y ?? 0 };
    const from: Point = isTouch(source)
      ? (open.fingers.get(source.id) ?? to)
      : open.mouse;
    return {
      source,
      from: { x: from.x, y: from.y },
      to,
      duration: action.duration ?? 0,
    };
  }

  /**
   * Finds a finger on a page, putting it there if it is new.
   *
   * @param {OpenPage} open - The page.
   * @param {string} id - The identifier of its input source.
   * @param {Point} at - Where a new finger is.
   * @returns {Finger} The finger.
   */
  #findFinger(open: OpenPage, id: string, at: Point): Finger {
    let finger: Finger | undefined = open.fingers.get(id);
    if (finger === undefined) {
      finger = { id: open.fingers.size, x: at.x, y: at.y, isDown: false };
      open.fingers.set(id, finger);
    }
    return finger;
  }

  /**
   * Moves pointers together, step by step over the duration of their tick.
   *
   * @param {OpenPage} open - The page.
   * @param {readonly PointerMove[]} moves - The moves.
   * @param {number} duration - How long the tick takes, in milliseconds.
   * @returns {Promise<void>} A promise settled once the moves are done.
   */
  async #movePointers(
    open: OpenPage,
    moves: readonly PointerMove[],
    duration: number,
  ): Promise<void> {
    const steps: number = Math.max(1, Math.ceil(duration / MOVE_INTERVAL));
    for (let step = 1; step <= steps; step++) {
      let isTouched = false;
      for (const move of moves) {
        const share: number =
          move.duration === 0
            ? 1
            : Math.min(1, (step * MOVE_INTERVAL) / move.duration);
        const at: Point = {
          x: move.from.x + (move.to.x - move.from.x) * share,
          y: move.from.y + (move.to.y - move.from.y) * share,
        };
        if (isTouch(move.source)) {
          const finger: Finger = this.#findFinger(open, move.source.id, at);
          finger.x = at.x;
          finger.y = at.y;
          isTouched ||= finger.isDown;
        } else {
          open.mouse.x = at.x;
          open.mouse.y = at.y;
          await open.page.mouse.move(at.x, at.y);
        }
      }
      if (isTouched) {
        await this.#touch(open, 'touchMove');
      }
      if (steps > 1) {
        await sleep(MOVE_INTERVAL);
      }
    }
  }

  /**
   * Dispatches an action that is not a move to a page.
   *
   * @param {OpenPage} open - The page.
   * @param {InputSource} source - The input source of the action.
   * @param {InputAction} action - The action.
   * @returns {Promise<void>} A promise settled once the page has it.
   */
  async #dispatch(
    open: OpenPage,
    source: InputSource,
    action: InputAction,
  ): Promise<void> {
    const button: (typeof MOUSE_BUTTONS)[number] =
      MOUSE_BUTTONS[action.button ?? 0] ?? 'left';
    switch (action.type) {
      case 'keyDown': {
        const key: string = nameKey(action.value);
        open.keys.add(key);
        await open.page.keyboard.down(key);
        break;
      }
      case 'keyUp': {
        const key: string = nameKey(action.value);
        open.keys.delete(key);
        await open.page.keyboard.up(key);
        break;
      }
      case 'pointerDown':
        if (isTouch(source)) {
          const origin: Point = { x: 0, y: 0 };
          this.#findFinger(open, source.id, origin).isDown = true;
          await this.#touch(open, 'touchStart');
        } else {
          await open.page.mouse.down({ button });
        }
        break;
      case 'pointerUp':
        if (isTouch(source)) {
          const origin: Point = { x: 0, y: 0 };
          this.#findFinger(open, source.id, origin).isDown = false;
          await this.#touch(open, 'touchEnd');
        } else {
          await open.page.mouse.up({ button });
        }
        break;
      case 'scroll':
        await this.#scroll(open, action);
        break;
      default:
        // A pause only takes its time.
        break;
    }
  }

  /**
   * Turns the mouse wheel over a point of a page.
   *
   * @param {OpenPage} open - The page.
   * @param {InputAction} action - The `scroll` action.
   * @returns {Promise<void>} A promise settled once the page has it.
   */
  async #scroll(open: OpenPage, action: InputAction): Promise<void> {
    open.mouse.x = action.x ?? 0;
    open.mouse.y = action.y ?? 0;
    await open.page.mouse.move(open.mouse.x, open.mouse.y);
    // Chromium divides the wheel deltas by the device pixel ratio set, so
    // they are multiplied by it for the page to get them as sent.
    await open.page.mouse.wheel(
      (action.deltaX ?? 0) * open.pixelRatio,
      (action.deltaY ?? 0) * open.pixelRatio,
    );
  }

  /**
   * Tells a page where the fingers that touch it are.
   *
   * @param {OpenPage} open - The page.
   * @param {'touchStart' | 'touchMove' | 'touchEnd'} type - What changed.
   * @returns {Promise<void>} A promise settled once the page has the event.
   */
  async #touch(
    open: OpenPage,
    type: 'touchStart' | 'touchMove' | 'touchEnd',
  ): Promise<void> {
    const touchPoints = [...open.fingers.values()]
      .filter((finger: Finger) => finger.isDown)
      .map(({ id, x, y }: Finger) => ({ id, x, y }));
    await open.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  }

  /**
   * Releases the keys held down and lifts the fingers on a page.
   *
   * @param {ContextParams} params - The parameters of the command.
   * @returns {Promise<void>} A promise settled once the page has it.
   */
  async #releaseActions(params: ContextParams): Promise<void> {
    const open: OpenPage = this.#findPage(params.context);
    for (const key of open.keys) {
      await open.page.keyboard.up(key);
    }
    open.keys.clear();
    const fingers: Finger[] = [...open.fingers.values()];
    if (fingers.some((finger: Finger) => finger.isDown)) {
      await open.cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    }
    open.fingers.clear();
  }
}

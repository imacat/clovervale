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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/27
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/netcode/resume-token The token the page has its player back
 *   with, as the server last welcomed it, kept for as long as its tab is open.
 */

import type { PageStorage } from '../page/page-storage.ts';

/** The key the token is kept under. */
const STORAGE_KEY = 'clovervale.resumeToken';

/** What starts the name of the lock a page holds its token by. */
const LOCK_PREFIX = 'clovervale.resume.';

/**
 * How long a page waits for the lock of the token it finds kept, in
 * milliseconds, for a page it was reloaded from to let go of it.
 */
export const LOCK_WAIT = 1000;

/**
 * Finds the locks the browser lets the page hold among its other pages.
 *
 * @returns {LockManager | null} The lock manager of the browser, or `null`
 *   if the browser does not let the page have it.
 */
export function findTabLocks(): LockManager | null {
  try {
    // The browser has no locks for a page that is not served securely.
    return 'locks' in navigator ? navigator.locks : null;
  } catch {
    return null;
  }
}

/**
 * The token the page has its player back with, kept in its tab, and held
 * by a lock among the pages of the browser for as long as the page lives,
 * so that a copy of the tab, which finds the same token kept, does not
 * take the player of the page it was copied from.
 *
 * A page that finds the lock of the token kept held by another page for
 * longer than it waits drops the token, and connects for a new player; a
 * page that gets the lock, as a reloaded page does once the page it was
 * reloaded from has let go of it, connects with the token.  Without locks,
 * or with locks that fail, a page always connects with the token kept.
 */
export class ResumeTokenKeeper {
  /** Where the token is kept, or `null` if nowhere. */
  readonly #storage: PageStorage | null;
  /** The locks among the pages of the browser, or `null` if none. */
  readonly #locks: LockManager | null;
  /** How long to wait for the lock of the token kept, in milliseconds. */
  readonly #wait: number;
  /** Whether the token kept is held by another page, and so dropped. */
  #isDropped = false;
  /** Lets go of the lock the page holds, if it holds one. */
  #release: (() => void) | null = null;

  /**
   * Starts with the token kept in a tab, before the page claims it.
   *
   * @param {PageStorage | null} storage - Where the token is kept, or
   *   `null` if nowhere.
   * @param {LockManager | null} locks - The locks among the pages of the
   *   browser, or `null` if there are none.
   * @param {number} [wait] - How long to wait for the lock of the token
   *   kept, in milliseconds, {@link LOCK_WAIT} by default.
   */
  constructor(
    storage: PageStorage | null,
    locks: LockManager | null,
    wait: number = LOCK_WAIT,
  ) {
    this.#storage = storage;
    this.#locks = locks;
    this.#wait = wait;
  }

  /**
   * Claims the token kept for the page, as it is loaded: the page holds its
   * lock from then on if it gets it, and drops the token if another page
   * holds it.
   *
   * @returns {Promise<void>} A promise settled once the page knows whether
   *   it connects with the token.
   */
  async start(): Promise<void> {
    const token: string | null = readResumeToken(this.#storage);
    if (token !== null) {
      this.#isDropped = !(await this.#hold(token, this.#wait));
    }
  }

  /**
   * Reads the token the page is to connect with.
   *
   * @returns {string | null} The token kept, or `null` if none is, or if
   *   it was dropped and no other has been saved since.
   */
  read(): string | null {
    return this.#isDropped ? null : readResumeToken(this.#storage);
  }

  /**
   * Keeps the token a server has welcomed the page with, in place of any
   * kept before, as {@link saveResumeToken} tells, and has the page hold
   * its lock in place of the one it held.
   *
   * @param {string} token - The token.
   */
  save(token: string): void {
    saveResumeToken(this.#storage, token);
    this.#isDropped = false;
    this.#release?.();
    this.#release = null;
    void this.#hold(token, null);
  }

  /**
   * Forgets the token kept, as the player of the page leaves the game for
   * good, and has the page let go of the lock it holds, so that the page,
   * reloaded too, connects for a new player.
   */
  forget(): void {
    forgetResumeToken(this.#storage);
    this.#release?.();
    this.#release = null;
  }

  /**
   * Has the page hold the lock of a token.
   *
   * @param {string} token - The token.
   * @param {number | null} wait - How long to wait for the lock, in
   *   milliseconds, or `null` for as long as it takes.
   * @returns {Promise<boolean>} Whether the page got the lock, or has no
   *   locks to hold; not if another page held it for longer than the wait.
   */
  #hold(token: string, wait: number | null): Promise<boolean> {
    const locks: LockManager | null = this.#locks;
    if (locks === null) {
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) => {
      const controller = new AbortController();
      let isTimedOut = false;
      let isGranted = false;
      const timer: ReturnType<typeof setTimeout> | null =
        wait === null
          ? null
          : setTimeout(() => {
              isTimedOut = true;
              controller.abort();
            }, wait);
      const stopTimer = (): void => {
        if (timer !== null) {
          clearTimeout(timer);
        }
      };
      try {
        locks
          .request(
            `${LOCK_PREFIX}${token}`,
            { signal: controller.signal },
            () =>
              new Promise<void>((release) => {
                isGranted = true;
                stopTimer();
                this.#release = release;
                resolve(true);
              }),
          )
          .catch(() => {
            stopTimer();
            if (!isGranted) {
              resolve(!isTimedOut);
            }
          });
      } catch {
        stopTimer();
        resolve(true);
      }
    });
  }
}

/**
 * Reads the token the page last saved.
 *
 * @param {PageStorage | null} storage - Where the token is kept, or `null`
 *   if nowhere.
 * @returns {string | null} The token, or `null` if none is kept, or the
 *   storage cannot be read.
 */
export function readResumeToken(storage: PageStorage | null): string | null {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/**
 * Keeps the token a server has welcomed the page with, in place of any the
 * page kept before.
 *
 * @param {PageStorage | null} storage - Where to keep it, or `null` if
 *   nowhere.
 * @param {string} token - The token.
 */
export function saveResumeToken(
  storage: PageStorage | null,
  token: string,
): void {
  try {
    storage?.setItem(STORAGE_KEY, token);
  } catch {
    // The page works the same, only without having its player back.
  }
}

/**
 * Forgets the token the page last saved, if any.
 *
 * @param {PageStorage | null} storage - Where it is kept, or `null` if
 *   nowhere.
 */
export function forgetResumeToken(storage: PageStorage | null): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // The token stays, and the server, which has let its player go, gives
    // the page a new player for it all the same.
  }
}

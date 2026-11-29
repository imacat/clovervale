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
 * @module client/tests/netcode/resume-token Tests for keeping the token the
 *   page has its player back with.
 */

import { describe, expect, it } from 'vitest';

import {
  ResumeTokenKeeper,
  forgetResumeToken,
  readResumeToken,
  saveResumeToken,
} from '../../src/netcode/resume-token.ts';
import type { PageStorage } from '../../src/page/page-storage.ts';

/** A token as the server makes one. */
const TOKEN = 'q2Xv-7fZ0_bN4kLm9PwR3sYt8uVc1dHe6gJiAoBnKxE';

/** Another token as the server makes one. */
const OTHER_TOKEN = 'r2Xv-7fZ0_bN4kLm9PwR3sYt8uVc1dHe6gJiAoBnKxE';

/** How long a keeper of the tests waits for a lock, in milliseconds. */
const WAIT = 30;

/** A storage that refuses every access, as a browser may. */
const REFUSING_STORAGE: PageStorage = {
  getItem: (): string | null => {
    throw new Error('The storage is not available.');
  },
  setItem: (): void => {
    throw new Error('The storage is not available.');
  },
  removeItem: (): void => {
    throw new Error('The storage is not available.');
  },
};

/**
 * Makes a storage that keeps its items in memory.
 *
 * @param {string} [token] - The token kept in it at first, if any.
 * @returns {PageStorage} The storage.
 */
function createStorage(token?: string): PageStorage {
  const items = new Map<string, string>();
  if (token !== undefined) {
    saveResumeToken(
      {
        getItem: (): string | null => null,
        setItem: (key: string, value: string): void => {
          items.set(key, value);
        },
        removeItem: (): void => undefined,
      },
      token,
    );
  }
  return {
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      items.set(key, value);
    },
    removeItem: (key: string): void => {
      items.delete(key);
    },
  };
}

/** A waiter for a lock that is held. */
interface Waiter {
  /** Grants it the lock. */
  readonly grant: () => void;
}

/**
 * Lock managers that share their locks, as the pages of one browser do,
 * each lock held by one at a time, and given to those that wait in turn.
 */
class SharedLocks {
  /** The names of the locks held. */
  readonly held = new Set<string>();
  /** Those waiting for each lock, in order. */
  readonly #waiters = new Map<string, Waiter[]>();

  /**
   * Makes a lock manager of a page, which holds its locks among these.
   *
   * @returns {LockManager} The lock manager.
   */
  createManager(): LockManager {
    const request = (
      name: string,
      options: LockOptions,
      callback: LockGrantedCallback<Promise<void>>,
    ): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        const grant = (): void => {
          this.held.add(name);
          void callback({ name, mode: 'exclusive' }).then(() => {
            this.#release(name);
            resolve();
          });
        };
        if (!this.held.has(name)) {
          grant();
          return;
        }
        const waiter: Waiter = { grant };
        const waiters: Waiter[] = this.#waiters.get(name) ?? [];
        waiters.push(waiter);
        this.#waiters.set(name, waiters);
        options.signal?.addEventListener('abort', () => {
          const left: Waiter[] = (this.#waiters.get(name) ?? []).filter(
            (other: Waiter) => other !== waiter,
          );
          this.#waiters.set(name, left);
          reject(new DOMException('Aborted.', 'AbortError'));
        });
      });
    return { request } as unknown as LockManager;
  }

  /**
   * Lets go of a lock, which the next waiter for it gets.
   *
   * @param {string} name - The name of the lock.
   */
  #release(name: string): void {
    this.held.delete(name);
    this.#waiters.get(name)?.shift()?.grant();
  }
}

/** A lock manager whose every request throws, as a browser's may. */
const THROWING_LOCKS = {
  request: (): Promise<void> => {
    throw new Error('Locks are not available.');
  },
} as unknown as LockManager;

/**
 * Waits for a while.
 *
 * @param {number} milliseconds - How long.
 * @returns {Promise<void>} A promise settled once it has passed.
 */
function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('the token the page has its player back with', () => {
  it('is there once saved, the latest one', () => {
    const storage: PageStorage = createStorage();
    expect(readResumeToken(storage)).toBeNull();
    saveResumeToken(storage, TOKEN);
    expect(readResumeToken(storage)).toBe(TOKEN);
    saveResumeToken(storage, OTHER_TOKEN);
    expect(readResumeToken(storage)).toBe(OTHER_TOKEN);
  });

  it('is not there without a storage, or with one that refuses', () => {
    saveResumeToken(null, TOKEN);
    expect(readResumeToken(null)).toBeNull();
    expect(() => {
      saveResumeToken(REFUSING_STORAGE, TOKEN);
    }).not.toThrow();
    expect(readResumeToken(REFUSING_STORAGE)).toBeNull();
  });

  it('is not there once forgotten, which a refusing storage bears', () => {
    const storage: PageStorage = createStorage(TOKEN);
    forgetResumeToken(storage);
    expect(readResumeToken(storage)).toBeNull();
    expect(() => {
      forgetResumeToken(REFUSING_STORAGE);
      forgetResumeToken(null);
    }).not.toThrow();
  });
});

describe('a keeper of the token of a page', () => {
  it('connects with the token kept when no other page holds it', async () => {
    const locks = new SharedLocks();
    const keeper = new ResumeTokenKeeper(
      createStorage(TOKEN),
      locks.createManager(),
      WAIT,
    );
    await keeper.start();
    expect(keeper.read()).toBe(TOKEN);
  });

  it('drops a token another page holds, as a copied tab does', async () => {
    const locks = new SharedLocks();
    const first = new ResumeTokenKeeper(
      createStorage(TOKEN),
      locks.createManager(),
      WAIT,
    );
    await first.start();
    const copy = new ResumeTokenKeeper(
      createStorage(TOKEN),
      locks.createManager(),
      WAIT,
    );
    await copy.start();
    expect(first.read()).toBe(TOKEN);
    expect(copy.read()).toBeNull();
    copy.save(OTHER_TOKEN);
    expect(copy.read()).toBe(OTHER_TOKEN);
  });

  it('takes a token another page lets go of soon, as on reload', async () => {
    const locks = new SharedLocks();
    const manager: LockManager = locks.createManager();
    let release: () => void = () => undefined;
    void manager.request(
      'clovervale.resume.' + TOKEN,
      {},
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const reloaded = new ResumeTokenKeeper(
      createStorage(TOKEN),
      locks.createManager(),
      WAIT * 10,
    );
    const started: Promise<void> = reloaded.start();
    await sleep(WAIT);
    release();
    await started;
    expect(reloaded.read()).toBe(TOKEN);
  });

  it('holds each new token in place of the one before', async () => {
    const locks = new SharedLocks();
    const keeper = new ResumeTokenKeeper(
      createStorage(TOKEN),
      locks.createManager(),
      WAIT,
    );
    await keeper.start();
    keeper.save(OTHER_TOKEN);
    await sleep(0);
    expect([...locks.held].sort()).toEqual([
      'clovervale.resume.' + OTHER_TOKEN,
    ]);
  });

  it('keeps the token as it is without locks to hold', async () => {
    for (const manager of [null, THROWING_LOCKS]) {
      const keeper = new ResumeTokenKeeper(
        createStorage(TOKEN),
        manager,
        WAIT,
      );
      await keeper.start();
      expect(keeper.read()).toBe(TOKEN);
      keeper.save(OTHER_TOKEN);
      expect(keeper.read()).toBe(OTHER_TOKEN);
    }
  });

  it('forgets its token and lets go of its lock', async () => {
    const locks = new SharedLocks();
    const storage: PageStorage = createStorage(TOKEN);
    const keeper = new ResumeTokenKeeper(
      storage,
      locks.createManager(),
      WAIT,
    );
    await keeper.start();
    keeper.forget();
    await sleep(0);
    expect(keeper.read()).toBeNull();
    expect(readResumeToken(storage)).toBeNull();
    expect([...locks.held]).toEqual([]);
  });

  it('connects with no token when none is kept', async () => {
    const keeper = new ResumeTokenKeeper(
      createStorage(),
      new SharedLocks().createManager(),
      WAIT,
    );
    await keeper.start();
    expect(keeper.read()).toBeNull();
  });
});

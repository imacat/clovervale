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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/1
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/tests/helpers/page-storage Fake storages of the page for
 *   the tests.
 */

import type { PageStorage } from '../../src/page/page-storage.ts';

/** A storage that refuses every access, as a browser may. */
export const REFUSING_STORAGE: PageStorage = {
  /**
   * Refuses to read an item.
   *
   * @throws {Error} Always.
   */
  getItem: (): string | null => {
    throw new Error('The storage is not available.');
  },
  /**
   * Refuses to keep an item.
   *
   * @throws {Error} Always.
   */
  setItem: (): void => {
    throw new Error('The storage is not available.');
  },
  /**
   * Refuses to remove an item.
   *
   * @throws {Error} Always.
   */
  removeItem: (): void => {
    throw new Error('The storage is not available.');
  },
};

/**
 * Makes a storage that keeps its items in memory, as the local storage of
 * a browser does.
 *
 * @returns {PageStorage & { items: Map<string, string> }} The storage, with
 *   its items.
 */
export function createStorage(): PageStorage & {
  items: Map<string, string>;
} {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      items.set(key, value);
    },
    removeItem: (key: string): void => {
      items.delete(key);
    },
  };
}

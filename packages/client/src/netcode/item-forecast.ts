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
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/2
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/netcode/item-forecast How the page foresees the villagers
 *   change what there is to pick in the world over time, at the step it
 *   shows, which may be ahead of the latest snapshot or behind it.
 */

import type { WorldItems } from '@clovervale/shared';

/** What the page last heard of the world from the server. */
export interface WorldNews {
  /** The step of the snapshot that told it. */
  readonly step: number;
  /** What there was to pick in the world then. */
  readonly items: WorldItems;
}

/**
 * How a villager changes what there is to pick in the world over time, as
 * the page foresees it.
 */
export interface ItemForecast {
  /**
   * Finds what there is to pick in the world at a step, as far as the
   * villager changes it, from what the page last heard.
   *
   * @param {WorldNews} news - What the page last heard.
   * @param {number} step - The step, which may fall between two steps,
   *   ahead of the snapshot or behind it.
   * @returns {WorldItems} What there is to pick at the step.
   */
  findItems(news: WorldNews, step: number): WorldItems;
}

/**
 * Finds what there is to pick in the world at a step, as every villager
 * changes it, from what the page last heard.
 *
 * @param {readonly ItemForecast[]} forecasts - How each villager changes
 *   what there is to pick, in the order they are applied.
 * @param {WorldNews} news - What the page last heard.
 * @param {number} step - The step, which may fall between two steps,
 *   ahead of the snapshot or behind it.
 * @returns {WorldItems} What there is to pick at the step.
 */
export function forecastItems(
  forecasts: readonly ItemForecast[],
  news: WorldNews,
  step: number,
): WorldItems {
  return forecasts.reduce(
    (items: WorldItems, forecast: ItemForecast): WorldItems =>
      forecast.findItems({ step: news.step, items }, step),
    news.items,
  );
}

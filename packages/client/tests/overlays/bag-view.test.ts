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
 * @module client/tests/overlays/bag-view Tests for showing the bag of the
 *   player of the page.
 */

import { describe, expect, it } from 'vitest';

import { INVENTORY_SIZE } from '@clovervale/shared';

import { describeSlots } from '../../src/overlays/bag-view.ts';
import type { SlotView } from '../../src/overlays/bag-view.ts';
import { Translator } from '../../src/words/translator.ts';

/** A translator of the text into English. */
const EN = new Translator();

describe('describeSlots', () => {
  it('shows every slot, the filled ones first, by the names of the items', () => {
    const slots: SlotView[] = describeSlots(EN, ['clover', 'clover']);
    expect(slots).toHaveLength(INVENTORY_SIZE);
    expect(slots.slice(0, 2)).toEqual([
      { kind: 'clover', name: 'four-leaf clover' },
      { kind: 'clover', name: 'four-leaf clover' },
    ]);
    expect(slots.slice(2).every((slot: SlotView) => slot.kind === null)).toBe(
      true,
    );
  });

  it('names the items in the language of the page', async () => {
    const names: (string | null)[] = [];
    for (const code of ['zh-TW', 'zh-CN', 'ja', 'es'] as const) {
      const translator = new Translator();
      await translator.choose(code);
      names.push(describeSlots(translator, ['clover'])[0]?.name ?? null);
    }
    expect(names).toEqual([
      '四葉幸運草',
      '四叶幸运草',
      '四つ葉のクローバー',
      'trébol de cuatro hojas',
    ]);
  });
});

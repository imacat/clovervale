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
 * @module client/tests/overlays/journal-view Tests for showing the journal
 *   of the quests of the player of the page.
 */

import { describe, expect, it } from 'vitest';

import type { JournalEntry } from '@clovervale/shared';

import { describeEntries } from '../../src/overlays/journal-view.ts';
import type { EntryView } from '../../src/overlays/journal-view.ts';
import { Translator } from '../../src/words/translator.ts';
import { createTranslator } from '../helpers/translator.ts';

/** A translator of the text into English. */
const EN = new Translator();

/** What was said in both quests, interleaved, in the order shown. */
const ENTRIES: readonly JournalEntry[] = [
  {
    type: 'line',
    quest: 'toby-hurt',
    villager: 'toby',
    line: 'dialogue.toby.hurt',
  },
  {
    type: 'line',
    quest: 'clovervale',
    villager: 'edwin',
    line: 'dialogue.edwin.plea',
  },
  {
    type: 'reply',
    quest: 'toby-hurt',
    villager: 'toby',
    reply: 'dialogue.toby.promise',
  },
  {
    type: 'line',
    quest: 'toby-hurt',
    villager: 'martha',
    line: 'dialogue.martha.welcome',
  },
];

describe('describeEntries', () => {
  it('shows what was said in a quest alone, in order, with who said it', () => {
    expect(describeEntries(EN, ENTRIES, 'toby-hurt', [])).toEqual([
      {
        speaker: 'Toby',
        text: EN.translate('dialogue.toby.hurt'),
        isReply: false,
      },
      {
        speaker: 'You',
        text: EN.translate('dialogue.toby.promise'),
        isReply: true,
      },
      {
        speaker: 'Chief Martha',
        text: EN.translate('dialogue.martha.welcome'),
        isReply: false,
      },
    ]);
  });

  it('calls a villager by the name it has told the player', () => {
    const named = (known: readonly ('edwin' | 'toby')[]): string[] =>
      describeEntries(EN, ENTRIES, 'clovervale', known).map(
        (view: EntryView) => view.speaker,
      );
    expect(named([])).toEqual(['Prisoner']);
    expect(named(['edwin'])).toEqual(['Envoy Edwin']);
  });

  it('words what was said in the language of the page', async () => {
    const translator: Translator = await createTranslator('zh-TW');
    expect(describeEntries(translator, ENTRIES, 'toby-hurt', [])).toEqual([
      {
        speaker: '托比',
        text: translator.translate('dialogue.toby.hurt'),
        isReply: false,
      },
      {
        speaker: '你',
        text: translator.translate('dialogue.toby.promise'),
        isReply: true,
      },
      {
        speaker: '村長瑪莎',
        text: translator.translate('dialogue.martha.welcome'),
        isReply: false,
      },
    ]);
  });
});

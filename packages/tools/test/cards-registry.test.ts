// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { buildNextUpCard } from '../src/cards/nextUp.ts';
import { scheduleText } from '../src/cards/schedule.ts';
import { CARD_LOCALES } from '../src/cards/contract.ts';
import {
  CARD_DEFINITIONS,
  cardHead,
  cardKey,
  cardLines,
  cardToKeep,
  findCardDefinition,
  readCardDoc,
  readFallbackText,
  resolveCard,
} from '../src/cards/registry.ts';

const schedule = {
  card: 'schedule',
  v: 1,
  view: 'day',
  from: '2026-03-02',
  to: '2026-03-03',
  today: '2026-03-02',
  items: [{ key: '2026-03-02T06:00', title: 'Rig electrician', place: 'onsite', start: '2026-03-02T06:00', end: '2026-03-02T18:00', day: '2026-03-02', state: 'now' }],
};
const nextUp = buildNextUpCard([], 0, '2026-03-02');

describe('the card registry', () => {
  it('holds every card once, by name and version', () => {
    const keys = CARD_DEFINITIONS.map((d) => cardKey(d.card, d.v));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(['schedule@1', 'next_up@1', 'agent_run@1', 'web_sources@1', 'x402_payment@1', 'x402_receipt@1']);
    expect(findCardDefinition('schedule', 1)?.card).toBe('schedule');
    expect(findCardDefinition('schedule', 2)).toBeUndefined();
  });

  it('reads a document by its card and version, and nothing else', () => {
    expect(readCardDoc(schedule)?.card).toBe('schedule');
    expect(readCardDoc(nextUp)).toEqual(nextUp);
    expect(readCardDoc({ ...schedule, v: 2 })).toBeNull();
    expect(readCardDoc({ ...schedule, view: 'year' })).toBeNull();
    expect(readCardDoc('schedule')).toBeNull();
    expect(cardHead({ card: 'Schedule', v: 1 })).toBeNull();
    expect(cardHead({ card: 'roster', v: 1.5 })).toBeNull();
  });

  it('draws a known card, else its own text form, else says the app needs updating', () => {
    expect(resolveCard(schedule, 'en-US')).toMatchObject({ kind: 'card', doc: { card: 'schedule' } });
    expect(resolveCard({ card: 'roster', v: 1, text: ['Roster · Mar 2', 'Ana, 06:00 – 18:00'] }, 'en-US')).toEqual({
      kind: 'text',
      card: 'roster',
      lines: ['Roster · Mar 2', 'Ana, 06:00 – 18:00'],
    });
    for (const locale of CARD_LOCALES) {
      const r = resolveCard({ card: 'roster', v: 1 }, locale);
      expect(r?.kind).toBe('text');
      expect(r && r.kind === 'text' && r.lines[0]!.length).toBeGreaterThan(10);
    }
    expect(resolveCard({ card: 'roster', v: 1 }, 'pt-BR')).toMatchObject({ lines: ['Este cartão precisa de uma versão mais nova do Cofferdam.'] });
    // A newer version of a card this package knows falls back the same way.
    expect(resolveCard({ ...schedule, v: 2, text: ['Your day'] }, 'en-US')).toMatchObject({ kind: 'text', lines: ['Your day'] });
  });

  it('refuses anything with an address or a nullifier, its text included', () => {
    const hex = `0x${'a'.repeat(40)}`;
    expect(resolveCard({ card: 'roster', v: 1, text: [`paid by ${hex}`] }, 'en-US')).toBeNull();
    expect(resolveCard({ card: 'roster', v: 1, extra: { n: '7'.repeat(40) } }, 'en-US')).toBeNull();
    expect(cardToKeep({ card: 'roster', v: 1, text: ['ok'], wallet: hex })).toBeNull();
    expect(readFallbackText({ text: ['ok', 'bad‮line'] })).toEqual(['ok', 'badline']);
    expect(readFallbackText({ text: ['ok', 3] })).toBeNull();
    expect(readFallbackText({ text: Array.from({ length: 41 }, () => 'x') })).toBeNull();
  });

  it('gives the same lines as the card’s text form', () => {
    const doc = readCardDoc(schedule)!;
    expect(cardLines(schedule, 'es-MX')).toEqual(scheduleText(doc as Parameters<typeof scheduleText>[0], 'es-MX'));
    expect(cardLines({ not: 'a card' }, 'en-US')).toEqual([]);
  });

  it('keeps only what a later host can draw', () => {
    expect(cardToKeep({ ...nextUp, extra: 'dropped' })).toEqual(nextUp);
    expect(cardToKeep({ card: 'roster', v: 1, text: ['Roster'], rows: [1, 2] })).toEqual({ card: 'roster', v: 1, text: ['Roster'] });
    expect(cardToKeep({ card: 'roster', v: 1, text: [42] })).toEqual({ card: 'roster', v: 1 });
    expect(cardToKeep({ ...schedule, view: 'year' })).toBeNull();
    expect(cardToKeep(null)).toBeNull();
  });
});

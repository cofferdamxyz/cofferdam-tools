// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { buildNextUpCard, nextUpLine, nextUpText, readNextUpCard } from '../src/cards/nextUp.ts';
import { buildScheduleCard, monthRows, readScheduleCard, scheduleText, type AssignmentBlocks } from '../src/cards/schedule.ts';
import { CARD_LOCALES, findIdentifier } from '../src/cards/contract.ts';
import { CARD_STRINGS, cardText } from '../src/cards/strings.ts';

const ms = (s: string) => Date.parse(`${s}:00Z`);
// A rig crew in São Paulo (UTC−3): blocks as the plane's expander answers them.
const site: AssignmentBlocks = {
  title: 'Rig electrician',
  issuer: 'Atlas Energia',
  place: 'onsite',
  offered: false,
  blocks: [
    { key: '2026-03-02T06:00', start: ms('2026-03-02T09:00'), end: ms('2026-03-02T21:00'), localStart: '2026-03-02T06:00', localEnd: '2026-03-02T18:00', day: '2026-03-02' },
    {
      key: '2026-03-03T06:00',
      start: ms('2026-03-03T09:00'),
      end: ms('2026-03-03T21:00'),
      localStart: '2026-03-03T06:00',
      localEnd: '2026-03-03T18:00',
      day: '2026-03-03',
      marks: [{ kind: 'leave', start: ms('2026-03-03T09:00'), end: ms('2026-03-03T21:00') }],
    },
    { key: '2026-03-09T22:00', start: ms('2026-03-10T01:00'), end: ms('2026-03-10T09:00'), localStart: '2026-03-09T22:00', localEnd: '2026-03-10T06:00', day: '2026-03-09' },
  ],
};
const offer: AssignmentBlocks = {
  title: 'Site survey',
  place: 'remote',
  offered: true,
  blocks: [{ key: '2026-03-05T09:00', start: ms('2026-03-05T12:00'), end: ms('2026-03-05T14:00'), localStart: '2026-03-05T09:00', localEnd: '2026-03-05T11:00', day: '2026-03-05' }],
};

describe('the schedule card', () => {
  const now = ms('2026-03-02T12:00'); // 09:00 local, on the first block
  const doc = buildScheduleCard([site, offer], { view: 'week', from: '2026-03-02', to: '2026-03-09', today: '2026-03-02', now });

  it('builds the week from the blocks, offers marked and outside days left out', () => {
    expect(doc.items.map((i) => [i.day, i.state, i.marks ?? []])).toEqual([
      ['2026-03-02', 'now', []],
      ['2026-03-03', 'next', ['leave']],
      ['2026-03-05', 'offered', []],
    ]);
  });

  it('reads back its own document and refuses anything else', () => {
    expect(readScheduleCard(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    expect(readScheduleCard({ ...doc, v: 2 })).toBeNull();
    expect(readScheduleCard({ ...doc, items: [{ ...doc.items[0], end: '2026-03-02T05:00' }] })).toBeNull();
    expect(readScheduleCard({ ...doc, items: [{ ...doc.items[0], start: '2026-02-30T06:00' }] })).toBeNull();
    expect(readScheduleCard({ ...doc, items: [{ ...doc.items[0], issuer: `paid by 0x${'a'.repeat(40)}` }] })).toBeNull();
  });

  it('says the same in text as the card shows, in every language', () => {
    expect(scheduleText(doc, 'en-US')).toEqual([
      'Your week · Mar 2 – Mar 8',
      'Mon, Mar 2: Rig electrician, Atlas Energia, 6:00 AM – 6:00 PM (Now)',
      'Tue, Mar 3: Rig electrician, Atlas Energia, 6:00 AM – 6:00 PM (Leave)',
      'Thu, Mar 5: Site survey, 9:00 AM – 11:00 AM (Offer, Remote)',
    ]);
    const pt = scheduleText(doc, 'pt-BR');
    expect(pt[0]).toMatch(/^Sua semana · /);
    expect(pt[1]).toContain('06:00 – 18:00 (Agora)');
  });

  it('gives a night shift that crosses midnight its end date', () => {
    const late = buildScheduleCard([site], { view: 'week', from: '2026-03-09', to: '2026-03-16', today: '2026-03-09', now });
    expect(scheduleText(late, 'en-US')[1]).toBe('Mon, Mar 9: Rig electrician, Atlas Energia, 10:00 PM – Mar 10 6:00 AM');
  });

  it('lists a past month in its card, the rows past the cap counted', () => {
    const days = Array.from({ length: 10 }, (_, i) => `2026-03-${String(i + 2).padStart(2, '0')}`);
    const many: AssignmentBlocks = {
      title: 'Rig electrician',
      place: 'onsite',
      offered: false,
      blocks: days.map((d) => ({ key: `${d}T06:00`, start: ms(`${d}T09:00`), end: ms(`${d}T21:00`), localStart: `${d}T06:00`, localEnd: `${d}T18:00`, day: d })),
    };
    const month = { view: 'month' as const, from: '2026-03-01', to: '2026-04-01', now: ms('2026-05-01T12:00') };
    const past = monthRows(buildScheduleCard([many], { ...month, today: '2026-05-01' }), 8);
    // All past: the latest eight days, in calendar order, two counted.
    expect(past.days.map((d) => d.day)).toEqual(days.slice(2));
    expect(past.hidden).toBe(2);
    // Mid-month: today onward first (the 7th to the 11th), then the past back from today (the 6th to the 4th).
    const mid = monthRows(buildScheduleCard([many], { ...month, today: '2026-03-07' }), 8);
    expect(mid.days.map((d) => d.day)).toEqual(days.slice(2));
    expect(mid.hidden).toBe(2);
  });

  it('says nothing is scheduled for an empty range', () => {
    const empty = buildScheduleCard([site], { view: 'day', from: '2026-04-01', to: '2026-04-02', today: '2026-04-01', now });
    // The date's punctuation is the runtime's ICU; the card's own words are ours.
    const [heading, line] = scheduleText(empty, 'es-MX');
    expect(heading).toMatch(/^Tu día · mié.* 1 .*abr/);
    expect(line).toBe('Nada programado.');
  });
});

describe('the next_up card', () => {
  it('names the block under way, a leave, the next start, or nothing', () => {
    const onNow = buildNextUpCard([site, offer], ms('2026-03-02T12:00'), '2026-03-02');
    expect(onNow).toMatchObject({ state: 'on_now', title: 'Rig electrician', at: '2026-03-02T18:00' });
    expect(nextUpLine(onNow, 'en-US')).toBe('On shift now · until 6:00 PM');

    const leave = buildNextUpCard([site], ms('2026-03-03T12:00'), '2026-03-03');
    expect(leave.state).toBe('on_leave');
    // Back at the next block the leave does not cover, the 9th's night shift, not the leave block's own end.
    expect(leave).toMatchObject({ state: 'on_leave', at: '2026-03-09T22:00' });
    expect(nextUpLine(leave, 'pt-BR')).toBe('De folga · volta em 9 de mar.');

    const starts = buildNextUpCard([site, offer], ms('2026-03-04T12:00'), '2026-03-04');
    // The offer on the 5th holds no time: the next accepted block is the 9th's night shift.
    expect(starts).toMatchObject({ state: 'starts', at: '2026-03-09T22:00' });
    expect(nextUpLine(starts, 'en-US')).toBe('Starts in 5 days · Mar 9');
    expect(nextUpLine({ ...starts, today: '2026-03-08' }, 'en-US')).toBe('Starts tomorrow · 10:00 PM');

    const none = buildNextUpCard([offer], ms('2026-03-04T12:00'), '2026-03-04');
    expect(nextUpText(none, 'es-MX')).toEqual(['Nada programado']);
  });

  it('counts a leave over two blocks as one, skipping blocks wholly on leave', () => {
    const block = (d: string, marks?: { kind: 'leave'; start: number; end: number }[]) => ({
      key: `${d}T06:00`,
      start: ms(`${d}T09:00`),
      end: ms(`${d}T21:00`),
      localStart: `${d}T06:00`,
      localEnd: `${d}T18:00`,
      day: d,
      ...(marks ? { marks } : {}),
    });
    const crew: AssignmentBlocks = {
      title: 'Rig electrician',
      place: 'onsite',
      offered: false,
      blocks: [
        block('2026-03-02', [{ kind: 'leave', start: ms('2026-03-02T15:00'), end: ms('2026-03-02T21:00') }]),
        block('2026-03-03', [{ kind: 'leave', start: ms('2026-03-03T09:00'), end: ms('2026-03-03T21:00') }]),
        block('2026-03-04', [{ kind: 'leave', start: ms('2026-03-04T09:00'), end: ms('2026-03-04T15:00') }]),
        block('2026-03-05'),
      ],
    };
    // On the first day's leave: back after the 3rd (wholly on leave) at the end of the 4th's partial mark.
    expect(buildNextUpCard([crew], ms('2026-03-02T16:00'), '2026-03-02')).toMatchObject({ state: 'on_leave', at: '2026-03-04T12:00' });
    // Overnight between two leave blocks: still on leave, never "Starts tomorrow".
    const night = buildNextUpCard([crew], ms('2026-03-03T23:00'), '2026-03-03');
    expect(night).toMatchObject({ state: 'on_leave', at: '2026-03-04T12:00' });
    expect(nextUpLine(night, 'en-US')).toMatch(/Mar 4/);
    // Before the first leave starts, on an ordinary morning off: the next start is the 2nd's block itself.
    expect(buildNextUpCard([crew], ms('2026-03-02T05:00'), '2026-03-02')).toMatchObject({ state: 'starts', at: '2026-03-02T06:00' });
    // A wholly-on-leave block is never next up: after the 2nd's shift the next start is skipped to the 4th, as leave.
    const whole: AssignmentBlocks = { ...crew, blocks: [block('2026-03-02'), crew.blocks[1]!, block('2026-03-04')] };
    expect(buildNextUpCard([whole], ms('2026-03-02T23:00'), '2026-03-02')).toMatchObject({ state: 'starts', at: '2026-03-04T06:00' });
  });

  it('reads back its own document and refuses a state without its time', () => {
    const doc = buildNextUpCard([site], ms('2026-03-02T12:00'), '2026-03-02');
    expect(readNextUpCard(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    expect(readNextUpCard({ card: 'next_up', v: 1, state: 'starts', today: '2026-03-02', title: 'x' })).toBeNull();
    expect(readNextUpCard({ card: 'next_up', v: 1, state: 'none', today: '2026-03-02' })).toEqual({ card: 'next_up', v: 1, state: 'none', today: '2026-03-02' });
  });
});

describe('the contract', () => {
  it('finds an address or a nullifier anywhere in a document', () => {
    expect(findIdentifier({ a: [{ b: `x 0x${'f'.repeat(40)}` }] })).toBe('$.a[0].b');
    expect(findIdentifier({ n: '1'.repeat(40) })).toBe('$.n');
    expect(findIdentifier({ ok: 'Rig electrician', t: '2026-03-02T06:00' })).toBeNull();
  });

  it('has every string in every language, with the same placeholders', () => {
    const keys = Object.keys(CARD_STRINGS['en-US']).sort();
    for (const locale of CARD_LOCALES) {
      expect(Object.keys(CARD_STRINGS[locale]).sort()).toEqual(keys);
      for (const key of keys as (keyof (typeof CARD_STRINGS)['en-US'])[]) {
        const value = CARD_STRINGS[locale][key];
        expect(value.trim().length, `${locale} ${key}`).toBeGreaterThan(0);
        const names = (s: string) => [...s.matchAll(/%\{(\w+)\}/g)].map((m) => m[1]).sort();
        expect(names(value), `${locale} ${key}`).toEqual(names(CARD_STRINGS['en-US'][key]));
      }
    }
    expect(cardText('en-US', 'schedule.more', { count: 3 })).toBe('3 more');
  });
});

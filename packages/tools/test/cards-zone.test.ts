// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';

import { nextUpLine } from '../src/cards/nextUp.ts';
import { blocksInZone, buildScheduleCard, itemTimes, type AssignmentBlocks } from '../src/cards/schedule.ts';
import { clockLabel, localInZone } from '../src/cards/time.ts';

const ms = (s: string) => Date.parse(`${s}:00Z`);

// A job whose terms were written at UTC ("…T12:00:00Z"): the block came with UTC wall-clock strings.
const kitchen: AssignmentBlocks = {
  title: 'Fix my kitchen',
  place: 'onsite',
  offered: false,
  blocks: [{ key: 'job:abc', start: ms('2026-12-14T12:00'), end: ms('2026-12-14T14:00'), localStart: '2026-12-14T12:00', localEnd: '2026-12-14T14:00', day: '2026-12-14' }],
};

describe('times in the phone zone and hour cycle', () => {
  it('writes a UTC instant at the wall clock of a zone', () => {
    expect(localInZone(ms('2026-12-14T12:00'), 'America/Sao_Paulo')).toBe('2026-12-14T09:00');
    expect(localInZone(ms('2026-12-14T02:00'), 'America/Sao_Paulo')).toBe('2026-12-13T23:00');
    expect(localInZone(ms('2026-12-14T00:30'), 'UTC')).toBe('2026-12-14T00:30');
  });

  describe('without formatToParts, as on some Hermes builds', () => {
    afterEach(() => vi.restoreAllMocks());

    it('reads the fixed en-US shape when formatToParts is absent', () => {
      const proto = Intl.DateTimeFormat.prototype as { formatToParts?: unknown };
      const saved = proto.formatToParts;
      delete proto.formatToParts;
      try {
        expect(typeof (Intl.DateTimeFormat.prototype as { formatToParts?: unknown }).formatToParts).toBe('undefined');
        expect(localInZone(ms('2026-12-14T12:00'), 'America/Sao_Paulo')).toBe('2026-12-14T09:00');
        expect(localInZone(ms('2026-12-14T02:00'), 'America/Sao_Paulo')).toBe('2026-12-13T23:00');
        expect(localInZone(ms('2026-12-14T00:30'), 'UTC')).toBe('2026-12-14T00:30');
      } finally {
        proto.formatToParts = saved;
      }
    });

    it('writes a 24 at midnight as 00', () => {
      // `format` is a getter that returns a bound function.
      vi.spyOn(Intl.DateTimeFormat.prototype as unknown as { format: unknown }, 'format', 'get').mockReturnValue(() => '12/14/2026, 24:05:00');
      expect(localInZone(0, 'UTC')).toBe('2026-12-14T00:05');
    });

    it('falls back to formatToParts when the shape does not parse', () => {
      // `format` is a getter that returns a bound function.
      vi.spyOn(Intl.DateTimeFormat.prototype as unknown as { format: unknown }, 'format', 'get').mockReturnValue(() => '14.12.2026 09:00');
      const parts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
      expect(localInZone(ms('2026-12-14T12:00'), 'America/Sao_Paulo')).toBe('2026-12-14T09:00');
      expect(parts).toHaveBeenCalled();
    });
  });

  it('shows a São Paulo job at 12:00 UTC as 09:00 on a 24-hour phone', () => {
    const [job] = blocksInZone([kitchen], 'America/Sao_Paulo');
    expect(job!.blocks[0]).toMatchObject({ localStart: '2026-12-14T09:00', localEnd: '2026-12-14T11:00', day: '2026-12-14' });
    const doc = buildScheduleCard([job!], { view: 'day', from: '2026-12-14', to: '2026-12-15', today: '2026-12-14', now: ms('2026-12-14T10:00') });
    expect(itemTimes(doc.items[0]!, 'en-US', true)).toBe('09:00 – 11:00');
    expect(itemTimes(doc.items[0]!, 'pt-BR', true)).toBe('09:00 – 11:00');
    expect(itemTimes(doc.items[0]!, 'en-US', false)).toBe('9:00 AM – 11:00 AM');
    expect(itemTimes(doc.items[0]!, 'en-US')).toBe('9:00 AM – 11:00 AM');
  });

  it('moves a block to the day it falls on in the zone, so a range filter sees it there', () => {
    const late: AssignmentBlocks = { ...kitchen, blocks: [{ ...kitchen.blocks[0]!, start: ms('2026-12-15T01:00'), end: ms('2026-12-15T02:00'), localStart: '2026-12-15T01:00', localEnd: '2026-12-15T02:00', day: '2026-12-15' }] };
    const [job] = blocksInZone([late], 'America/Sao_Paulo');
    const doc = buildScheduleCard([job!], { view: 'day', from: '2026-12-14', to: '2026-12-15', today: '2026-12-14', now: 0 });
    expect(doc.items.map((i) => i.start)).toEqual(['2026-12-14T22:00']);
  });

  it('leaves the blocks alone in an unknown zone', () => {
    expect(blocksInZone([kitchen], 'Not/AZone')).toEqual([kitchen]);
  });

  it('follows the host clock in the clock label and next up', () => {
    expect(clockLabel('2026-12-14T21:05', 'en-US', true)).toBe('21:05');
    expect(clockLabel('2026-12-14T21:05', 'pt-BR', false)).toMatch(/^9:05\s?(PM|p\.\s?m\.)$/i);
    expect(clockLabel('2026-12-14T09:00', 'es-MX', true)).toBe('09:00');
    const doc = { card: 'next_up' as const, v: 1 as const, state: 'starts' as const, today: '2026-12-14', title: 'Fix my kitchen', at: '2026-12-14T09:00' };
    expect(nextUpLine(doc, 'en-US', true)).toMatch(/09:00/);
    expect(nextUpLine(doc, 'en-US')).toMatch(/9:00 AM/);
  });
});

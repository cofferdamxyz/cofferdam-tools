// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * Wall-clock labels for the cards. A card's times are local strings the plane already worked in the Assignment's
 * zone (`YYYY-MM-DDTHH:MM`, decision 0133 rule 4); they are read as a calendar date and a clock time and formatted
 * with `Intl` at UTC, so no runtime's time-zone database can move them. The one exception is `localInZone`, which
 * reads the runtime's zone database on purpose: it turns a UTC instant into the wall clock of a named zone (the
 * phone's), for a host that shows blocks there. Pure apart from that database.
 */
import type { CardLocale } from './contract.ts';

const DAY_MS = 86_400_000;

function utcOf(local: string): Date {
  const [d, t = '00:00'] = local.split('T') as [string, string?];
  const [y, m, day] = d.split('-').map(Number) as [number, number, number];
  const [h, min] = t.split(':').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, day, h, min));
}

const formats = new Map<string, Intl.DateTimeFormat>();
function format(locale: CardLocale, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    formats.set(key, f);
  }
  return f;
}

/**
 * "7:00 AM" in English; "07:00" in Portuguese and Spanish, which write the hour with two digits. `clock24` is the
 * phone's hour cycle (the host's `CardHostValue.clock24`): true writes "09:00", false "9:00 AM", whatever the locale;
 * the locale's own when omitted.
 */
export function clockLabel(local: string, locale: CardLocale, clock24?: boolean): string {
  if (clock24 === undefined) return format(locale, { hour: locale === 'en-US' ? 'numeric' : '2-digit', minute: '2-digit' }).format(utcOf(local));
  const options: Intl.DateTimeFormatOptions = clock24
    ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
    : { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' };
  return format(locale, options).format(utcOf(local));
}

const zoneFormats = new Map<string, Intl.DateTimeFormat>();

/** `en-US`'s fixed shape with `hourCycle: 'h23'`: "12/14/2026, 09:00:00" (some engines write a 24 at midnight). */
const EN_US_SHAPE = /^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?$/u;
const pad = (n: string) => n.padStart(2, '0');

/**
 * The wall-clock time of a UTC instant (milliseconds) in an IANA zone, `YYYY-MM-DDTHH:MM`: how a host shows a block in
 * the phone's zone ("America/Sao_Paulo": 12:00 UTC is 09:00). An unknown zone throws, as `Intl` does.
 *
 * Read from `format`'s fixed `en-US` shape, because not every Hermes build has `formatToParts`; `formatToParts` only
 * when that shape does not parse (an engine that writes the date otherwise).
 */
export function localInZone(ms: number, timeZone: string): string {
  let f = zoneFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    zoneFormats.set(timeZone, f);
  }
  const date = new Date(ms);
  const text = f.format(date).replace(/[\u200e\u200f]/g, '').replace(/[\u00a0\u202f]/g, ' ').trim();
  const m = EN_US_SHAPE.exec(text);
  if (m) {
    const [, month, day, year, hour, minute] = m as unknown as [string, string, string, string, string, string];
    return `${year}-${pad(month)}-${pad(day)}T${hour === '24' ? '00' : pad(hour)}:${minute}`;
  }
  if (typeof f.formatToParts !== 'function') throw new RangeError(`localInZone: unreadable date "${text}"`);
  const parts = f.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = part('hour') === '24' ? '00' : part('hour');
  return `${part('year')}-${part('month')}-${part('day')}T${hour}:${part('minute')}`;
}

/** "Tue, Mar 3" in the locale. */
export function dayLabel(day: string, locale: CardLocale): string {
  return format(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(utcOf(day));
}

/** "Mar 3" in the locale. */
export function shortDateLabel(day: string, locale: CardLocale): string {
  return format(locale, { day: 'numeric', month: 'short' }).format(utcOf(day));
}

/** "March 2026" in the locale. */
export function monthLabel(day: string, locale: CardLocale): string {
  return format(locale, { month: 'long', year: 'numeric' }).format(utcOf(day));
}

/** Calendar days from `from` to `to` (`YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcOf(to).getTime() - utcOf(from).getTime()) / DAY_MS);
}

/** The date `n` days after `day`. */
export function addDays(day: string, n: number): string {
  return new Date(utcOf(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** ISO weekday of a date: 1 Monday … 7 Sunday. */
export function weekdayOf(day: string): number {
  return ((utcOf(day).getUTCDay() + 6) % 7) + 1;
}

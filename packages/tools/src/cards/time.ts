// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * Wall-clock labels for the cards. A card's times are local strings the plane already worked in the Assignment's
 * zone (`YYYY-MM-DDTHH:MM`, decision 0133 rule 4); they are read as a calendar date and a clock time and formatted
 * with `Intl` at UTC, so no runtime's time-zone database can move them. Pure.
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

/** "7:00 AM" in English; "07:00" in Portuguese and Spanish, which write the hour with two digits. */
export function clockLabel(local: string, locale: CardLocale): string {
  return format(locale, { hour: locale === 'en-US' ? 'numeric' : '2-digit', minute: '2-digit' }).format(utcOf(local));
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

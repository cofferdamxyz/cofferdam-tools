// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The person's local time, for the person-scoped tools (`my_schedule`, `my_jobs`, `my_payments`; workspace decisions
 * 0133 and 0134 rule 2), and the reduced row types the plane's reads hand them. Temporal is the runtime's own (Workers
 * under the `temporal` flag; a polyfill in tests); nothing here reads a clock: `now` is always passed in.
 *
 * The row types are already reduced: no address, hash, counterparty, key, pseudonym, escrow, offer id or inbox. The
 * reads that fill them, and the account root they start from, stay on the plane.
 */

/** The IANA zone, canonical, or UTC when it is missing or unknown. */
export function zoneOr(zone: string | null | undefined): string {
  if (!zone) return 'UTC';
  try {
    return Temporal.ZonedDateTime.from({ timeZone: zone, year: 2000, month: 1, day: 1 }).timeZoneId;
  } catch {
    return 'UTC';
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** A UTC millisecond as the person reads it: the local day and the time of day. */
export function localOf(ms: number, zone: string): { day: string; time: string; weekday: string } {
  const z = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
  return { day: z.toPlainDate().toString(), time: `${pad(z.hour)}:${pad(z.minute)}`, weekday: WEEKDAYS[z.dayOfWeek - 1]! };
}

/** `YYYY-MM-DD HH:MM` in the zone. */
export function localStamp(ms: number, zone: string): string {
  const l = localOf(ms, zone);
  return `${l.day} ${l.time}`;
}

/** A half-open UTC window and the local days it covers (the last one inclusive). */
export interface LocalWindow {
  from: number;
  to: number;
  fromDay: string;
  toDay: string;
}

function windowOf(first: Temporal.PlainDate, end: Temporal.PlainDate, zone: string): LocalWindow {
  return {
    from: first.toZonedDateTime({ timeZone: zone }).epochMilliseconds,
    to: end.toZonedDateTime({ timeZone: zone }).epochMilliseconds,
    fromDay: first.toString(),
    toDay: end.subtract({ days: 1 }).toString(),
  };
}

const todayIn = (now: number, zone: string) => Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(zone).toPlainDate();

export const PAYMENT_PERIODS = ['today', 'week', 'month', 'last_week', 'last_month'] as const;
export type PaymentPeriod = (typeof PAYMENT_PERIODS)[number];

/**
 * A payment period in the person's zone: today; this week and last week, Monday to Sunday (ISO 8601: the answer names
 * its days, so the person sees which week was meant); this calendar month and the last one.
 */
export function periodWindow(period: PaymentPeriod, now: number, zone: string): LocalWindow {
  const today = todayIn(now, zone);
  const monday = today.subtract({ days: today.dayOfWeek - 1 });
  const first = today.with({ day: 1 });
  switch (period) {
    case 'today':
      return windowOf(today, today.add({ days: 1 }), zone);
    case 'week':
      return windowOf(monday, monday.add({ days: 7 }), zone);
    case 'last_week':
      return windowOf(monday.subtract({ days: 7 }), monday, zone);
    case 'month':
      return windowOf(first, first.add({ months: 1 }), zone);
    case 'last_month':
      return windowOf(first.subtract({ months: 1 }), first, zone);
  }
}

export const SCHEDULE_RANGES = ['today', 'tomorrow', 'week', 'next'] as const;
export type ScheduleRange = (typeof SCHEDULE_RANGES)[number];

/** How far `next` looks ahead for the next block. */
export const NEXT_LOOKAHEAD_DAYS = 30;

/** A schedule range in the person's zone: today, tomorrow, the seven days from today, or the next 30 days (for `next`). */
export function rangeWindow(range: ScheduleRange, now: number, zone: string): LocalWindow {
  const today = todayIn(now, zone);
  switch (range) {
    case 'today':
      return windowOf(today, today.add({ days: 1 }), zone);
    case 'tomorrow':
      return windowOf(today.add({ days: 1 }), today.add({ days: 2 }), zone);
    case 'week':
      return windowOf(today, today.add({ days: 7 }), zone);
    case 'next':
      return windowOf(today, today.add({ days: NEXT_LOOKAHEAD_DAYS }), zone);
  }
}

// ── The reduced rows ──────────────────────────────────────────────────────────────────────────────────────────────

/** Why a read could not be made: a store or key the plane lacks, or a store that failed. */
export type SourceGap = 'unprovisioned' | 'unavailable';

/** A hirer's job as a tool may see it: never its escrow, the job id or a worker. */
export interface HirerJobRow {
  state: 'open' | 'chosen' | 'awarded';
  terms: string;
  createdAt: number;
  expiresAt: number;
  firstAcceptAt: number | null;
  chosenAt: number | null;
  /** When the job was awarded (`ended_at`); null while it is live. */
  endedAt: number | null;
  accepts: number;
}

/** An offer to the worker as a tool may see it: never the offer id, the escrow or the hirer. */
export interface WorkerOfferRow {
  state: 'offered' | 'accepted' | 'chosen';
  terms: string;
  expiresAt: number;
  firstAcceptAt: number | null;
  chosenAt: number | null;
}

/** One transfer, reduced: token, direction, raw amount, time. No address, hash or counterparty. */
export interface PaymentRow {
  token: string;
  decimals: number;
  direction: 'in' | 'out';
  value: bigint;
  /** Unix seconds. */
  at: number;
}

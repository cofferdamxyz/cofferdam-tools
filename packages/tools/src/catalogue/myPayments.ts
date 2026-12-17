// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `my_payments({ period, direction? })`'s spec: how much money came in and went out over a period, per token
 * (decisions 0032 and 0133). The plane computes totals and counts from its own activity record for the person of the
 * session it built; it never answers an address, a transaction hash, a counterparty or a row per payment, and says so
 * in `note` where it keeps no record or a total may be short.
 */

import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';
import { PAYMENT_PERIODS, type PaymentPeriod } from '../time.ts';

export const PAYMENT_DIRECTIONS = ['in', 'out', 'both'] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export interface TokenTotal {
  token: string;
  total: string;
}

export interface PaymentItem {
  direction: 'in' | 'out';
  amount: string;
  token: string;
  /** Local day and 24-hour time in the person's zone (e.g. `2026-12-17 02:01`); never an address or hash. */
  at: string;
}

export interface MyPayments {
  period: PaymentPeriod;
  /** The first local day of the period. */
  from: string;
  /** The last local day of the period, inclusive. */
  to: string;
  zone: string;
  received: TokenTotal[];
  sent: TokenTotal[];
  /** Payments in; null when not asked for or not known. */
  countIn: number | null;
  /** Payments out; null when not asked for or not known. */
  countOut: number | null;
  /** Individual payments (newest first, capped), with direction, amount, token, and local time — never addresses or hashes. */
  items?: PaymentItem[];
  note?: string;
}

const PERIOD_WORDS: Record<PaymentPeriod, string> = {
  today: 'Today',
  week: 'This week',
  month: 'This month',
  last_week: 'Last week',
  last_month: 'Last month',
};

const list = (t: readonly TokenTotal[]) => (t.length ? t.map((x) => `${x.total} ${x.token}`).join(', ') : 'nothing');

/** The text form for the direction asked. */
export function paymentsText(v: MyPayments, direction: PaymentDirection): string {
  const head = `${PERIOD_WORDS[v.period]} (${v.from} to ${v.to}, ${v.zone}):`;
  if (v.countIn === null && v.countOut === null && v.note) return `${head} ${v.note}`;
  const lines = [head];
  if (direction !== 'out') lines.push(`- Received: ${list(v.received)} (${v.countIn ?? 0} payment${v.countIn === 1 ? '' : 's'})`);
  if (direction !== 'in') lines.push(`- Sent: ${list(v.sent)} (${v.countOut ?? 0} payment${v.countOut === 1 ? '' : 's'})`);
  if (v.items?.length) {
    lines.push('Payments:');
    for (const item of v.items) {
      lines.push(`- ${item.direction === 'in' ? 'Received' : 'Sent'} ${item.amount} ${item.token} (${item.at})`);
    }
  }
  if (v.note) lines.push(v.note);
  return lines.join('\n');
}

/**
 * The direction an answer was asked for, read back from the answer itself: the plane leaves the other side's count
 * null (`in` answers no `countOut`, `out` no `countIn`); both null is the no-record note.
 */
export function directionOf(v: Pick<MyPayments, 'countIn' | 'countOut'>): PaymentDirection {
  if (v.countIn !== null && v.countOut === null) return 'in';
  if (v.countOut !== null && v.countIn === null) return 'out';
  return 'both';
}

export const myPaymentsText = (v: MyPayments): string => paymentsText(v, directionOf(v));

const INPUT: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['period'],
  properties: {
    period: { type: 'string', enum: [...PAYMENT_PERIODS], description: 'today, week (this week, Monday to Sunday), month (this calendar month), last_week or last_month.' },
    direction: { type: 'string', enum: [...PAYMENT_DIRECTIONS], description: 'in (money received), out (money sent) or both (the default).' },
  },
};

const TOTAL: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['token', 'total'],
  properties: { token: { type: 'string' }, total: { type: 'string' } },
};

const ITEM: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['direction', 'amount', 'token', 'at'],
  properties: {
    direction: { type: 'string', enum: ['in', 'out'] },
    amount: { type: 'string' },
    token: { type: 'string' },
    at: { type: 'string' },
  },
};

export const MY_PAYMENTS_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['period', 'from', 'to', 'zone', 'received', 'sent', 'countIn', 'countOut'],
  properties: {
    period: { type: 'string', enum: [...PAYMENT_PERIODS] },
    from: { type: 'string' },
    to: { type: 'string' },
    zone: { type: 'string' },
    received: { type: 'array', items: TOTAL },
    sent: { type: 'array', items: TOTAL },
    countIn: { type: ['integer', 'null'] },
    countOut: { type: ['integer', 'null'] },
    items: { type: 'array', items: ITEM },
    note: { type: 'string' },
  },
};

export const NO_RECORD_NOTE = 'Cofferdam keeps no record of payments for this account yet, so it cannot say what came in or went out.';
export const TRUNCATED_NOTE = 'There were more payments than one read covers, so these totals may be low.';
export const BEFORE_RECORD_NOTE = 'Cofferdam’s record of payments may begin after the start of this period, so these totals may be low.';

export const myPayments: ToolSpec<{ period: PaymentPeriod; direction?: PaymentDirection }, MyPayments> = {
  name: 'my_payments',
  title: 'My payments',
  description:
    'Reads how much money the person received and sent over a period (today, this week, this month, last week, last month) in their time zone: totals per token, counts, and each payment’s direction, amount, token and local time, computed by Cofferdam from its own records. Use it for questions such as "how much money did we make this week" (period week, direction in) or "did I receive 75 dollars today". It never shows an address, a transaction hash or who paid or was paid, never invents a total it does not have, and never moves any money.',
  mark: 'read',
  budget: 'none',
  card: null,
  audience: 'signed_in',
  needsOwner: true,
  inputSchema: INPUT,
  outputSchema: MY_PAYMENTS_SCHEMA,
  text: myPaymentsText,
};

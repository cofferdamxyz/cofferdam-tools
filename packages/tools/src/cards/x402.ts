// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The x402 cards, v1 (workspace decision 0136 rules 2 to 6 and C6; contract 1.1.0): the payment card a bot's run opens
 * when it meets an x402 resource the plane's policy passed, and the receipt that follows. Neither executes anything
 * (decision 0024): Pay asks the host to open the phone's own signing step (Face ID, the person's High passkey), which
 * re-quotes the resource before it signs; Decline asks the host to release the hold.
 *
 *   x402_payment@1 { card, v, agentId, ref, task, host, foundOn, payee, amount, token, network, left: { today, week },
 *                    firstToMerchant, expiresAt }
 *   x402_receipt@1 { card, v, agentId, ref, host, amount, token, network, state, at }
 *
 * `host` and `amount` are read by the plane from the decoded payment requirements, never the merchant's own words.
 * Neither card carries the paying address, the payee's address, a nonce, a signature or the settlement transaction:
 * the app shows the transaction from its own lookup by `ref`, never through a card or a model (rule 2.4, rule 6).
 * Amounts are decimal strings of USDC (at most six decimals). Pure.
 */
import { findIdentifier, isRecord, readHost, readLine, readOneOf, type CardDefinition, type CardLocale } from './contract.ts';
import { readRunRef } from './agentRun.ts';
import { cardText } from './strings.ts';

/** The networks a payment card may name (CAIP-2): Base Sepolia until mainnet is ruled (rule 4), then Base. */
export const X402_NETWORKS = ['eip155:84532', 'eip155:8453'] as const;
export type X402Network = (typeof X402_NETWORKS)[number];

/** The one token (rule 4: `exact` over USDC's EIP-3009 only). */
export const X402_TOKENS = ['USDC'] as const;
export type X402Token = (typeof X402_TOKENS)[number];

/**
 * The per-bot limits of rule 3 (ruled: 10 USDC a day and 50 a week by default, configurable per bot), and the
 * account-wide cap across all bots of question 16 (C6.8, proposed default, not ruled: 20 a day and 100 a week).
 */
export const X402_DEFAULT_LIMITS = { botDaily: '10', botWeekly: '50', accountDaily: '20', accountWeekly: '100' } as const;

/** How long a payment ask's `ref` stays open (C6.2): 7 days, then it expires and its hold is released. */
export const X402_REF_TTL_DAYS = 7;

/**
 * Where the payee's host came from (C6.3): the person named it, it is in the bot's sites field, or the bot found it
 * itself on a page.
 */
export const X402_PAYEE_SOURCES = ['named', 'sites', 'found'] as const;
export type X402PayeeSource = (typeof X402_PAYEE_SOURCES)[number];

/**
 * Question 17 (C6.3), proposed default: a payee the bot found itself is shown with a warning (`warn`). Set to `refuse`
 * and the card is not drawn for one (the plane refuses it before then).
 */
export const UNFAMILIAR_PAYEE: 'warn' | 'refuse' = 'warn';

export interface X402PaymentCardDoc {
  card: 'x402_payment';
  v: 1;
  agentId: string;
  /** The ask's opaque handle (`RUN_ASK_REF`); the host passes it back to quote and to forward the signed payment. */
  ref: string;
  /** The bot's task in a line, or null. */
  task: string | null;
  /** The payee's host, from the decoded requirements. */
  host: string;
  /** The host of the page where the payment link was found, or null when it is the payee's own. */
  foundOn: string | null;
  payee: X402PayeeSource;
  amount: string;
  token: X402Token;
  network: X402Network;
  /** What is left of the bot's limits before this payment. */
  left: { today: string; week: string };
  /** The first payment to this merchant: the card says the merchant can link payments to the person's account (rule 6). */
  firstToMerchant: boolean;
  /** ISO 8601, UTC: when the ask's ref expires. */
  expiresAt: string;
}

export const X402_RECEIPT_STATES = ['settled', 'reported'] as const;
export type X402ReceiptState = (typeof X402_RECEIPT_STATES)[number];

export interface X402ReceiptCardDoc {
  card: 'x402_receipt';
  v: 1;
  agentId: string;
  ref: string;
  host: string;
  amount: string;
  token: X402Token;
  network: X402Network;
  /** `settled` only once the plane saw the authorization used on chain (C6.7); `reported` while only the merchant says so. */
  state: X402ReceiptState;
  /** ISO 8601, UTC: when it was paid. */
  at: string;
}

const AMOUNT = /^(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** A USDC amount as millionths, or null when it is not a decimal of at most six places (up to 999,999,999.999999). */
export function usdcMicros(v: unknown): number | null {
  if (typeof v !== 'string' || !AMOUNT.test(v)) return null;
  const [whole, frac = ''] = v.split('.') as [string, string?];
  return Number(whole) * 1_000_000 + Number(frac.padEnd(6, '0'));
}

const readInstant = (v: unknown): string | null => (typeof v === 'string' && ISO_INSTANT.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * The payment card from untrusted input, or null. Strict: every field in shape, an amount above zero and never above
 * what is left today or this week (rule 3: a card is never shown for more), and nothing that carries an identifier.
 */
export function readX402PaymentCard(value: unknown): X402PaymentCardDoc | null {
  if (!isRecord(value) || value.card !== 'x402_payment' || value.v !== 1) return null;
  const agentId = readLine(value.agentId, 64);
  const ref = readRunRef(value.ref);
  const host = readHost(value.host);
  const payee = readOneOf(value.payee, X402_PAYEE_SOURCES);
  const token = readOneOf(value.token, X402_TOKENS);
  const network = readOneOf(value.network, X402_NETWORKS);
  const expiresAt = readInstant(value.expiresAt);
  if (!agentId || !ref || !host || !payee || !token || !network || !expiresAt) return null;
  if (payee === 'found' && UNFAMILIAR_PAYEE === 'refuse') return null;
  if (typeof value.firstToMerchant !== 'boolean' || !isRecord(value.left)) return null;
  const amount = usdcMicros(value.amount);
  const today = usdcMicros(value.left.today);
  const week = usdcMicros(value.left.week);
  if (amount === null || today === null || week === null || amount <= 0 || amount > today || amount > week) return null;
  const task = value.task === null || value.task === undefined ? null : readLine(value.task, 200);
  if (value.task !== null && value.task !== undefined && task === null) return null;
  const foundOn = value.foundOn === null || value.foundOn === undefined ? null : readHost(value.foundOn);
  if (value.foundOn !== null && value.foundOn !== undefined && foundOn === null) return null;
  const doc: X402PaymentCardDoc = {
    card: 'x402_payment',
    v: 1,
    agentId,
    ref,
    task,
    host,
    foundOn: foundOn === host ? null : foundOn,
    payee,
    amount: value.amount as string,
    token,
    network,
    left: { today: value.left.today as string, week: value.left.week as string },
    firstToMerchant: value.firstToMerchant,
    expiresAt,
  };
  return findIdentifier(doc) ? null : doc;
}

export function readX402ReceiptCard(value: unknown): X402ReceiptCardDoc | null {
  if (!isRecord(value) || value.card !== 'x402_receipt' || value.v !== 1) return null;
  const agentId = readLine(value.agentId, 64);
  const ref = readRunRef(value.ref);
  const host = readHost(value.host);
  const token = readOneOf(value.token, X402_TOKENS);
  const network = readOneOf(value.network, X402_NETWORKS);
  const state = readOneOf(value.state, X402_RECEIPT_STATES);
  const at = readInstant(value.at);
  const amount = usdcMicros(value.amount);
  if (!agentId || !ref || !host || !token || !network || !state || !at || amount === null || amount <= 0) return null;
  const doc: X402ReceiptCardDoc = { card: 'x402_receipt', v: 1, agentId, ref, host, amount: value.amount as string, token, network, state, at };
  return findIdentifier(doc) ? null : doc;
}

/** The network in words: "Base Sepolia (test)", "Base". */
export function x402NetworkLabel(network: X402Network, locale: CardLocale): string {
  return cardText(locale, network === 'eip155:84532' ? 'x402.network.baseSepolia' : 'x402.network.base');
}

/** Whether the ask's ref has expired at `now` (UTC milliseconds): the host then offers no Pay. */
export function x402PaymentExpired(doc: Pick<X402PaymentCardDoc, 'expiresAt'>, now: number): boolean {
  return Date.parse(doc.expiresAt) <= now;
}

/** "0.50 USDC". */
export function x402Amount(doc: { amount: string; token: X402Token }): string {
  return `${doc.amount} ${doc.token}`;
}

/** The payment card's notes, in order: the found-it-itself warning (C6.3) and the first-payment linkability note (rule 6). */
export function x402PaymentNotes(doc: X402PaymentCardDoc, locale: CardLocale): string[] {
  const out: string[] = [];
  if (doc.payee === 'found') out.push(cardText(locale, 'x402.payment.unfamiliar'));
  if (doc.firstToMerchant) out.push(cardText(locale, 'x402.payment.linkable'));
  return out;
}

export function x402PaymentText(doc: X402PaymentCardDoc, locale: CardLocale): string[] {
  const out = [
    `${cardText(locale, 'x402.payment.title')}: ${cardText(locale, 'x402.payment.line', { amount: x402Amount(doc), host: doc.host })} · ${x402NetworkLabel(doc.network, locale)}`,
  ];
  if (doc.task) out.push(`${cardText(locale, 'x402.payment.task')}: ${doc.task}`);
  if (doc.foundOn) out.push(`${cardText(locale, 'x402.payment.foundOn')}: ${doc.foundOn}`);
  out.push(...x402PaymentNotes(doc, locale));
  out.push(cardText(locale, 'x402.payment.left', { today: `${doc.left.today} ${doc.token}`, week: `${doc.left.week} ${doc.token}` }));
  out.push(cardText(locale, 'x402.payment.how'));
  return out;
}

export function x402ReceiptText(doc: X402ReceiptCardDoc, locale: CardLocale): string[] {
  return [
    `${cardText(locale, 'x402.receipt.title')}: ${cardText(locale, 'x402.receipt.line', { amount: x402Amount(doc), host: doc.host })} · ${x402NetworkLabel(doc.network, locale)}`,
    cardText(locale, `x402.receipt.${doc.state}`),
    cardText(locale, 'x402.receipt.final'),
  ];
}

export const x402PaymentCard: CardDefinition<X402PaymentCardDoc> = { card: 'x402_payment', v: 1, read: readX402PaymentCard, text: x402PaymentText };
export const x402ReceiptCard: CardDefinition<X402ReceiptCardDoc> = { card: 'x402_receipt', v: 1, read: readX402ReceiptCard, text: x402ReceiptText };

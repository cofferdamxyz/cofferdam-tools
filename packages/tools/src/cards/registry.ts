// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The card registry (workspace decision 0133 rule 2, the overnight plan's contract 3): every card this package draws,
 * found by its name and version. A host hands it whatever arrived (a tool's `structuredContent`, a `card` event of the
 * plane's chat stream, a stored tool result) and gets back the card's document, or the lines to show in its place.
 * This is "MCP Apps rendering natively": the document a plane tool returns to the connector is the one the app draws.
 *
 * The fallback, for a host that does not know a card (an older app, a newer plane): a document may carry `text`, its
 * own text form as lines, which the sender wrote with the card's `text()`; it is shown, line by line, in the card's
 * frame. A document with neither a known card nor `text` shows one line saying the app needs updating. Nothing that
 * fails a reader is drawn, and nothing with an address or a nullifier is kept, `text` included.
 *
 * Pure: no React, no React Native. The views are mapped in `@cofferdam/cards`' `CardView.tsx`.
 */
import { findIdentifier, isRecord, readLine, type CardDefinition, type CardDoc, type CardLocale } from './contract.ts';
import { cardText } from './strings.ts';
import { nextUpCard, type NextUpCardDoc } from './nextUp.ts';
import { scheduleCard, type ScheduleCardDoc } from './schedule.ts';
import { agentRunCard, type AgentRunCardDoc } from './agentRun.ts';
import { webSourcesCard, type WebSourcesCardDoc } from './webSources.ts';
import { x402PaymentCard, x402ReceiptCard, type X402PaymentCardDoc, type X402ReceiptCardDoc } from './x402.ts';

/** Every document this package can draw. A new card adds its document here and its definition below. */
export type KnownCardDoc = ScheduleCardDoc | NextUpCardDoc | AgentRunCardDoc | WebSourcesCardDoc | X402PaymentCardDoc | X402ReceiptCardDoc;
export type KnownCardName = KnownCardDoc['card'];

/** The definitions, one per card and version. */
export const CARD_DEFINITIONS: readonly CardDefinition<KnownCardDoc>[] = [
  scheduleCard as CardDefinition<KnownCardDoc>,
  nextUpCard as CardDefinition<KnownCardDoc>,
  agentRunCard as CardDefinition<KnownCardDoc>,
  webSourcesCard as CardDefinition<KnownCardDoc>,
  x402PaymentCard as CardDefinition<KnownCardDoc>,
  x402ReceiptCard as CardDefinition<KnownCardDoc>,
];

/** A card's key in the registry: `schedule@1`. */
export function cardKey(card: string, v: number): string {
  return `${card}@${v}`;
}

const BY_KEY = new Map(CARD_DEFINITIONS.map((d) => [cardKey(d.card, d.v), d]));

/** The definition for a card and version, or undefined when this package does not draw it. */
export function findCardDefinition(card: string, v: number): CardDefinition<KnownCardDoc> | undefined {
  return BY_KEY.get(cardKey(card, v));
}

/** A card's name: lower snake case, as the plane's tool layer names them. */
const CARD_NAME = /^[a-z][a-z0-9_]{0,39}$/;

/** The `card` and `v` of anything shaped like a card document, or null. */
export function cardHead(value: unknown): CardDoc | null {
  if (!isRecord(value)) return null;
  const { card, v } = value;
  if (typeof card !== 'string' || !CARD_NAME.test(card)) return null;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 999) return null;
  return { card, v };
}

/** The document, when this package knows its card and the reader accepts it. */
export function readCardDoc(value: unknown): KnownCardDoc | null {
  const head = cardHead(value);
  if (!head) return null;
  return findCardDefinition(head.card, head.v)?.read(value) ?? null;
}

/** At most this many fallback lines, each at most `FALLBACK_LINE_MAX` characters. */
export const FALLBACK_MAX_LINES = 40;
export const FALLBACK_LINE_MAX = 200;

/** A document's own `text`, read strictly: an array of single lines, none with an identifier; null otherwise. */
export function readFallbackText(value: unknown): string[] | null {
  if (!isRecord(value) || !Array.isArray(value.text) || !value.text.length || value.text.length > FALLBACK_MAX_LINES) return null;
  const lines = value.text.map((line) => readLine(line, FALLBACK_LINE_MAX));
  return lines.every((l): l is string => l !== null) ? lines : null;
}

/** What a host draws for a value: the card's document, or the lines to show in its place. */
export type ResolvedCard = { kind: 'card'; doc: KnownCardDoc } | { kind: 'text'; card: string; lines: string[] };

/**
 * The value as a host draws it: a known card's document; else the document's own `text`; else one line saying the
 * app needs updating. Null when the value is not a card at all, or carries an address or a nullifier.
 */
export function resolveCard(value: unknown, locale: CardLocale): ResolvedCard | null {
  const head = cardHead(value);
  if (!head || findIdentifier(value)) return null;
  const doc = readCardDoc(value);
  if (doc) return { kind: 'card', doc };
  const lines = readFallbackText(value) ?? [cardText(locale, 'card.unsupported')];
  return { kind: 'text', card: head.card, lines };
}

/** The card as lines of text in the host's language: the text form for a known card, the fallback otherwise. */
export function cardLines(value: unknown, locale: CardLocale): string[] {
  const resolved = resolveCard(value, locale);
  if (!resolved) return [];
  if (resolved.kind === 'text') return resolved.lines;
  return findCardDefinition(resolved.doc.card, resolved.doc.v)!.text(resolved.doc, locale);
}

/**
 * What a host keeps of an incoming card (a stored tool result): the known document as its reader keeps it; for a card
 * it does not know, only `card`, `v` and a valid `text`, so a later version of the host can draw it and this one shows
 * the text. Null when it is not a card or carries an identifier.
 */
export function cardToKeep(value: unknown): KnownCardDoc | { card: string; v: number; text?: string[] } | null {
  const head = cardHead(value);
  if (!head || findIdentifier(value)) return null;
  const doc = readCardDoc(value);
  if (doc) return doc;
  if (findCardDefinition(head.card, head.v)) return null; // a known card that fails its reader is not drawn
  const text = readFallbackText(value);
  return text ? { ...head, text } : head;
}

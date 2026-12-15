// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The card contract (workspace decision 0133 rule 2, widening docs/architecture/job-card.md): every card is a
 * versioned document (`card`, `v`), a strict reader that keeps only the document's own fields, a text form for hosts
 * that draw no cards, and a component in React Native primitives. The document is what a tool returns as its
 * `structuredContent`; it never carries an account, a contract or worker address, a nullifier, a passport binding or
 * a KYC status (decision 0106 rules 3 and 11), which `findIdentifier` checks.
 *
 * Pure: no React, no React Native. The views are `@cofferdam/cards`'.
 */

/** The launch languages (decision 0046). */
export type CardLocale = 'en-US' | 'pt-BR' | 'es-MX';
export const CARD_LOCALES: readonly CardLocale[] = ['en-US', 'pt-BR', 'es-MX'];

/** Every card document names its card and version. */
export interface CardDoc {
  card: string;
  v: number;
}

/** A card's pure half: its name and version, its reader and its text form. */
export interface CardDefinition<D extends CardDoc> {
  card: D['card'];
  v: D['v'];
  /** The document from untrusted input (a tool result, a stored message), or null when it is not one. */
  read(value: unknown): D | null;
  /** The card as lines of text, in the host's language: what a host with no cards shows. */
  text(doc: D, locale: CardLocale): string[];
}

// The one identifier scan (`identifiers.ts`), which the plane's gateway and Code Mode run too (decision 0134 rule 2).
import { DECIMAL_IDENTIFIER, HEX_IDENTIFIER } from '../identifiers.ts';

export { DECIMAL_IDENTIFIER, findIdentifier, HEX_IDENTIFIER } from '../identifiers.ts';

// Readers' helpers: each keeps a value only when it has exactly the shape the document names.

export const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A short single-line string: no control, bidi or zero-width characters, at most `max` characters. */
export function readLine(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > max || HEX_IDENTIFIER.test(s) || DECIMAL_IDENTIFIER.test(s)) return null;
  return s;
}

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** `YYYY-MM-DD`, a real calendar date. */
export function readDate(v: unknown): string | null {
  if (typeof v !== 'string' || !LOCAL_DATE.test(v)) return null;
  return civil(v) ? v : null;
}

/** `YYYY-MM-DDTHH:MM`, a real calendar date and clock time. */
export function readDateTime(v: unknown): string | null {
  if (typeof v !== 'string' || !LOCAL_DATE_TIME.test(v)) return null;
  const [d, t] = v.split('T') as [string, string];
  const [h, m] = t.split(':').map(Number) as [number, number];
  return civil(d) && h < 24 && m < 60 ? v : null;
}

export function readOneOf<T extends string>(v: unknown, options: readonly T[]): T | null {
  return typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : null;
}

function civil(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

const HOST_NAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/;

/** A public host name, lower case, with a dotted name and an alphabetic top label (so never an IP literal); else null. */
export function readHost(v: unknown): string | null {
  return typeof v === 'string' && HOST_NAME.test(v) ? v : null;
}

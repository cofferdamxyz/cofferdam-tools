// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `web_sources` card, v1 (workspace decision 0135 rule 9; 0136 C4.5; contract 1.1.0): where a bot's answer came
 * from on the web, as chips. Hosts and titles only, the titles redacted by the plane before they reach a card; never a
 * URL path, a query, a page body or anything typed. A chip only opens the site, never acts (decision 0024).
 *
 *   { card: 'web_sources', v: 1, sources: [{ host, title }] }
 *
 * The reader keeps at most `WEB_SOURCES_MAX` sources, drops an off-shape one or a repeat, and refuses a card with none.
 * Pure.
 */
import { findIdentifier, isRecord, readHost, readLine, type CardDefinition, type CardLocale } from './contract.ts';
import { cardText } from './strings.ts';

export const WEB_SOURCES_MAX = 8;
export const WEB_SOURCE_TITLE_MAX = 120;

export interface WebSource {
  host: string;
  /** The page's title, redacted, or null. */
  title: string | null;
}

export interface WebSourcesCardDoc {
  card: 'web_sources';
  v: 1;
  sources: WebSource[];
}

export function readWebSourcesCard(value: unknown): WebSourcesCardDoc | null {
  if (!isRecord(value) || value.card !== 'web_sources' || value.v !== 1 || !Array.isArray(value.sources)) return null;
  const seen = new Set<string>();
  const sources: WebSource[] = [];
  for (const s of value.sources) {
    if (!isRecord(s)) continue;
    const host = readHost(s.host);
    if (!host) continue;
    const title = s.title === null || s.title === undefined ? null : readLine(s.title, WEB_SOURCE_TITLE_MAX);
    if (s.title !== null && s.title !== undefined && title === null) continue;
    if (findIdentifier({ host, title })) continue;
    const key = `${host}\n${title ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ host, title });
    if (sources.length === WEB_SOURCES_MAX) break;
  }
  return sources.length ? { card: 'web_sources', v: 1, sources } : null;
}

export function webSourcesText(doc: WebSourcesCardDoc, locale: CardLocale): string[] {
  return [cardText(locale, 'webSources.title'), ...doc.sources.map((s) => (s.title ? `${s.host} · ${s.title}` : s.host))];
}

/**
 * The inline citation a reply writes after a sentence that used a page (the founder, 2026-12-15): `[[cite:host]]`.
 * A host draws it as a chip with the site's favicon that opens the site, and only for a host the reply's own
 * `web_sources` cards hold, so an invented citation draws as nothing. Anything that reads a reply as plain text
 * (a preview, speech, a host without chips) drops the markers with `stripCites`.
 */
export const CITE_MARKER = /\[\[cite:([A-Za-z0-9.-]{1,253})\]\]/g;

/** The reply's text with every citation marker gone and the space before it folded. Pure. */
export function stripCites(text: string): string {
  return text.replace(/[ \t]*\[\[cite:[A-Za-z0-9.-]{1,253}\]\]/g, '');
}

/** Every host the given cards' `web_sources` documents hold, in order, once each. */
export function sourceHostsOf(cards: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const c of cards) {
    const doc = readWebSourcesCard(c);
    if (!doc) continue;
    for (const s of doc.sources) if (!out.includes(s.host)) out.push(s.host);
  }
  return out;
}

export const webSourcesCard: CardDefinition<WebSourcesCardDoc> = { card: 'web_sources', v: 1, read: readWebSourcesCard, text: webSourcesText };

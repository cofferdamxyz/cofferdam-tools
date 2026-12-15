// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// The cards contract 1.1.0 adds (workspace decisions 0135 rule 9 and 0136 rule 2, C6): `x402_payment@1`,
// `x402_receipt@1` and `web_sources@1`. Synthetic documents only.
import { describe, expect, it } from 'vitest';

import { CARD_LOCALES } from '../src/cards/contract.ts';
import { cardLines, cardToKeep, resolveCard } from '../src/cards/registry.ts';
import { readWebSourcesCard, webSourcesText, WEB_SOURCES_MAX } from '../src/cards/webSources.ts';
import {
  readX402PaymentCard,
  readX402ReceiptCard,
  UNFAMILIAR_PAYEE,
  usdcMicros,
  X402_DEFAULT_LIMITS,
  X402_REF_TTL_DAYS,
  x402PaymentExpired,
  x402PaymentNotes,
  x402PaymentText,
  x402ReceiptText,
} from '../src/cards/x402.ts';
import { findIdentifier } from '../src/identifiers.ts';

const PAYMENT = {
  card: 'x402_payment',
  v: 1,
  agentId: 'a1',
  ref: 'pay_Ab12Cd34',
  task: 'Find the cheapest welding course report',
  host: 'reports.example.com',
  foundOn: 'news.example.org',
  payee: 'found',
  amount: '0.50',
  token: 'USDC',
  network: 'eip155:84532',
  left: { today: '9.50', week: '49.50' },
  firstToMerchant: true,
  expiresAt: '2026-12-22T10:00:00.000Z',
};

const RECEIPT = {
  card: 'x402_receipt',
  v: 1,
  agentId: 'a1',
  ref: 'pay_Ab12Cd34',
  host: 'reports.example.com',
  amount: '0.50',
  token: 'USDC',
  network: 'eip155:84532',
  state: 'reported',
  at: '2026-12-15T10:01:00.000Z',
};

describe('the x402_payment card', () => {
  it('reads the plane’s document and says what it is in text, notes and limits included', () => {
    const doc = readX402PaymentCard(PAYMENT)!;
    expect(doc).toEqual(PAYMENT);
    expect(x402PaymentText(doc, 'en-US')).toEqual([
      'Payment: 0.50 USDC to reports.example.com · Base Sepolia (test)',
      'For: Find the cheapest welding course report',
      'Found on: news.example.org',
      'First payment to a site the bot found itself. Check it is one you meant.',
      'First payment to this site: it will see your account and can link your payments to it.',
      'Left today 9.50 USDC · this week 49.50 USDC',
      'Nothing is paid until you approve it on your phone.',
    ]);
    expect(UNFAMILIAR_PAYEE).toBe('warn');
    expect(x402PaymentNotes({ ...doc, payee: 'named', firstToMerchant: false }, 'en-US')).toEqual([]);
    for (const locale of CARD_LOCALES) for (const line of x402PaymentText(doc, locale)) expect(line).not.toMatch(/x402\.|%\{/);
    expect(cardLines(PAYMENT, 'es-MX')[0]).toBe('Pago: 0.50 USDC a reports.example.com · Base Sepolia (prueba)');
    expect(readX402PaymentCard({ ...PAYMENT, foundOn: 'reports.example.com' })!.foundOn).toBeNull();
    expect(readX402PaymentCard({ ...PAYMENT, task: null, foundOn: null })).toMatchObject({ task: null, foundOn: null });
  });

  it('is never drawn for more than is left, for nothing, or with anything off-shape or identifying', () => {
    for (const bad of [
      { amount: '9.51' },
      { amount: '0' },
      { amount: '-1' },
      { amount: '1.0000001' },
      { left: { today: '9.50', week: '0.10' } },
      { left: { today: '9.50' } },
      { token: 'DAI' },
      { network: 'eip155:1' },
      { payee: 'merchant' },
      { host: '127.0.0.1' },
      { host: 'Reports.Example.com' },
      { foundOn: 'not a host' },
      { ref: 'x' },
      { ref: `0x${'a'.repeat(40)}` },
      { task: `pay 0x${'a'.repeat(40)}` },
      { firstToMerchant: 'yes' },
      { expiresAt: 'next week' },
      { v: 2 },
    ]) {
      expect(readX402PaymentCard({ ...PAYMENT, ...bad }), JSON.stringify(bad)).toBeNull();
    }
    expect(readX402PaymentCard({ ...PAYMENT, payTo: `0x${'a'.repeat(40)}` })).not.toHaveProperty('payTo');
    expect(resolveCard({ ...PAYMENT, payTo: `0x${'a'.repeat(40)}` }, 'en-US')).toBeNull();
    // A known card that fails its reader is not kept for a later host either.
    expect(cardToKeep({ ...PAYMENT, amount: '99' })).toBeNull();
  });

  it('expires with its ref, and carries the ruled and proposed limits as constants', () => {
    const doc = readX402PaymentCard(PAYMENT)!;
    expect(x402PaymentExpired(doc, Date.parse('2026-12-22T09:59:59Z'))).toBe(false);
    expect(x402PaymentExpired(doc, Date.parse('2026-12-22T10:00:00Z'))).toBe(true);
    expect(X402_DEFAULT_LIMITS).toEqual({ botDaily: '10', botWeekly: '50', accountDaily: '20', accountWeekly: '100' });
    expect(X402_REF_TTL_DAYS).toBe(7);
    expect(usdcMicros('0.5')).toBe(500_000);
    expect(usdcMicros('10')).toBe(10_000_000);
    expect(usdcMicros('01')).toBeNull();
  });
});

describe('the x402_receipt card', () => {
  it('says reported until settled on chain, and that x402 payments are final', () => {
    const doc = readX402ReceiptCard(RECEIPT)!;
    expect(x402ReceiptText(doc, 'en-US')).toEqual([
      'Paid: 0.50 USDC to reports.example.com · Base Sepolia (test)',
      'Reported by the site; not yet seen on Base.',
      'x402 payments are final: Cofferdam has no refunds or disputes for them.',
    ]);
    expect(x402ReceiptText({ ...doc, state: 'settled' }, 'pt-BR')[1]).toBe('Liquidado na Base.');
    expect(readX402ReceiptCard({ ...RECEIPT, state: 'refunded' })).toBeNull();
    expect(readX402ReceiptCard({ ...RECEIPT, tx: `0x${'d'.repeat(64)}` })).not.toHaveProperty('tx');
    expect(resolveCard({ ...RECEIPT, tx: `0x${'d'.repeat(64)}` }, 'en-US')).toBeNull();
    expect(resolveCard(RECEIPT, 'en-US')).toMatchObject({ kind: 'card', doc: { card: 'x402_receipt' } });
  });
});

describe('the web_sources card', () => {
  it('keeps hosts and titles only, drops repeats and off-shape sources, and refuses a card with none', () => {
    const doc = readWebSourcesCard({
      card: 'web_sources',
      v: 1,
      sources: [
        { host: 'example.com', title: 'Welding courses' },
        { host: 'example.com', title: 'Welding courses' },
        { host: 'docs.example.org', title: null },
        { host: 'https://example.com/x', title: 'a URL, not a host' },
        { host: '10.0.0.1', title: 'an IP' },
        { host: 'evil.example', title: `0x${'e'.repeat(40)}` },
        { host: 'quiet.example', path: '/secret' },
      ],
    })!;
    expect(doc.sources).toEqual([
      { host: 'example.com', title: 'Welding courses' },
      { host: 'docs.example.org', title: null },
      { host: 'quiet.example', title: null },
    ]);
    expect(webSourcesText(doc, 'en-US')).toEqual(['Sources', 'example.com · Welding courses', 'docs.example.org', 'quiet.example']);
    expect(webSourcesText(doc, 'pt-BR')[0]).toBe('Fontes');
    expect(readWebSourcesCard({ card: 'web_sources', v: 1, sources: [] })).toBeNull();
    const many = readWebSourcesCard({ card: 'web_sources', v: 1, sources: Array.from({ length: 12 }, (_, i) => ({ host: `s${i}.example.com`, title: null })) })!;
    expect(many.sources).toHaveLength(WEB_SOURCES_MAX);
    expect(findIdentifier(many)).toBeNull();
  });
});

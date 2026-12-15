// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { agentRunIsShort, agentRunStatusLine, agentRunText, agentRunWhen, readAgentRunCard, AGENT_RUN_REASONS, AGENT_RUN_STATUSES } from '../src/cards/agentRun.ts';
import { CARD_LOCALES } from '../src/cards/contract.ts';
import { cardLines, cardToKeep, resolveCard } from '../src/cards/registry.ts';

// As cofferdam-api's `buildRunCard` writes it.
const RUN = {
  card: 'agent_run',
  v: 1,
  agentId: 'a1',
  title: 'Jobs',
  lines: ['Two new welding jobs near Porto.'],
  status: 'needs_you',
  needsYou: true,
  reason: 'write_wanted',
  asks: [{ tool: 'draft_job', title: 'Draft a job' }],
  cards: [{ card: 'hand_off', v: 1 }, { nope: 1 }],
  trigger: 'routine',
  at: '2026-12-14T14:00:00.000Z',
};

describe('the agent_run card', () => {
  it('reads the plane’s document and words its status in every language', () => {
    const doc = readAgentRunCard(RUN)!;
    expect(doc).toMatchObject({ status: 'needs_you', needsYou: true, reason: 'write_wanted', cards: [{ card: 'hand_off', v: 1 }] });
    expect(agentRunStatusLine(doc, 'en-US')).toBe('Needs you: it wanted to change something. Nothing was done.');
    expect(agentRunStatusLine(readAgentRunCard({ ...RUN, status: 'done', reason: null })!, 'pt-BR')).toBe('Pronto');
    for (const locale of CARD_LOCALES) {
      for (const reason of AGENT_RUN_REASONS) expect(agentRunStatusLine({ ...doc, reason }, locale)).not.toMatch(/agentRun\./);
    }
    expect(readAgentRunCard(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it("keeps the plane's statuses and reasons (cofferdam-api src/services/agents/card.ts), busy included", () => {
    expect([...AGENT_RUN_STATUSES]).toEqual(['done', 'needs_you', 'failed', 'skipped', 'cant_do', 'nothing_new', 'tool_failed']);
    expect([...AGENT_RUN_REASONS].sort()).toEqual(
      ['step_cap', 'write_wanted', 'model_failed', 'tool_failed', 'fair_use_cap', 'ai_budget_reached', 'missed', 'unreadable', 'busy', 'login_wanted', 'payment_wanted', 'browse_blocked', 'cancelled'].sort(),
    );
    const busy = readAgentRunCard({ ...RUN, status: 'skipped', reason: 'busy', trigger: 'routine', asks: [] })!;
    expect(busy.reason).toBe('busy');
    expect(agentRunStatusLine(busy, 'en-US')).toBe('Skipped: a run you started was still going.');
    expect(agentRunStatusLine(busy, 'pt-BR')).toMatch(/^Pulado: /);
    expect(agentRunStatusLine(busy, 'es-MX')).toMatch(/^Omitido: /);
  });

  it('refuses anything off-shape rather than drawing half a card', () => {
    expect(readAgentRunCard(null)).toBeNull();
    expect(readAgentRunCard({ ...RUN, v: 2 })).toBeNull();
    expect(readAgentRunCard({ ...RUN, status: 'great' })).toBeNull();
    expect(readAgentRunCard({ ...RUN, trigger: 'cron' })).toBeNull();
    expect(readAgentRunCard({ ...RUN, at: 'yesterday' })).toBeNull();
    expect(readAgentRunCard({ ...RUN, lines: 'x' })).toBeNull();
    expect(readAgentRunCard({ ...RUN, title: '' })).toBeNull();
    expect(readAgentRunCard({ ...RUN, reason: 'whatever' })!.reason).toBeNull();
    // needsYou follows the status, never the sender's flag.
    expect(readAgentRunCard({ ...RUN, status: 'done', needsYou: true })!.needsYou).toBe(false);
  });

  it('drops a line, an ask or a tool card that carries an address or a nullifier, and never nests a run', () => {
    const hex = `0x${'a'.repeat(40)}`;
    const doc = readAgentRunCard({
      ...RUN,
      lines: ['ok', `sent to ${hex}`, 'n '.concat('9'.repeat(40))],
      asks: [{ tool: 'send', title: `Pay ${hex}` }, { tool: 'draft_job', title: 'Draft a job' }],
      cards: [{ card: 'hand_off', v: 1, to: hex }, { card: 'agent_run', v: 1 }, { card: 'next_up', v: 1 }],
    })!;
    expect(doc.lines).toEqual(['ok']);
    expect(doc.asks).toEqual([{ tool: 'draft_job', title: 'Draft a job' }]);
    expect(doc.cards).toEqual([{ card: 'next_up', v: 1 }]);
  });

  it('keeps the plane’s caps', () => {
    const doc = readAgentRunCard({ ...RUN, lines: Array.from({ length: 12 }, (_, i) => `line ${i}`), asks: Array.from({ length: 6 }, (_, i) => ({ tool: `t${i}`, title: 'x' })) })!;
    expect(doc.lines).toHaveLength(8);
    expect(doc.asks).toHaveLength(4);
  });

  it('says in text what the card shows, and the registry draws it', () => {
    expect(agentRunText(readAgentRunCard(RUN)!, 'es-MX')).toEqual([
      'Jobs · Te necesita: quería cambiar algo. No se hizo nada.',
      'Two new welding jobs near Porto.',
      'Quería: Draft a job',
      'Rutina',
    ]);
    expect(resolveCard(RUN, 'en-US')).toMatchObject({ kind: 'card', doc: { card: 'agent_run' } });
    expect(cardLines(RUN, 'en-US')[0]).toBe('Jobs · Needs you: it wanted to change something. Nothing was done.');
    expect(cardToKeep({ ...RUN, extra: 1 })).not.toHaveProperty('extra');
  });

  it('says when it ran, short and in the phone\'s hour cycle, the year only when it is not this year', () => {
    const doc = { ...readAgentRunCard(RUN)!, at: '2026-12-14T20:11:00Z' };
    const now = new Date('2026-12-15T09:00:00Z');
    expect(agentRunWhen(doc, 'en-US', 'UTC', { clock24: true, now })).toBe('Mon, Dec 14 · 20:11');
    expect(agentRunWhen(doc, 'en-US', 'UTC', { clock24: false, now })).toMatch(/^Mon, Dec 14 · 8:11\sPM$/);
    expect(agentRunWhen(doc, 'en-US', 'UTC', { clock24: true, now: new Date('2027-01-02T00:00:00Z') })).toBe('Mon, Dec 14, 2026 · 20:11');
    // The zone decides the day and the time.
    expect(agentRunWhen(doc, 'en-US', 'America/Sao_Paulo', { clock24: true, now })).toBe('Mon, Dec 14 · 17:11');
    expect(agentRunWhen(doc, 'pt-BR', 'UTC', { clock24: true, now })).toMatch(/14.*dez.* · 20:11$/);
    // The older call (no options) still words it, in the locale's own cycle.
    expect(agentRunWhen(doc, 'en-US', 'UTC')).toMatch(/Dec 14.* · 8:11\sPM$/);
  });

  it('reads the outcomes v2 adds and words them honestly in every language', () => {
    const cant = readAgentRunCard({ ...RUN, status: 'cant_do', reason: null, asks: [], lines: ['I can read your schedule, jobs and payments.'] })!;
    expect(cant).toMatchObject({ status: 'cant_do', needsYou: false });
    expect(agentRunStatusLine(cant, 'en-US')).toBe("It can't do that yet. Here's what it can do instead.");
    // The status's own sentence wins over a reason the plane also set.
    expect(agentRunStatusLine({ ...cant, reason: 'tool_failed' }, 'en-US')).toMatch(/can't do that/);
    const quiet = readAgentRunCard({ ...RUN, status: 'nothing_new', reason: null, asks: [], lines: [] })!;
    expect(agentRunStatusLine(quiet, 'pt-BR')).toBe('Nada de novo para contar.');
    const broke = readAgentRunCard({ ...RUN, status: 'tool_failed', reason: null })!;
    expect(agentRunStatusLine(broke, 'es-MX')).toMatch(/^No terminó/);
    expect(agentRunIsShort(cant) && agentRunIsShort(quiet) && agentRunIsShort(broke)).toBe(true);
    expect(agentRunIsShort(readAgentRunCard({ ...RUN, status: 'done', reason: null })!)).toBe(false);
    for (const locale of CARD_LOCALES) {
      for (const status of AGENT_RUN_STATUSES) {
        expect(agentRunStatusLine({ ...cant, status, reason: null }, locale)).not.toMatch(/agentRun\./);
      }
    }
  });

  it('keeps the answer when one line carries an identifier: the line goes, not the card', () => {
    const doc = readAgentRunCard({ ...RUN, status: 'done', reason: null, lines: ['You received 120 USDC this week.', `from 0x${'b'.repeat(40)}`] })!;
    expect(doc.lines).toEqual(['You received 120 USDC this week.']);
  });

  it('reads what contract 1.1.0 adds: the browsing reasons, the resume trigger and an ask\'s ref', () => {
    const paid = readAgentRunCard({
      ...RUN,
      reason: 'payment_wanted',
      trigger: 'resume',
      asks: [{ tool: 'browse', title: 'Pay 0.50 USDC to example.com', ref: 'pay_Ab12Cd34' }],
    })!;
    expect(paid).toMatchObject({ reason: 'payment_wanted', trigger: 'resume', asks: [{ tool: 'browse', ref: 'pay_Ab12Cd34' }] });
    expect(agentRunStatusLine(paid, 'en-US')).toBe('Needs you: a payment is waiting for your approval. Nothing was paid.');
    expect(agentRunText(paid, 'pt-BR').at(-1)).toBe('Retomado');
    for (const reason of ['login_wanted', 'browse_blocked', 'cancelled'] as const) {
      for (const locale of CARD_LOCALES) expect(agentRunStatusLine({ ...paid, reason }, locale)).not.toMatch(/agentRun\./);
    }
    // An ask whose ref is off-shape is dropped whole; one without a ref is kept as before.
    const mixed = readAgentRunCard({
      ...RUN,
      asks: [
        { tool: 'browse', title: 'Pay', ref: 'short' },
        { tool: 'browse', title: 'Pay', ref: `0x${'c'.repeat(40)}` },
        { tool: 'browse', title: 'Pay', ref: 42 },
        { tool: 'draft_job', title: 'Draft a job' },
      ],
    })!;
    expect(mixed.asks).toEqual([{ tool: 'draft_job', title: 'Draft a job' }]);
    expect(readAgentRunCard({ ...RUN, trigger: 'resumed' })).toBeNull();
  });
});

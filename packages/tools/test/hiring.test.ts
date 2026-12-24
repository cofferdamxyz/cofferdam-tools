// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import {
  coinOfRegion,
  draftJob,
  draftVersionOf,
  gapsOf,
  hiringDraftFingerprint,
  nextHiringStep,
  nextHiringStepForDraft,
  toolDefs,
  violation,
  type HiringEvidence,
  type JobDraftCard,
} from '../src/index.ts';
import { OUTPUTS } from './fixtures.ts';

const kitchenSink = OUTPUTS.draft_job![0] as unknown as JobDraftCard;

function signedInDraft(): JobDraftCard {
  const draft = structuredClone(kitchenSink);
  draft.count.state = 'not_counted';
  return draft;
}

describe('the hiring planner', () => {
  it('asks for scope before the start, even if the read contains only whitespace', () => {
    const draft = structuredClone(kitchenSink);
    draft.read.task = ' ';
    draft.settings.start = null;
    draft.gaps = ['start'];
    expect(nextHiringStep(draft)).toBe('ask_scope');
  });

  it('asks for a time when tomorrow has only a date', () => {
    const draft = signedInDraft();
    draft.settings.start = { date: '2026-11-29', time: null, said: 'tomorrow' };
    expect(nextHiringStep(draft)).toBe('ask_start');
    expect(draftJob.text(draft)).toContain('\nWhat time should the work start?\n');
  });

  it.each(['start_soon', 'start_passed'] as const)('asks to change a %s start before correcting pay', (gap) => {
    const draft = signedInDraft();
    draft.settings.amount = 20;
    draft.gaps = ['below_minimum', gap];
    expect(nextHiringStep(draft)).toBe('change_start');
    expect(draftJob.text(draft)).toContain('\nWhat later start works, at least 15 minutes from now?\n');
  });

  it('treats an Instant start tomorrow at 09:00 that was already set to Curated as informational', () => {
    const draft = signedInDraft();
    draft.settings.start = { date: '2026-11-29', time: '09:00', said: 'tomorrow at 09:00' };
    draft.gaps = ['instant_later_day'];
    expect(nextHiringStep(draft)).toBe('research');
    const text = draftJob.text(draft);
    expect(text).toContain('Instant is for jobs that start today, so this one reads Curated.');
    expect(text).not.toContain('?');
  });

  it('asks to switch from unavailable Instant before correcting pay', () => {
    const draft = signedInDraft();
    draft.settings.mode = 'instant';
    draft.settings.instantAllowed = false;
    draft.settings.amount = 20;
    draft.gaps = ['below_minimum', 'instant_unavailable'];
    expect(nextHiringStep(draft)).toBe('change_mode');
    expect(draftJob.text(draft)).toContain('\nWould you like to use Curated instead?\n');
  });

  it.each([['below_minimum', 20], ['above_maximum', 1_000_001]] as const)('asks to correct %s pay before sign-in', (gap, amount) => {
    const draft = structuredClone(kitchenSink);
    draft.settings.amount = amount;
    draft.gaps = [gap];
    expect(nextHiringStep(draft)).toBe('change_amount');
    expect(draftJob.text(draft)).toContain('\nWhat pay works between 50 and 1000000 USDC?\n');
  });

  it('reads a pay in BRS in its own coin, minimum and version, and leaves a draft in USDC at version 1', () => {
    const reais = structuredClone(OUTPUTS.draft_job![2]) as unknown as JobDraftCard;
    expect(violation(draftJob.outputSchema, reais)).toBeNull();
    expect(draftJob.text(reais)).toContain('\nPay: 400 BRS\n');
    expect(draftVersionOf('USDC')).toBe(1);
    expect(draftVersionOf('BRS')).toBe(2);
    expect(gapsOf({ ...reais.settings, amount: 99 })).toEqual(['below_minimum']);
    expect(gapsOf({ ...reais.settings, amount: 99, currency: 'USDC' })).toEqual([]);
    reais.settings.amount = 60;
    reais.gaps = ['below_minimum'];
    expect(draftJob.text(reais)).toContain('\nPay: 60 BRS (under the 100 BRS minimum)\n');
    expect(draftJob.text(reais)).toContain('\nWhat pay works between 100 and 1000000 BRS?\n');
    expect(violation(draftJob.outputSchema, { ...reais, settings: { ...reais.settings, currency: 'MXN' } })).not.toBeNull();
  });

  it('gives a pay with no coin its area’s', () => {
    expect(['br', 'br-sp', 'us', 'us-tx', 'mx', 'bra'].map(coinOfRegion)).toEqual(['BRS', 'BRS', 'USDC', 'USDC', 'USDC', 'USDC']);
  });

  it('holds the sign-in gate even when supplied match evidence', () => {
    const draft = structuredClone(kitchenSink);
    expect(nextHiringStep(draft)).toBe('sign_in');
    expect(nextHiringStep(draft, { matches: 'some' })).toBe('sign_in');
  });

  it('distinguishes zero matches, unavailable search, and no search evidence', () => {
    const draft = signedInDraft();
    expect(nextHiringStep(draft, { matches: 'none' })).toBe('ask_continue');
    expect(nextHiringStep(draft, { matches: 'unavailable' })).toBe('retry_search');
    expect(nextHiringStep(draft)).toBe('research');
  });

  it('discards host match and estimate evidence after a draft revision', () => {
    const draft = signedInDraft();
    draft.settings.amount = null;
    draft.gaps = ['amount'];
    const evidence = { fingerprint: hiringDraftFingerprint(draft), value: { matches: 'none' as const, estimate: 'grounded' as const } };
    expect(nextHiringStepForDraft(draft, evidence)).toBe('ask_continue');

    const revised = structuredClone(draft);
    revised.settings.start = { date: '2026-11-29', time: '09:00', said: 'tomorrow at 9' };
    expect(nextHiringStepForDraft(revised, evidence)).toBe('research');
    expect(nextHiringStepForDraft(revised, { fingerprint: hiringDraftFingerprint(revised), value: evidence.value })).toBe('ask_continue');
    revised.settings.amount = 150;
    expect(nextHiringStepForDraft(revised, evidence)).toBe('research');
  });

  it('keeps evidence for an unchanged draft cloned for another host', () => {
    const draft = signedInDraft();
    const evidence = { fingerprint: hiringDraftFingerprint(draft), value: { matches: 'some' as const } };
    const copy = structuredClone(draft);
    expect(hiringDraftFingerprint(copy)).toBe(evidence.fingerprint);
    expect(nextHiringStepForDraft(copy, evidence)).toBe('review_draft');
  });

  it('reviews grounded estimates, asks for budget when unavailable, and researches when absent', () => {
    const draft = signedInDraft();
    draft.read.budgetUsd = null;
    draft.read.missing = ['budget'];
    draft.settings.amount = null;
    draft.gaps = ['amount'];
    expect(nextHiringStep(draft, { matches: 'some', estimate: 'grounded' })).toBe('review_estimate');
    expect(nextHiringStep(draft, { matches: 'some', estimate: 'unavailable' })).toBe('ask_budget');
    expect(nextHiringStep(draft, { matches: 'some' })).toBe('research');
  });

  it('reviews an explicit amount without requiring an estimate', () => {
    const draft = signedInDraft();
    expect(nextHiringStep(draft, { matches: 'some' })).toBe('review_draft');
  });

  it('does not expose host evidence or planner actions as model tool capabilities', () => {
    const modelTool = toolDefs([draftJob])[0]!.function;
    expect(modelTool.parameters).toEqual(draftJob.inputSchema);
    const draft = signedInDraft();
    const input = { description: draft.job.text, area: { region: draft.place.region } };
    const evidence: HiringEvidence = { matches: 'some', estimate: 'grounded' };
    expect(violation(draftJob.inputSchema, input)).toBeNull();
    expect(violation(draftJob.inputSchema, { ...input, evidence })).not.toBeNull();
    expect(violation(draftJob.outputSchema, { ...draft, evidence })).not.toBeNull();
    expect(toolDefs([draftJob]).map((tool) => tool.function.name)).toEqual(['draft_job']);
    expect(draftJob.text(draft)).toContain('Workers are not counted yet.');
    expect(draftJob.text(draft)).not.toMatch(/review_draft|review_estimate|ask_continue|retry_search/);
  });

  it('adds one default question before the funding line without changing the draft', () => {
    const draft = signedInDraft();
    draft.read.task = null;
    draft.settings.start = null;
    draft.settings.amount = null;
    draft.gaps = ['amount', 'start'];
    const before = structuredClone(draft);
    expect(nextHiringStep(draft, { matches: 'some', estimate: 'grounded' })).toBe('ask_scope');
    const lines = draftJob.text(draft).split('\n');
    expect(lines.filter((line) => line.endsWith('?'))).toEqual(['What work needs doing?']);
    expect(lines.slice(-2)).toEqual([
      'What work needs doing?',
      'The hirer funds the job in the Cofferdam app; nothing is posted or paid from here.',
    ]);
    expect(draft).toEqual(before);
  });
});

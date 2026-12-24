// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `draft_job`'s spec: the plane's reading of a job from the hirer's words and a coarse area (build plan B3; decision
 * 0085 phase 1; the job card's contract, `job_draft`). Its executor (the plan, the safety checks, the registry's
 * tokens) stays on the plane; here are the document it answers, its schemas, the funding and time gaps, which are
 * pure, and its text form.
 *
 * The input has no address field. The description tells the agent to leave the street address out, and the plane
 * refuses words that look like one (`identifiers.ts` `streetAddress`). Instant is today only: an Instant start on
 * another day reads Curated with the gap `instant_later_day`; with `now` (the area's wall clock) a start under 15
 * minutes ahead is `start_soon` and one already past `start_passed`.
 *
 * The pay is in USDC or BRS (contract 1.3.0): the coin the words name, else the area's (`coinOfRegion`). A draft in USDC
 * is `job_draft@1`, unchanged. One in BRS is `job_draft@2`, the same document, so a host that knows version 1 alone never
 * reads reais as dollars (`draftVersionOf`).
 */

import { ISO_DAY, JOB_COINS, MIN_PAY, REGION, type JobCoin } from '../constants.ts';
import { sha256Hex, stableJson } from '../hash.ts';
import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';

/** The app's ceiling on a job's pay, in whole units of either coin (the job card's `settings.maximum`). */
export const MAX_AMOUNT_USD = 1_000_000;
/** Curated's default shortlist (decision 0064). */
export const CURATED_SHORTLIST = 5;
export const AREA_LABEL_MAX = 60;
export const DESCRIPTION_MAX = 1_000;
/**
 * Instant is today only (`cofferdam-app` `src/lib/work/terms.ts` `INSTANT_SAME_DAY_ONLY`, 2026-12-14): an Instant
 * draft whose start is on another day reads Curated, as the app's card does (`withDayRule`).
 */
export const INSTANT_SAME_DAY_ONLY = true;
/** The least time between now and the start (the app's `MIN_START_LEAD_MS`): an offer stands 15 minutes. */
export const MIN_START_LEAD_MS = 15 * 60_000;
/** A wall-clock time, `HH:mm`. */
export const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export type JobMode = 'instant' | 'curated';
export type Gap =
  | 'amount'
  | 'below_minimum'
  | 'above_maximum'
  | 'instant_unavailable'
  | 'start'
  /** The hirer chose Instant for a start on another day: the draft reads Curated (the app's `instant_later_day`). */
  | 'instant_later_day'
  /** The start is less than `MIN_START_LEAD_MS` ahead (the app's `start_soon`). */
  | 'start_soon'
  /** The start has passed (the job card's `start_passed`). */
  | 'start_passed';

export const GAPS: readonly Gap[] = ['amount', 'below_minimum', 'above_maximum', 'instant_unavailable', 'start', 'instant_later_day', 'start_soon', 'start_passed'];

export interface DraftJobInput {
  description: string;
  area: { region: string; label?: string };
  language?: 'en' | 'pt' | 'es';
  today?: string;
  /** The time it is now where the job is, `HH:mm`, read with `today` for the start's lead. */
  now?: string;
  /** `amount` is in `currency`; with no `currency` it is in the coin the words name, else USDC. */
  settings?: { amount?: number; currency?: JobCoin; mode?: JobMode };
}

/** The job card's document (`docs/architecture/job-card.md`, The document) as the tool answers it. */
export interface JobDraftCard {
  card: 'job_draft';
  /** 1 for a pay in USDC, 2 for one in BRS (`draftVersionOf`). */
  v: 1 | 2;
  job: { text: string; shortened: false };
  read: {
    task: string | null;
    when: string | null;
    /** The pay the words state in dollars; null for reais, which are in `settings` alone. */
    budgetUsd: number | null;
    credential: string | null;
    language: string | null;
    needs: { token: string; label: string; p: number }[];
    scope: 'on_site' | 'remote';
    missing: ('budget' | 'when')[];
  };
  place: { kind: 'coarse_area' | 'remote'; region: string; label: string | null };
  /** No worker is counted here: anonymously never (0085 phase 1), and signed in by the matching tools later. */
  count: { state: 'after_sign_in' | 'not_counted' };
  settings: {
    amount: number | null;
    currency: JobCoin;
    minimum: number;
    maximum: number;
    mode: JobMode;
    instantAllowed: boolean;
    shortlist: number;
    /** The start the words name, read against `today`; the time zone is the area's, which the agent knows and the plane does not. */
    start: { date: string | null; time: string | null; said: string | null } | null;
    fee: null;
  };
  gaps: Gap[];
  next: { kind: 'not_open'; link: null; expiresAt: null };
  privacy: { gated: 0 };
}

const INPUT: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['description', 'area'],
  properties: {
    description: {
      type: 'string',
      minLength: 1,
      maxLength: DESCRIPTION_MAX,
      description:
        'The job in the hirer’s own words: the work, when, the pay with its currency (US dollars or USDC, reais or BRS; a number alone is reais in Brazil and US dollars elsewhere), any licence or language the worker needs. Leave out the street address, names, phone numbers, emails, links and ID numbers.',
    },
    area: {
      type: 'object',
      additionalProperties: false,
      required: ['region'],
      description: 'Where the job is, coarsely: never a street address or coordinates.',
      properties: {
        region: {
          type: 'string',
          pattern: REGION.source,
          description: 'The country or state code in lower case: "us", "us-tx", "br-sp", "mx".',
        },
        label: {
          type: 'string',
          maxLength: AREA_LABEL_MAX,
          description: 'The area in words as the hirer said it, a city or a neighbourhood ("Austin 78704", "Pinheiros"); never a street address.',
        },
      },
    },
    language: { enum: ['en', 'pt', 'es'], description: 'The description’s language (English when absent).' },
    today: { type: 'string', pattern: ISO_DAY.source, description: 'Today’s date where the job is, YYYY-MM-DD, so "tomorrow" can be read.' },
    now: {
      type: 'string',
      pattern: CLOCK.source,
      description: 'The time it is now where the job is, HH:mm (24-hour), so a start too soon or already past can be named. Give it with today.',
    },
    settings: {
      type: 'object',
      additionalProperties: false,
      description: 'What the hirer already set on an earlier draft of the same job, kept on a refinement.',
      properties: {
        amount: { type: 'integer', minimum: 1, maximum: MAX_AMOUNT_USD, description: 'The pay in whole units of currency.' },
        currency: { enum: JOB_COINS, description: 'The coin of the pay: USDC (US dollars) or BRS (reais). For an amount given without it, the coin the description names, else USDC.' },
        mode: { enum: ['instant', 'curated'], description: 'Instant (the first good match) or Curated (the hirer picks from a shortlist).' },
      },
    },
  },
};

const nullable = (type: 'string' | 'integer'): JsonSchema => ({ type: [type, 'null'] });

export const JOB_DRAFT_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['card', 'v', 'job', 'read', 'place', 'count', 'settings', 'gaps', 'next', 'privacy'],
  properties: {
    card: { const: 'job_draft' },
    v: { enum: [1, 2] },
    job: { type: 'object', additionalProperties: false, required: ['text', 'shortened'], properties: { text: { type: 'string' }, shortened: { const: false } } },
    read: {
      type: 'object',
      additionalProperties: false,
      required: ['task', 'when', 'budgetUsd', 'credential', 'language', 'needs', 'scope', 'missing'],
      properties: {
        task: nullable('string'),
        when: nullable('string'),
        budgetUsd: nullable('integer'),
        credential: nullable('string'),
        language: nullable('string'),
        needs: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['token', 'label', 'p'],
            properties: { token: { type: 'string' }, label: { type: 'string' }, p: { type: 'number', minimum: 0, maximum: 1 } },
          },
        },
        scope: { enum: ['on_site', 'remote'] },
        missing: { type: 'array', items: { enum: ['budget', 'when'] } },
      },
    },
    place: {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'region', 'label'],
      properties: { kind: { enum: ['coarse_area', 'remote'] }, region: { type: 'string' }, label: nullable('string') },
    },
    count: { type: 'object', additionalProperties: false, required: ['state'], properties: { state: { enum: ['after_sign_in', 'not_counted'] } } },
    settings: {
      type: 'object',
      additionalProperties: false,
      required: ['amount', 'currency', 'minimum', 'maximum', 'mode', 'instantAllowed', 'shortlist', 'start', 'fee'],
      properties: {
        amount: nullable('integer'),
        currency: { enum: JOB_COINS },
        minimum: { type: 'integer' },
        maximum: { type: 'integer' },
        mode: { enum: ['instant', 'curated'] },
        instantAllowed: { type: 'boolean' },
        shortlist: { type: 'integer', minimum: 1 },
        start: {
          type: ['object', 'null'],
          additionalProperties: false,
          required: ['date', 'time', 'said'],
          properties: { date: nullable('string'), time: nullable('string'), said: nullable('string') },
        },
        fee: { type: 'null' },
      },
    },
    gaps: { type: 'array', items: { enum: GAPS } },
    next: {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'link', 'expiresAt'],
      properties: { kind: { const: 'not_open' }, link: { type: 'null' }, expiresAt: { type: 'null' } },
    },
    privacy: { type: 'object', additionalProperties: false, required: ['gated'], properties: { gated: { const: 0 } } },
  },
};

/** The document's version for a coin: a host of version 1 knows USDC alone. */
export const draftVersionOf = (currency: JobCoin): JobDraftCard['v'] => (currency === 'USDC' ? 1 : 2);

/** Where the job is, the day and the time it is there, as the agent gave them (the plane knows no zone). */
export interface LocalNow {
  today?: string;
  now?: string;
}

const naiveMs = (date: string, time: string): number => Date.parse(`${date}T${time}:00Z`);

/**
 * The start's time gaps against the area's own day and clock, mirroring the app (`components/chat/hire/time.ts`
 * `withDayRule` and `timeGaps`, `lib/work/hireFlow.ts`): an Instant start on another day than `today`, and a start
 * less than 15 minutes ahead or already past. A start with a time and no day is today's. Nothing is judged without
 * `today`, and the lead not without `now` and the start's time.
 */
export function timeGapsOf(s: Pick<JobDraftCard['settings'], 'mode' | 'start'>, local: LocalNow): Gap[] {
  const gaps: Gap[] = [];
  const today = local.today && ISO_DAY.test(local.today) ? local.today : null;
  if (!today || !s.start) return gaps;
  if (INSTANT_SAME_DAY_ONLY && s.mode === 'instant' && s.start.date != null && s.start.date !== today) gaps.push('instant_later_day');
  if (local.now && CLOCK.test(local.now) && s.start.time != null && CLOCK.test(s.start.time)) {
    const lead = naiveMs(s.start.date ?? today, s.start.time) - naiveMs(today, local.now);
    if (Number.isFinite(lead)) {
      if (lead <= 0) gaps.push('start_passed');
      else if (lead < MIN_START_LEAD_MS) gaps.push('start_soon');
    }
  }
  return gaps;
}

/** The funding gaps in the card's order (the job card's `gaps`), the time's last. */
export function gapsOf(s: Pick<JobDraftCard['settings'], 'amount' | 'mode' | 'instantAllowed' | 'start'> & { currency?: JobCoin }, local: LocalNow = {}, laterDay = false): Gap[] {
  const gaps: Gap[] = [];
  if (s.amount == null) gaps.push('amount');
  else if (s.amount < MIN_PAY[s.currency ?? 'USDC']) gaps.push('below_minimum');
  else if (s.amount > MAX_AMOUNT_USD) gaps.push('above_maximum');
  if (s.mode === 'instant' && !s.instantAllowed) gaps.push('instant_unavailable');
  if (!s.start || (s.start.date == null && s.start.time == null)) gaps.push('start');
  if (laterDay) gaps.push('instant_later_day');
  for (const g of timeGapsOf(s, local)) if (g !== 'instant_later_day') gaps.push(g);
  return gaps;
}

/** One question at a time. A host supplies evidence for this draft, never model guesses. */
export interface HiringEvidence {
  matches?: 'none' | 'some' | 'unavailable';
  estimate?: 'grounded' | 'unavailable';
}

/** A host-only evidence snapshot; never accept this structure from a model tool argument. */
export interface HiringEvidenceForDraft {
  fingerprint: string;
  value: HiringEvidence;
}

/** Binds research to the draft's work, area, timing, pay and sign-in state, not its display or next-action fields. */
export function hiringDraftFingerprint(card: JobDraftCard): string {
  return sha256Hex(stableJson({
    v: card.v,
    job: card.job,
    read: card.read,
    place: card.place,
    count: card.count,
    settings: card.settings,
    gaps: card.gaps,
  }));
}

/** Both chat hosts discard stale evidence rather than using a count or estimate from an earlier draft. */
export function nextHiringStepForDraft(card: JobDraftCard, evidence?: HiringEvidenceForDraft) {
  return nextHiringStep(card, evidence?.fingerprint === hiringDraftFingerprint(card) ? evidence.value : {});
}

export function nextHiringStep(card: JobDraftCard, evidence: HiringEvidence = {}) {
  if (!card.read.task?.trim()) return 'ask_scope';
  if (card.gaps.includes('start_passed') || card.gaps.includes('start_soon')) return 'change_start';
  if (card.gaps.includes('start') || !card.settings.start?.time) return 'ask_start';
  if (card.gaps.includes('instant_unavailable')) return 'change_mode';
  if (card.gaps.includes('below_minimum') || card.gaps.includes('above_maximum')) return 'change_amount';
  if (card.count.state === 'after_sign_in') return 'sign_in';
  if (evidence.matches === 'none') return 'ask_continue';
  if (evidence.matches === 'unavailable') return 'retry_search';
  if (!evidence.matches) return 'research';
  if (card.settings.amount == null) {
    if (!evidence.estimate) return 'research';
    return evidence.estimate === 'grounded' ? 'review_estimate' : 'ask_budget';
  }
  return 'review_draft';
}

/** The card's text form, one line per section, for hosts that draw no cards. */
export function jobDraftText(card: JobDraftCard): string {
  const r = card.read;
  const s = card.settings;
  const lines = [`Job: ${r.task ?? card.job.text}`];
  lines.push(card.place.kind === 'remote' ? 'Remote' : `Around ${card.place.label ?? card.place.region}`);
  if (r.needs.length) lines.push(`Looks for: ${r.needs.map((n) => n.label).join(', ')}`);
  if (r.credential) lines.push(`Must hold: ${r.credential}`);
  if (r.language) lines.push(`Must speak: ${r.language}`);
  lines.push(s.amount != null ? `Pay: ${s.amount} ${s.currency}${s.amount < s.minimum ? ` (under the ${s.minimum} ${s.currency} minimum)` : ''}` : 'Pay: not set');
  const soon = card.gaps.includes('start_passed') ? ' (already past)' : card.gaps.includes('start_soon') ? ' (less than 15 minutes from now)' : '';
  lines.push(`Start: ${s.start?.said ?? 'not set'}${soon}`);
  if (card.gaps.includes('instant_later_day')) lines.push('Instant is for jobs that start today, so this one reads Curated.');
  lines.push(`How the worker is chosen: ${s.mode === 'instant' ? 'Instant, the first good match' : `Curated, from a shortlist of ${s.shortlist}`}${s.instantAllowed ? '' : ' (Instant is not open for this job)'}`);
  lines.push(card.count.state === 'after_sign_in' ? 'Sign in at id.cofferdam.xyz to see how many workers could take it.' : 'Workers are not counted yet.');
  switch (nextHiringStep(card)) {
    case 'ask_scope': lines.push('What work needs doing?'); break;
    case 'ask_start': lines.push('What time should the work start?'); break;
    case 'change_start': lines.push('What later start works, at least 15 minutes from now?'); break;
    case 'change_mode': lines.push('Would you like to use Curated instead?'); break;
    case 'change_amount': lines.push(`What pay works between ${s.minimum} and ${s.maximum} ${s.currency}?`); break;
  }
  lines.push('The hirer funds the job in the Cofferdam app; nothing is posted or paid from here.');
  return lines.join('\n');
}

export const draftJob: ToolSpec<DraftJobInput, JobDraftCard> = {
  name: 'draft_job',
  title: 'Draft a job',
  description:
    'Reads a job from the hirer’s words and a coarse area into a job draft: the work, the skills and licence it needs, the pay, the start, and whether it can be Instant. Give the area as a region code and, if the hirer named one, a city or neighbourhood; leave the street address out, with names, contacts and ID numbers. It never posts the job, never contacts or counts workers, never keeps the words, and never funds anything: the hirer funds the job in the Cofferdam app.',
  mark: 'draft',
  budget: 'model',
  // The newest version it answers: a draft in USDC is still version 1.
  card: 'job_draft@2',
  audience: 'anonymous',
  needsOwner: false,
  inputSchema: INPUT,
  outputSchema: JOB_DRAFT_SCHEMA,
  text: jobDraftText,
};

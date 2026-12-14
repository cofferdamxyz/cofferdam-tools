// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The ledger tools' specs: `get_unlocks`, `get_plan` and `get_usage` (build plan B3; decision 0106 rules 11, 12 and
 * 16). Their reader (`LedgerReader`, one company at a time) and executors stay on the plane, which answers `not_built`
 * until the unlock ledger is wired.
 *
 * What the three never answer: an address, a treasury figure, tokens of AI use (a company sees a percentage), another
 * company's figures.
 */

import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';

export type PlanName = 'free' | 'team' | 'enterprise';
export type MarketCurrency = 'USD' | 'BRL' | 'MXN';

/** What `get_unlocks` answers: the company's balance by source, in the order they are spent (0103 rule 6). */
export interface UnlockBalance {
  card: 'unlock_balance';
  v: 1;
  /** Unlocks the company can spend now. */
  available: number;
  /** The one-time grant of 5 (0103), what is left of it. */
  grant: number;
  /** This month's plan unlocks (Team: 5, rolled over once, spent first). */
  plan: { included: number; left: number; rolledOver: number; expiresOn: string | null };
  /** Bought packs, spent by earliest expiry; `YYYY-MM-DD`. */
  packs: { left: number; expiresOn: string }[];
  /** How many unlocks the company spent this month. */
  spentThisMonth: number;
}

/** What `get_plan` answers. */
export interface PlanView {
  card: 'plan_usage';
  v: 1;
  plan: PlanName;
  /** The price the company pays, its launch price kept (0106 rule 16); null on Free and Enterprise. */
  price: { amount: number; currency: MarketCurrency; interval: 'month' | 'year' } | null;
  limits: { members: number | null; unlocksPerMonth: number; aiCreditsPerMonth: number };
  renewsOn: string | null;
}

/** What `get_usage` answers: AI use as a share of the month's credits, never tokens (0106 rule 12). */
export interface UsageView {
  card: 'plan_usage';
  v: 1;
  month: string;
  /** 0 to 100 and over for Enterprise overage. */
  aiUsedPercent: number;
  /** True once the limit stopped model work this month (Free and Team). */
  stopped: boolean;
  resetsOn: string;
}

const DAY = '^\\d{4}-\\d{2}-\\d{2}$';
const count: JsonSchema = { type: 'integer', minimum: 0 };
const day: JsonSchema = { type: 'string', pattern: DAY };

export const UNLOCK_BALANCE_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['card', 'v', 'available', 'grant', 'plan', 'packs', 'spentThisMonth'],
  properties: {
    card: { const: 'unlock_balance' },
    v: { const: 1 },
    available: count,
    grant: count,
    plan: {
      type: 'object',
      additionalProperties: false,
      required: ['included', 'left', 'rolledOver', 'expiresOn'],
      properties: { included: count, left: count, rolledOver: count, expiresOn: { type: ['string', 'null'], pattern: DAY } },
    },
    packs: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['left', 'expiresOn'], properties: { left: count, expiresOn: day } },
    },
    spentThisMonth: count,
  },
};

export const PLAN_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['card', 'v', 'plan', 'price', 'limits', 'renewsOn'],
  properties: {
    card: { const: 'plan_usage' },
    v: { const: 1 },
    plan: { enum: ['free', 'team', 'enterprise'] },
    price: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: ['amount', 'currency', 'interval'],
      properties: { amount: { type: 'number', minimum: 0 }, currency: { enum: ['USD', 'BRL', 'MXN'] }, interval: { enum: ['month', 'year'] } },
    },
    limits: {
      type: 'object',
      additionalProperties: false,
      required: ['members', 'unlocksPerMonth', 'aiCreditsPerMonth'],
      properties: { members: { type: ['integer', 'null'], minimum: 1 }, unlocksPerMonth: count, aiCreditsPerMonth: count },
    },
    renewsOn: { type: ['string', 'null'], pattern: DAY },
  },
};

export const USAGE_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['card', 'v', 'month', 'aiUsedPercent', 'stopped', 'resetsOn'],
  properties: {
    card: { const: 'plan_usage' },
    v: { const: 1 },
    month: { type: 'string', pattern: '^\\d{4}-\\d{2}$' },
    aiUsedPercent: { type: 'number', minimum: 0 },
    stopped: { type: 'boolean' },
    resetsOn: day,
  },
};

const NO_INPUT: JsonSchema = { type: 'object', additionalProperties: false, properties: {} };

const NEVER =
  'It never shows an address, a treasury balance, another company or a person; it never spends, buys or changes anything: buying unlocks and changing the plan happen in the console, by a person.';

export const getUnlocks: ToolSpec<Record<string, never>, UnlockBalance> = {
  name: 'get_unlocks',
  title: 'Unlock balance',
  description: `The company's unlock balance: what it can spend now, the one-time grant, this month's plan unlocks and bought packs with their expiry, and how many were spent this month. ${NEVER}`,
  mark: 'read',
  budget: 'none',
  card: 'unlock_balance@1',
  audience: 'company',
  inputSchema: NO_INPUT,
  outputSchema: UNLOCK_BALANCE_SCHEMA,
  needsOwner: false,
  text: (b) => `${b.available} unlocks available (grant ${b.grant}, plan ${b.plan.left} of ${b.plan.included}, packs ${b.packs.reduce((n, p) => n + p.left, 0)}).`,
};

export const getPlan: ToolSpec<Record<string, never>, PlanView> = {
  name: 'get_plan',
  title: 'Plan',
  description: `The company's plan (Free, Team or Enterprise), its price and limits, and when it renews. ${NEVER}`,
  mark: 'read',
  budget: 'none',
  card: 'plan_usage@1',
  audience: 'company',
  inputSchema: NO_INPUT,
  outputSchema: PLAN_SCHEMA,
  needsOwner: false,
  text: (p) => `Plan: ${p.plan}${p.renewsOn ? `, renews on ${p.renewsOn}` : ''}.`,
};

export const getUsage: ToolSpec<Record<string, never>, UsageView> = {
  name: 'get_usage',
  title: 'AI usage',
  description: `How much of this month's AI credit the company has used, as a percentage, and when it resets. ${NEVER} It never reports tokens or what anyone asked.`,
  mark: 'read',
  budget: 'none',
  card: 'plan_usage@1',
  audience: 'company',
  inputSchema: NO_INPUT,
  outputSchema: USAGE_SCHEMA,
  needsOwner: false,
  text: (u) => `${Math.round(u.aiUsedPercent)}% of this month's AI used; resets on ${u.resetsOn}.`,
};

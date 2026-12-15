// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `agent_run` card, v1 (workspace decision 0133 rule 2's card contract; rule 6 (a): a run's output is a card, never
 * an action taken): one run of an agent, as the plane builds it (cofferdam-api `src/services/agents/card.ts`,
 * `buildRunCard`, the one builder; this package only reads and draws it, and the two keep the same shape).
 *
 *   { card: 'agent_run', v: 1, agentId, title, lines[], status, needsYou, reason, asks[], cards[], trigger, at }
 *
 * `status`: `done`, `needs_you` (a write the agent wanted, or its step cap: the person decides), `failed`, `skipped`
 * (a routine run the allowance, the clock or a run already going skipped), `cant_do` (the agent lacks the tool or the permission the
 * instruction needs; its lines say what it can do instead), `nothing_new` (a routine found nothing worth telling) and
 * `tool_failed` (the tools it needed failed, so it has no answer). A refusal is never `done`. `reason` is a fixed code the card words: `step_cap`,
 * `write_wanted`, `model_failed`, `tool_failed`, `fair_use_cap`, `ai_budget_reached`, `missed`, `unreadable`, `busy` (a routine run skipped because a run was already going),
 * and since contract 1.1.0 `login_wanted`, `payment_wanted`, `browse_blocked` and `cancelled` (decision 0136 C7.1). An ask
 * may carry an opaque `ref` and `trigger` may be `resume` (1.1.0).
 * `asks` are the writes the agent wanted and did not make; `cards` the documents of the read tools it called. `at` is
 * an ISO 8601 instant (UTC). Nothing in the card executes (decision 0024).
 *
 * The reader is strict on the head (an off-shape status, trigger, time or list is null, never half a card) and drops
 * any line, ask or tool card that is off-shape or carries an address or a nullifier. Pure.
 */
import { findIdentifier, isRecord, readLine, type CardDefinition, type CardLocale } from './contract.ts';
import { cardText, type CardStringKey } from './strings.ts';

/** The statuses, shared with cofferdam-api `src/services/agents/card.ts` (`RunStatus`). */
export const AGENT_RUN_STATUSES = ['done', 'needs_you', 'failed', 'skipped', 'cant_do', 'nothing_new', 'tool_failed'] as const;
export type AgentRunStatus = (typeof AGENT_RUN_STATUSES)[number];
/** How a run started: Run now, a routine, or `resume` (contract 1.1.0: a run handed a paid response after the person paid, decision 0136 C6.5). */
export const AGENT_RUN_TRIGGERS = ['manual', 'routine', 'resume'] as const;
export type AgentRunTrigger = (typeof AGENT_RUN_TRIGGERS)[number];
export const AGENT_RUN_REASONS = [
  'step_cap',
  'write_wanted',
  'model_failed',
  'tool_failed',
  'fair_use_cap',
  'ai_budget_reached',
  'missed',
  'unreadable',
  /** A routine's run that met a run already going (Run now), recorded skipped. */
  'busy',
  // Contract 1.1.0 (decision 0136 C7.1), append-only:
  /** A browsing run met a sign-in wall: the bot cannot sign in for the person (C3.5). */
  'login_wanted',
  /** A browsing run met an x402 payment that passed the policy: the person approves it on the phone (C6.1). */
  'payment_wanted',
  /** A page was blocked by the privacy checks or the strict gateway's DLP (C4.2). */
  'browse_blocked',
  /** The person stopped the run (C2.4). */
  'cancelled',
] as const;
export type AgentRunReason = (typeof AGENT_RUN_REASONS)[number];

export interface AgentRunAsk {
  tool: string;
  title: string;
  /**
   * The ask's opaque handle (contract 1.1.0, decision 0136 C6.2): set when the executor recorded the ask itself (a
   * payment, a submit), bound on the plane to this bot and run, single use, expiring. The host passes it back to open
   * the ask; it is never a model's and never names an address, a nonce or a signature.
   */
  ref?: string;
}

/** An ask's `ref`: 8 to 64 of `[A-Za-z0-9_-]`, never an identifier. */
export const RUN_ASK_REF = /^[A-Za-z0-9_-]{8,64}$/;

/** The ref when it has the shape, else null. */
export function readRunRef(v: unknown): string | null {
  return typeof v === 'string' && RUN_ASK_REF.test(v) && !findIdentifier(v) ? v : null;
}

export interface AgentRunCardDoc {
  card: 'agent_run';
  v: 1;
  agentId: string;
  title: string;
  lines: string[];
  status: AgentRunStatus;
  needsYou: boolean;
  reason: AgentRunReason | null;
  asks: AgentRunAsk[];
  /** The read tools' own card documents (`{ card, v, … }`), at most four; never another `agent_run`. */
  cards: Record<string, unknown>[];
  trigger: AgentRunTrigger;
  /** ISO 8601, UTC. */
  at: string;
}

/** What the reader keeps: a little above the plane's `RUN_CARD_LIMITS`, so a plane that cuts a line late still reads. */
export const AGENT_RUN_LIMITS = { lines: 8, lineChars: 400, titleChars: 120, asks: 4, cards: 4, idChars: 64 } as const;

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const CARD_NAME = /^[a-z][a-z0-9_]{0,39}$/;

export function readAgentRunCard(value: unknown): AgentRunCardDoc | null {
  if (!isRecord(value) || value.card !== 'agent_run' || value.v !== 1) return null;
  const agentId = readLine(value.agentId, AGENT_RUN_LIMITS.idChars);
  const title = readLine(value.title, AGENT_RUN_LIMITS.titleChars);
  const at = typeof value.at === 'string' && ISO_INSTANT.test(value.at) && !Number.isNaN(Date.parse(value.at)) ? value.at : null;
  if (!agentId || !title || !at) return null;
  if (typeof value.status !== 'string' || !(AGENT_RUN_STATUSES as readonly string[]).includes(value.status)) return null;
  if (typeof value.trigger !== 'string' || !(AGENT_RUN_TRIGGERS as readonly string[]).includes(value.trigger)) return null;
  const trigger = value.trigger as AgentRunTrigger;
  if (!Array.isArray(value.lines) || !Array.isArray(value.asks) || !Array.isArray(value.cards)) return null;
  const status = value.status as AgentRunStatus;
  const lines = value.lines
    .map((l) => readLine(l, AGENT_RUN_LIMITS.lineChars))
    .filter((l): l is string => l !== null)
    .slice(0, AGENT_RUN_LIMITS.lines);
  // An ask whose ref is present but off-shape is dropped whole: opening it could name the wrong payment.
  const asks = value.asks
    .filter(isRecord)
    .map((a) => {
      const ask = { tool: readLine(a.tool, AGENT_RUN_LIMITS.idChars), title: readLine(a.title, AGENT_RUN_LIMITS.titleChars) };
      if (a.ref === undefined) return ask;
      const ref = readRunRef(a.ref);
      return ref ? { ...ask, ref } : { tool: null, title: null };
    })
    .filter((a): a is AgentRunAsk => a.tool !== null && a.title !== null)
    .slice(0, AGENT_RUN_LIMITS.asks);
  const cards = value.cards
    .filter(
      (c): c is Record<string, unknown> =>
        isRecord(c) &&
        typeof c.card === 'string' &&
        CARD_NAME.test(c.card) &&
        c.card !== 'agent_run' &&
        typeof c.v === 'number' &&
        Number.isInteger(c.v) &&
        !findIdentifier(c),
    )
    .slice(0, AGENT_RUN_LIMITS.cards);
  const reason = (AGENT_RUN_REASONS as readonly unknown[]).includes(value.reason) ? (value.reason as AgentRunReason) : null;
  const doc: AgentRunCardDoc = {
    card: 'agent_run',
    v: 1,
    agentId,
    title,
    lines,
    status,
    needsYou: status === 'needs_you',
    reason,
    asks,
    cards,
    trigger,
    at,
  };
  return findIdentifier(doc) ? null : doc;
}

/** The statuses whose own sentence says more than any reason: what it cannot do, that nothing is new. */
const STATUS_FIRST: readonly AgentRunStatus[] = ['cant_do', 'nothing_new'];

/** The run's status line in the locale: the reason's sentence when it stopped short, else the status. */
export function agentRunStatusLine(doc: AgentRunCardDoc, locale: CardLocale): string {
  const key: CardStringKey =
    doc.reason && !STATUS_FIRST.includes(doc.status) ? `agentRun.reason.${doc.reason}` : `agentRun.status.${doc.status}`;
  return cardText(locale, key);
}

/** Whether the run came back without an answer to its instruction (the host may word it more quietly). */
export function agentRunIsShort(doc: AgentRunCardDoc): boolean {
  return doc.status !== 'done' && doc.status !== 'needs_you';
}

/** How the run started, in words: "Routine", "Run now". */
export function agentRunTriggerLabel(doc: AgentRunCardDoc, locale: CardLocale): string {
  return cardText(locale, `agentRun.trigger.${doc.trigger}`);
}

/** How `agentRunWhen` words the time. All optional, so the older call (`doc, locale, timeZone`) keeps working. */
export interface AgentRunWhenOptions {
  /** The phone's hour cycle: true for 24-hour ("20:11"), false for 12-hour ("8:11 PM"); the locale's own when omitted. */
  clock24?: boolean;
  /** The present, to tell whether the run was this year (tests pass one); the clock when omitted. */
  now?: Date;
}

/**
 * When it ran, short, in the locale and `timeZone` (the device's when omitted): the weekday, the day and the time,
 * "Mon, Dec 14 · 20:11" on a 24-hour phone, the year only when it is not this year ("Fri, Dec 12, 2025 · 8:11 PM").
 */
export function agentRunWhen(doc: AgentRunCardDoc, locale: CardLocale, timeZone?: string, options: AgentRunWhenOptions = {}): string {
  return instantWhen(doc.at, locale, timeZone, options);
}

/** `agentRunWhen` for any ISO 8601 instant a card carries (a receipt's `at`, contract 1.1.0). */
export function instantWhen(iso: string, locale: CardLocale, timeZone?: string, options: AgentRunWhenOptions = {}): string {
  const at = new Date(iso);
  const zone = timeZone ? { timeZone } : {};
  const yearOf = (d: Date) => new Intl.DateTimeFormat('en-US', { year: 'numeric', ...zone }).format(d);
  const thisYear = yearOf(at) === yearOf(options.now ?? new Date());
  const day = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(thisYear ? {} : { year: 'numeric' as const }),
    ...zone,
  }).format(at);
  const cycle = options.clock24 === undefined ? {} : { hourCycle: options.clock24 ? ('h23' as const) : ('h12' as const) };
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', ...cycle, ...zone }).format(at);
  return `${day} · ${time}`;
}

/** The card as text: the agent and its status, the answer's lines, what it wanted to do, how it started. */
export function agentRunText(doc: AgentRunCardDoc, locale: CardLocale): string[] {
  const out = [`${doc.title} · ${agentRunStatusLine(doc, locale)}`, ...doc.lines];
  if (doc.asks.length) out.push(`${cardText(locale, 'agentRun.asks')}: ${doc.asks.map((a) => a.title).join(', ')}`);
  out.push(agentRunTriggerLabel(doc, locale));
  return out;
}

export const agentRunCard: CardDefinition<AgentRunCardDoc> = { card: 'agent_run', v: 1, read: readAgentRunCard, text: agentRunText };

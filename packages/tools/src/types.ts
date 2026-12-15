// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The tool contract every consumer shares (workspace decision 0134 rule 2): what a tool may do, what a call costs,
 * the card its result draws as, who may call it, who called, how a call fails, what a client is told about a tool and
 * what a call answers. The plane's executors and the gateway implement it; the connector, the console, the app and
 * the agents read it.
 *
 * What is not here, on purpose: the account root a person-scoped tool reads for (the plane's own session type), the
 * grant resolver and every executor. No consumer can name them.
 */

import type { JsonSchema } from './schema.ts';

/**
 * What a tool may do. There is no `write`: an agent reads and drafts, and a change, a signature or a value move
 * becomes a hand-off to the app (decision 0085's ruling (b); 0106 rule 7). A test holds the list to these two.
 */
export const TOOL_MARKS = ['read', 'draft'] as const;
export type ToolMark = (typeof TOOL_MARKS)[number];

/**
 * What a call costs against the AI budget (0106 rule 12): `model` runs a model of ours (it passes the plane's AI caps
 * first and is metered after), `none` runs none and counts only against the rate limit, `compute` holds a metered
 * resource of the host's beyond a model (a cloud browser's seconds, workspace decision 0136 C5.5), reserved before it
 * opens and settled when it closes. Added in contract 1.1.0 (add-only).
 */
export const BUDGET_CLASSES = ['model', 'none', 'compute'] as const;
export type BudgetClass = (typeof BUDGET_CLASSES)[number];

/**
 * The card a tool's `structuredContent` draws as, by name, or null for text only. Contract 1.1.0 adds `web_sources`
 * (decision 0135 rule 9), `x402_payment` and `x402_receipt` (decision 0136 rule 2), append-only.
 */
export const CARD_TYPES = [
  'job_draft',
  'matches',
  'unlock_balance',
  'plan_usage',
  'member',
  'grants',
  'hand_off',
  'invoice',
  'schedule',
  'next_up',
  'web_sources',
  'x402_payment',
  'x402_receipt',
] as const;
export type CardType = (typeof CARD_TYPES)[number];

/** A card and its version, `job_draft@1`: what a spec names, so a breaking change is a new version, never an edit. */
export type CardRef = `${CardType}@${number}`;

/**
 * Who made a call (decision 0134 rule 3): the agent itself (a plane agent or Coffy), a card (an MCP Apps view's
 * `tools/call`, 0106 rule 19, or a card tap in the app), the hosted chat's tool step, the MCP connector, the console,
 * or generated code inside a Code Mode run (each inner call).
 */
export const CALL_ORIGINS = ['agent', 'card', 'chat', 'connector', 'console', 'code'] as const;
export type CallOrigin = (typeof CALL_ORIGINS)[number];

/** Who may call a tool: anyone (0085 phase 1), a signed-in caller, or one acting for a company. */
export const TOOL_AUDIENCES = ['anonymous', 'signed_in', 'company'] as const;
export type ToolAudience = (typeof TOOL_AUDIENCES)[number];

export const TOOL_ERROR_CODES = [
  // the call
  'unknown_tool',
  'bad_request',
  'identifier_in_input',
  'street_address',
  'text_refused',
  'refused',
  // the grant
  'grant_unverified',
  'not_allowed',
  'scope_missing',
  'grant_expired',
  'company_required',
  'owner_required',
  // limits: `rate_limited` is the subject's limit, `run_limit` a per-run cap of an agent run or a Code Mode run
  'rate_limited',
  'run_limit',
  'ai_budget_reached',
  // the plane
  'unavailable',
  'not_built',
  'output_withheld',
] as const;
export type ToolErrorCode = (typeof TOOL_ERROR_CODES)[number];

/** What a client is told about a tool (MCP's `tools/list` entry, before the connector adds its `_meta.ui`). */
export interface ToolDescriptor {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  /** `openWorldHint` is true only for a tool that reaches the open web (`browse`, contract 1.1.0); false otherwise. */
  annotations: { readOnlyHint: boolean; destructiveHint: false; idempotentHint: boolean; openWorldHint: boolean };
  mark: ToolMark;
  budget: BudgetClass;
  card: CardType | null;
}

/** A call's answer, in MCP's shape (`content`, `structuredContent`, `isError`) plus the plane's `status`, `error` and `card`. */
export interface ToolResult {
  status: 'ok' | 'error' | 'confirmation_required';
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: true;
  error?: ToolErrorCode;
  reason?: string;
  card: CardType | null;
}

/** What the connector and the console send over the service binding: never a grant to trust, a claim the plane resolves. */
export type GrantClaim = { kind: 'anonymous' } | { kind: 'token'; token: string };

/** What `list` answers: the surface's contract version and hash with the tools the session may call. */
export interface ToolList {
  version: string;
  hash: string;
  tools: ToolDescriptor[];
}

// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The caller's grant, which every tool checks for itself (workspace build plan
 * B3; decision 0106 rule 7). Code Mode (build plan E6) will run generated code
 * that calls these tools, and it authorizes nothing, so the check lives at
 * the tool, never only at the connector's door.
 *
 * Three kinds of signed-in caller (0106 rule 7), plus anonymous (0085 phase 1):
 *
 * - `anonymous`: no sign-in; `draft_job` and `explain` only, rate-limited by
 *   the connector per IP and globally, and by the plane globally.
 * - `person`: a person signed in through `id.cofferdam.xyz`, acting for
 *   themselves, or as a member of the company named.
 * - `connection`: an agent connection (0106 rule 7): `read`, or `read` and
 *   `draft`, a 90-day expiry, a budget; never a signer or a role grant.
 * - `company`: a company's own AI authorized by its IdP (Enterprise-Managed
 *   Authorization, 0106 rule 5).
 *
 * No grant carries an address. A company is named by its `companyAnchor` on
 * the grant (the plane's key for it), which no tool answers back
 * (`identifiers.ts`).
 *
 * How a grant reaches the plane: a consumer passes a claim (`GrantClaim`,
 * `types.ts`), which the plane resolves itself (its `resolveGrant`, which is
 * not in this package: workspace decision 0134 rule 2). The plane never takes
 * a signed-in grant on a consumer's word.
 */

import { specOf } from './catalogue/index.ts';
import type { ToolAudience, ToolErrorCode, ToolMark } from './types.ts';

/**
 * What a grant may do: `read` and `draft` follow a tool's mark (`scopeFor`); `browse` (contract 1.1.0, workspace
 * decision 0136 C7.2) is a scope of its own that only `browse` needs, so a `read` grant never reaches the open web. The
 * plane adds `browse` to a run's grant only when its flag is on, the plan allows it, the bot opted in and the model
 * can drive a browser (`browseAllowed`, `catalogue/browse.ts`); never in Code Mode.
 */
export const GRANT_SCOPES = ['read', 'draft', 'browse'] as const;
export type GrantScope = (typeof GRANT_SCOPES)[number];

/** The roles 0106 rule 9 names; a role narrows what a member's grant may read once the console sets it. */
export type MemberRole = 'it_admin' | 'finance' | 'hiring' | 'member';

export interface AnonymousGrant {
  kind: 'anonymous';
}

export interface PersonGrant {
  kind: 'person';
  /** The person's pseudonym on the plane (never an account address). */
  personId: string;
  /** The company the person acts for, or null for themselves. */
  companyAnchor: string | null;
  role: MemberRole | null;
  scopes: readonly GrantScope[];
  /** Unix milliseconds; the token's expiry. */
  expiresAt: number;
}

export interface ConnectionGrant {
  kind: 'connection';
  connectionId: string;
  /** The person who made a personal connection, or null for a company-wide one. */
  personId: string | null;
  companyAnchor: string | null;
  role: MemberRole | null;
  scopes: readonly GrantScope[];
  /** Unix milliseconds; 90 days after it was made or renewed (0106 rule 7). */
  expiresAt: number;
}

export interface CompanyGrant {
  kind: 'company';
  companyAnchor: string;
  scopes: readonly GrantScope[];
  expiresAt: number;
}

export type Grant = AnonymousGrant | PersonGrant | ConnectionGrant | CompanyGrant;
export type SignedInGrant = Exclude<Grant, AnonymousGrant>;

export type GrantCheck = { ok: true } | { ok: false; error: Extract<ToolErrorCode, 'not_allowed' | 'scope_missing' | 'grant_expired' | 'company_required'> };

/** The scope a tool's mark needs: a read needs `read`, a draft `draft`. */
export function scopeFor(mark: ToolMark): GrantScope {
  return mark === 'draft' ? 'draft' : 'read';
}

/** The company a grant acts for, or null. */
export function companyOf(grant: Grant): string | null {
  return grant.kind === 'anonymous' ? null : grant.companyAnchor;
}

/** A short label for logs and rate-limit keys: the grant's kind and its own id, never a token. */
export function subjectOf(grant: Grant): string {
  switch (grant.kind) {
    case 'anonymous':
      return 'anon';
    case 'person':
      return `person:${grant.personId}`;
    case 'connection':
      return `conn:${grant.connectionId}`;
    case 'company':
      return `company:${grant.companyAnchor}`;
  }
}

/** What `checkGrant` reads of a tool: its audience and mark, and the extra scope its spec names, if any. */
export interface GrantedTool {
  audience: ToolAudience;
  mark: ToolMark;
  /** The spec's extra scope (`ToolSpec.scope`). When absent, the catalogue's spec of `name` is asked, so a host's own copy of a tool that drops the field cannot skip it. */
  scope?: GrantScope;
  name?: string;
}

/** The extra scope a tool needs beyond its mark's, from the tool itself or the catalogue's spec of its name. */
export function extraScopeOf(tool: Pick<GrantedTool, 'scope' | 'name'>): GrantScope | null {
  return tool.scope ?? (tool.name ? specOf(tool.name)?.scope : undefined) ?? null;
}

/**
 * Whether `grant` may call a tool of this audience and mark, at `now`. Every
 * tool call runs this before the tool's own code (the plane's gateway), and a tool may check
 * more of the grant itself.
 */
export function checkGrant(grant: Grant, tool: GrantedTool, now: number): GrantCheck {
  if (grant.kind === 'anonymous') return tool.audience === 'anonymous' && !extraScopeOf(tool) ? { ok: true } : { ok: false, error: 'not_allowed' };
  if (!(grant.expiresAt > now)) return { ok: false, error: 'grant_expired' };
  if (!grant.scopes.includes(scopeFor(tool.mark))) return { ok: false, error: 'scope_missing' };
  const extra = extraScopeOf(tool);
  if (extra && !grant.scopes.includes(extra)) return { ok: false, error: 'scope_missing' };
  if (tool.audience === 'company' && !companyOf(grant)) return { ok: false, error: 'company_required' };
  return { ok: true };
}

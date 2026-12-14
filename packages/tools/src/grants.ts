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

import type { ToolAudience, ToolErrorCode, ToolMark } from './types.ts';

export type GrantScope = 'read' | 'draft';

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

/**
 * Whether `grant` may call a tool of this audience and mark, at `now`. Every
 * tool call runs this before the tool's own code (the plane's gateway), and a tool may check
 * more of the grant itself.
 */
export function checkGrant(grant: Grant, tool: { audience: ToolAudience; mark: ToolMark }, now: number): GrantCheck {
  if (grant.kind === 'anonymous') return tool.audience === 'anonymous' ? { ok: true } : { ok: false, error: 'not_allowed' };
  if (!(grant.expiresAt > now)) return { ok: false, error: 'grant_expired' };
  if (!grant.scopes.includes(scopeFor(tool.mark))) return { ok: false, error: 'scope_missing' };
  if (tool.audience === 'company' && !companyOf(grant)) return { ok: false, error: 'company_required' };
  return { ok: true };
}

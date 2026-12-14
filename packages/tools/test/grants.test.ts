// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { checkGrant, companyOf, scopeFor, subjectOf, type Grant } from '../src/grants.ts';

const NOW = Date.UTC(2026, 10, 28, 12);
const ANCHOR = `0x${'ab'.repeat(32)}`;
const anon: Grant = { kind: 'anonymous' };
const person = (over: Partial<Extract<Grant, { kind: 'person' }>> = {}): Grant => ({
  kind: 'person',
  personId: 'p_synthetic_1',
  companyAnchor: ANCHOR,
  role: 'hiring',
  scopes: ['read', 'draft'],
  expiresAt: NOW + 86_400_000,
  ...over,
});

describe('grants', () => {
  it('lets an anonymous caller call anonymous tools only', () => {
    expect(checkGrant(anon, { audience: 'anonymous', mark: 'draft' }, NOW)).toEqual({ ok: true });
    expect(checkGrant(anon, { audience: 'signed_in', mark: 'read' }, NOW)).toEqual({ ok: false, error: 'not_allowed' });
  });

  it('checks expiry, the scope a mark needs and the company', () => {
    expect(checkGrant(person({ expiresAt: NOW }), { audience: 'anonymous', mark: 'read' }, NOW)).toEqual({ ok: false, error: 'grant_expired' });
    expect(checkGrant(person({ scopes: ['read'] }), { audience: 'anonymous', mark: 'draft' }, NOW)).toEqual({ ok: false, error: 'scope_missing' });
    expect(checkGrant(person({ companyAnchor: null }), { audience: 'company', mark: 'read' }, NOW)).toEqual({ ok: false, error: 'company_required' });
    expect(checkGrant({ kind: 'connection', connectionId: 'c1', personId: null, companyAnchor: ANCHOR, role: null, scopes: ['read'], expiresAt: NOW + 1 }, { audience: 'company', mark: 'read' }, NOW)).toEqual({ ok: true });
    expect(checkGrant({ kind: 'company', companyAnchor: ANCHOR, scopes: [], expiresAt: NOW + 1 }, { audience: 'company', mark: 'read' }, NOW)).toEqual({ ok: false, error: 'scope_missing' });
  });

  it('names scopes, companies and subjects', () => {
    expect([scopeFor('read'), scopeFor('draft')]).toEqual(['read', 'draft']);
    expect([companyOf(anon), companyOf(person())]).toEqual([null, ANCHOR]);
    expect(subjectOf(anon)).toBe('anon');
    expect(subjectOf(person())).toBe('person:p_synthetic_1');
    expect(subjectOf({ kind: 'connection', connectionId: 'c1', personId: null, companyAnchor: null, role: null, scopes: [], expiresAt: 0 })).toBe('conn:c1');
  });
});

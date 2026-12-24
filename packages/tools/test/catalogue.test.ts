// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { CHAT_ACTIONS, HAND_OFF_INTENTS, ACTIONS } from '../src/actions.ts';
import { CATALOGUE, catalogueHash, CONTRACT_HISTORY, CONTRACT_VERSION, specOf } from '../src/catalogue/index.ts';
import { directionOf, paymentsText, type MyPayments } from '../src/catalogue/myPayments.ts';
import { findIdentifier } from '../src/identifiers.ts';
import { unsupportedKeys, violation, type JsonSchema } from '../src/schema.ts';
import { cardTypeOf, cardVersionOf, describeSpec } from '../src/spec.ts';
import { CARD_TYPES, TOOL_MARKS } from '../src/types.ts';
import { OUTPUTS } from './fixtures.ts';

function* nodes(schema: JsonSchema, path = '$'): Generator<[string, JsonSchema]> {
  yield [path, schema];
  for (const [k, child] of Object.entries(schema.properties ?? {})) yield* nodes(child, `${path}.${k}`);
  if (schema.items) yield* nodes(schema.items, `${path}[]`);
}

describe('the catalogue', () => {
  it('lists every tool once, in the plane\'s order, in snake case, with a mark that is never a write', () => {
    expect(CATALOGUE.map((s) => s.name)).toEqual(['draft_job', 'explain', 'hand_off', 'get_unlocks', 'get_plan', 'get_usage', 'my_schedule', 'my_jobs', 'my_payments']);
    expect(new Set(CATALOGUE.map((s) => s.name)).size).toBe(CATALOGUE.length);
    expect(TOOL_MARKS).toEqual(['read', 'draft']);
    for (const s of CATALOGUE) {
      expect(s.name).toMatch(/^[a-z]+(_[a-z]+)*$/);
      expect(['read', 'draft']).toContain(s.mark);
      expect(['model', 'none']).toContain(s.budget);
      expect(specOf(s.name)).toBe(s);
    }
    expect(CATALOGUE.filter((s) => s.needsOwner).map((s) => s.name)).toEqual(['my_schedule', 'my_jobs', 'my_payments']);
    for (const s of CATALOGUE.filter((s) => s.needsOwner)) expect([s.mark, s.audience]).toEqual(['read', 'signed_in']);
  });

  it('says in every description what the tool never does', () => {
    for (const s of CATALOGUE) {
      expect(s.description, s.name).toMatch(/\bnever\b/i);
      expect(s.description.length, s.name).toBeLessThanOrEqual(1024);
    }
    expect(specOf('draft_job')!.description).toMatch(/never posts/);
    expect(specOf('draft_job')!.description).toMatch(/never funds/);
    for (const s of CATALOGUE.filter((t) => t.audience === 'company')) expect(s.description, s.name).toMatch(/never shows an address/);
  });

  it('publishes only the schema subset it checks, closed objects, and no field for an address', () => {
    const forbidden = /address|wallet|street|latitude|longitude|coordinates|nullifier|passport|kyc/i;
    for (const s of CATALOGUE) {
      expect(unsupportedKeys(s.inputSchema), s.name).toEqual([]);
      expect(unsupportedKeys(s.outputSchema), s.name).toEqual([]);
      expect(s.inputSchema.type).toBe('object');
      for (const [path, node] of [...nodes(s.inputSchema), ...nodes(s.outputSchema)]) {
        if (node.type === 'object' || (Array.isArray(node.type) && node.type.includes('object'))) expect(node.additionalProperties, `${s.name} ${path}`).toBe(false);
        for (const key of Object.keys(node.properties ?? {})) expect(key, `${s.name} ${path}.${key}`).not.toMatch(forbidden);
      }
    }
  });

  it('names a known card and version, or none', () => {
    for (const s of CATALOGUE) {
      if (!s.card) continue;
      expect(CARD_TYPES).toContain(cardTypeOf(s.card));
      expect(cardVersionOf(s.card)).toBe(s.name === 'draft_job' ? 2 : 1);
      expect(describeSpec(s).card).toBe(cardTypeOf(s.card));
    }
    expect(describeSpec(specOf('draft_job')!).annotations).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });
    expect(describeSpec(specOf('explain')!).annotations.readOnlyHint).toBe(true);
  });

  it('has a text form for every valid output, and the fixtures fit the output schemas', () => {
    for (const s of CATALOGUE) {
      const outputs = OUTPUTS[s.name];
      expect(outputs?.length, s.name).toBeGreaterThan(0);
      for (const o of outputs!) {
        expect(violation(s.outputSchema, o), s.name).toBeNull();
        const text = (s.text as (o: unknown) => string)(o);
        expect(text.length, s.name).toBeGreaterThan(0);
        expect(findIdentifier(text), s.name).toBeNull();
      }
    }
  });

  it('reads the direction my_payments answered back from the answer', () => {
    const [week, month, none] = OUTPUTS.my_payments as unknown as [MyPayments, MyPayments, MyPayments];
    expect([directionOf(week), directionOf(month), directionOf(none)]).toEqual(['in', 'out', 'both']);
    expect(specOf('my_payments')!.text(week as never)).toBe(paymentsText(week, 'in'));
    expect(specOf('my_payments')!.text(week as never)).not.toContain('Sent');
    expect(specOf('my_payments')!.text(month as never)).not.toContain('Received');
  });

  it('records the catalogue\'s hash under its contract version: a changed spec needs a new version', () => {
    expect(CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(catalogueHash(), 'the catalogue changed: bump CONTRACT_VERSION and record its hash in CONTRACT_HISTORY').toBe(CONTRACT_HISTORY[CONTRACT_VERSION]);
    expect(new Set(Object.values(CONTRACT_HISTORY)).size).toBe(Object.keys(CONTRACT_HISTORY).length);
    expect(catalogueHash(CATALOGUE.slice(0, 2))).not.toBe(catalogueHash());
  });
});

describe('the one action vocabulary', () => {
  it('keeps the chat router\'s actions in their order and the hand-off\'s intents with their titles', () => {
    expect(CHAT_ACTIONS.map((a) => a.id)).toEqual(['send', 'add_money', 'find_document', 'filter_activity', 'import_cv', 'add_document', 'looking_for', 'message', 'create_group', 'my_schedule', 'post_job']);
    expect(Object.keys(HAND_OFF_INTENTS)).toEqual(['fund_job', 'award_job', 'accept_job', 'check_out', 'send', 'add_money', 'withdraw', 'approve_role_grant']);
    expect(HAND_OFF_INTENTS.send).toBe('Send money in the Cofferdam app');
    expect(CHAT_ACTIONS.find((a) => a.id === 'post_job')).toMatchObject({ hiring: true });
    for (const a of CHAT_ACTIONS) expect(Object.keys(a)).not.toContain('handOff');
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    for (const a of ACTIONS) expect(a.description || a.handOff, a.id).toBeTruthy();
  });

  it('offers hand_off exactly the vocabulary\'s intents', () => {
    expect(specOf('hand_off')!.inputSchema.properties!.intent!.enum).toEqual(Object.keys(HAND_OFF_INTENTS));
  });
});

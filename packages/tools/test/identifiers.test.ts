// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// Ported from cofferdam-api test/tools.test.ts ("no address in or out", "streetAddress"): the one scan every consumer runs.
import { describe, expect, it } from 'vitest';

import { findIdentifier, streetAddress } from '../src/identifiers.ts';
import { unsupportedKeys, violation, type JsonSchema } from '../src/schema.ts';

const ANCHOR = `0x${'ab'.repeat(32)}`;
const ADDRESS = '0x52908400098527886E0F7030069857D2E4169EE7';
const NULLIFIER = '1'.repeat(77);
const SINK = 'My kitchen sink is leaking under the cabinet, need someone today after 2pm. I’ll pay $120.';

describe('findIdentifier', () => {
  it('finds identifiers deep in a value, in keys too, and not in ordinary numbers or a short hex', () => {
    expect(findIdentifier({ a: [{ b: `see ${ADDRESS}` }] })).toBe('$.a[0].b');
    expect(findIdentifier({ [ANCHOR]: 1 })).toBe('$.<key>');
    expect(findIdentifier({ n: NULLIFIER })).toBe('$.n');
    expect(findIdentifier({ price: 199.9, id: '0xdeadbeef', when: '2026-11-28', phone: '5551234567' })).toBeNull();
  });

  it('reads a bigint and survives a cycle', () => {
    expect(findIdentifier({ v: 10n ** 45n })).toBe('$.v');
    const loop: Record<string, unknown> = { a: 'ok' };
    loop.self = loop;
    expect(findIdentifier(loop)).toBeNull();
  });
});

describe('streetAddress', () => {
  it('finds a number beside a street word in English, Portuguese and Spanish', () => {
    for (const s of ['123 Main Street', '1200 W 6th St.', '45 Oak Rd', 'Rua Augusta, 1500', 'Av. Paulista 1000', 'Avenida Brasil nº 200', 'Calle 5 #12-34', 'apt 4B', 'apto 12']) {
      expect(streetAddress(s), s).toBe(true);
    }
  });

  it('leaves the job’s own numbers alone', () => {
    for (const s of [
      SINK,
      'Austin 78704',
      'Pinheiros',
      'need 2 electricians for 3 days, $400',
      'a 30 minute drive from downtown',
      'Preciso de um eletricista amanhã às 9h, pago R$ 300',
      'Necesito un plomero en la colonia Roma mañana',
      'Clean my apartment 2 times a week',
      'Limpar apartamento 2 vezes por semana',
      'Limpiar el departamento 3 veces al mes',
      'Necesito cortar un cable largo de 20 metros',
      'Motorista para estrada de 300 km',
    ]) {
      expect(streetAddress(s), s).toBe(false);
    }
  });
});

describe('the schema subset', () => {
  const SCHEMA: JsonSchema = {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'tags'],
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 5, pattern: '^[a-z]+$' },
      n: { type: ['integer', 'null'], minimum: 1, maximum: 3 },
      tags: { type: 'array', minItems: 1, maxItems: 2, items: { enum: ['a', 'b'] } },
      fixed: { const: 1 },
    },
  };

  it('accepts what conforms and names the first violation without quoting the value', () => {
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'] })).toBeNull();
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], n: null, fixed: 1 })).toBeNull();
    expect(violation(SCHEMA, { tags: ['a'] })).toBe('$.name: required');
    expect(violation(SCHEMA, { name: 'ABC', tags: ['a'] })).toBe('$.name: not in the expected format');
    expect(violation(SCHEMA, { name: 'abcdef', tags: ['a'] })).toBe('$.name: longer than 5');
    expect(violation(SCHEMA, { name: 'abc', tags: [] })).toBe('$.tags: fewer than 1 items');
    expect(violation(SCHEMA, { name: 'abc', tags: ['c'] })).toBe('$.tags[0]: not one of the allowed values');
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], n: 1.5 })).toBe('$.n: expected integer or null');
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], n: 4 })).toBe('$.n: over 3');
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], fixed: 2 })).toBe('$.fixed: not the expected value');
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], extra: 1 })).toBe('$.extra: not allowed');
    expect(violation(SCHEMA, { name: 'abc', tags: ['a'], constructor: 1 })).toBe('$.constructor: not allowed');
    expect(violation(SCHEMA, 'x')).toBe('$: expected object');
  });

  it('finds keys it does not read', () => {
    expect(unsupportedKeys(SCHEMA)).toEqual([]);
    expect(unsupportedKeys({ type: 'object', properties: { a: { type: 'string', format: 'email' } as JsonSchema } })).toEqual(['$.a.format']);
  });
});

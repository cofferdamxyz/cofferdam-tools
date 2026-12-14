// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `explain(topic)`: what Cofferdam does, from its published facts (decision 0048), with no model. The facts and the
 * matching are the plane's (its executor reads the compiled capability catalogue); this is the spec and the text form.
 */

import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';

export const DOCS_URL = 'https://cofferdam.xyz/docs';
/** The most facts one answer carries. */
export const EXPLAIN_MAX_FACTS = 6;

export interface Explanation {
  topic: string;
  matched: boolean;
  facts: string[];
  docs: string;
}

const INPUT: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['topic'],
  properties: {
    topic: { type: 'string', minLength: 1, maxLength: 200, description: 'What to explain, in a few words, for example "escrow", "fees" or "how workers are verified".' },
  },
};

export const EXPLANATION_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['topic', 'matched', 'facts', 'docs'],
  properties: {
    topic: { type: 'string' },
    matched: { type: 'boolean' },
    facts: { type: 'array', items: { type: 'string' }, maxItems: EXPLAIN_MAX_FACTS },
    docs: { type: 'string' },
  },
};

/** The facts as lines, with a lead line when none matched the topic, and the docs. */
export function explanationText(v: Explanation): string {
  const lines = v.matched ? v.facts : ['No published fact matches that topic. In short:', ...v.facts];
  return [...lines.map((l) => `- ${l}`), `More: ${v.docs}`].join('\n');
}

export const explain: ToolSpec<{ topic: string }, Explanation> = {
  name: 'explain',
  title: 'Explain Cofferdam',
  description:
    'Explains what Cofferdam does from its published facts: hiring by escrow, payments, identity, the Vault, messages, fees. A fact that starts "Not yet:" is planned and not available; never present it as working. It never runs a model, never looks anything up about a person or a company, and never keeps the topic.',
  mark: 'read',
  budget: 'none',
  card: null,
  audience: 'anonymous',
  needsOwner: false,
  inputSchema: INPUT,
  outputSchema: EXPLANATION_SCHEMA,
  text: explanationText,
};

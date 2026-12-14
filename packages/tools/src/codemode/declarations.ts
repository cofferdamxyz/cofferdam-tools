// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * Code Mode's declarations (workspace decision 0134 rules 2 and 4): the `cofferdam.*` TypeScript a model reads before
 * it writes code, generated from the specs it may call. Our own generator over our own schema subset (`schema.ts`):
 * every key the subset knows has a TypeScript form here, and the snapshot `generated/cofferdam.d.ts` is compiled and
 * compared in the tests. Every consumer sees the same text for the same specs.
 *
 * Each function takes one argument object, as the tool's `inputSchema` describes it, and resolves with the tool's
 * output (`structuredContent`, as `outputSchema` describes it). The throw rule and the identifier rule are said once,
 * in `CODE_MODE_PROMPT` (`surface.ts`), never per function; which functions are drafts is said once, in the header.
 */

import type { JsonSchema, JsonType } from '../schema.ts';
import type { AnyToolSpec } from '../spec.ts';

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** `draft_job` → `DraftJob`. */
export function pascalOf(name: string): string {
  return name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join('');
}

const literal = (v: string | number | boolean | null) => JSON.stringify(v);

/** A comment's text, safe inside `/** … *\/`, one line per entry. */
function doc(lines: readonly string[], pad: string): string {
  const clean = lines.flatMap((l) => l.split('\n')).map((l) => l.replace(/\*\//g, '*\\/').trimEnd());
  if (clean.length === 1) return `${pad}/** ${clean[0]} */\n`;
  return `${pad}/**\n${clean.map((l) => (l ? `${pad} * ${l}` : `${pad} *`)).join('\n')}\n${pad} */\n`;
}

function scalar(t: JsonType): string {
  switch (t) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'array':
      return 'unknown[]';
    case 'object':
      return 'Record<string, unknown>';
  }
}

/**
 * How an object type is written: `block` puts each property on its own line with its description as a comment (the
 * inputs, whose descriptions guide the call); `nested` does that at the top and writes every object below it on one
 * line, without comments (the outputs); `inline` is one line.
 */
export type ObjectLayout = 'block' | 'nested' | 'inline';

function objectType(schema: JsonSchema, pad: string, layout: ObjectLayout): string {
  const props = Object.entries(schema.properties ?? {});
  if (!props.length) return schema.additionalProperties === false ? 'Record<string, never>' : 'Record<string, unknown>';
  const required = new Set(schema.required ?? []);
  const field = ([key, child]: [string, JsonSchema], childPad: string, childLayout: ObjectLayout) =>
    `${IDENT.test(key) ? key : JSON.stringify(key)}${required.has(key) ? '' : '?'}: ${typeOfSchema(child, childPad, childLayout)};`;
  if (layout === 'inline') return `{ ${props.map((p) => field(p, '', 'inline').slice(0, -1)).join('; ')} }`;
  const inner = `${pad}  `;
  const childLayout = layout === 'nested' ? 'inline' : 'block';
  const body = props
    .map((p) => `${p[1].description ? doc([p[1].description], inner) : ''}${inner}${field(p, inner, childLayout)}`)
    .join('\n');
  return `{\n${body}\n${pad}}`;
}

/** Whether a type has a `|` outside any braces, so `T[]` would bind to its last member only. */
function topLevelUnion(type: string): boolean {
  let depth = 0;
  for (const ch of type) {
    if (ch === '{' || ch === '(' || ch === '<') depth++;
    else if (ch === '}' || ch === ')' || ch === '>') depth--;
    else if (ch === '|' && depth === 0) return true;
  }
  return false;
}

/** The TypeScript type of a schema in the subset. */
export function typeOfSchema(schema: JsonSchema, pad = '', layout: ObjectLayout = 'block'): string {
  if (schema.const !== undefined) return literal(schema.const);
  if (schema.enum) return schema.enum.length ? schema.enum.map(literal).join(' | ') : 'never';
  const types: JsonType[] = schema.type ? (Array.isArray(schema.type) ? schema.type : [schema.type]) : schema.properties ? ['object'] : schema.items ? ['array'] : [];
  if (!types.length) return 'unknown';
  const parts = types.map((t) => {
    if (t === 'object') return objectType(schema, pad, layout);
    if (t === 'array') {
      const item = schema.items ? typeOfSchema(schema.items, pad, layout) : 'unknown';
      return topLevelUnion(item) ? `(${item})[]` : `${item}[]`;
    }
    return scalar(t);
  });
  return [...new Set(parts)].join(' | ');
}

export interface DeclarationOptions {
  /** The contract version the declarations were generated for, named in the header. */
  version?: string;
}

/**
 * A description as Code Mode shows it: without its "It never …" sentences, promises the host and the grant keep
 * (results are scanned for identifiers and withheld whole; drafts and reads change nothing), not guidance for the
 * code. A "never invents …" clause in such a sentence stays, since it tells the model what a missing total means.
 */
export function codeDescription(description: string): string {
  return description
    .split(/(?<=\.)\s+/)
    .flatMap((sentence) => {
      // Only the identifier sentences go (the plane withholds identifiers anyway); every other "It never…" is a safety
      // line the model must keep seeing: hand_off never signs, draft_job never posts (the founder, 2026-12-14).
      if (!/^It never shows\b/.test(sentence)) return [sentence];
      const invents = /\bnever invents [^,.;:]*/.exec(sentence);
      return invents ? [`It ${invents[0]}.`] : [];
    })
    .join(' ');
}

/**
 * The `cofferdam` namespace for these specs: a header naming the drafts once, then per tool its input type, its
 * output type and the function, with the tool's title and description as its comment.
 */
export function declarationsOf(specs: readonly AnyToolSpec[], options: DeclarationOptions = {}): string {
  const out: string[] = [];
  out.push(`// The Cofferdam tools as code${options.version ? `, contract ${options.version}` : ''}.`);
  const drafts = specs.filter((s) => s.mark === 'draft').map((s) => s.name);
  out.push(
    drafts.length
      ? `// Drafts (${drafts.join(', ')}) return a proposal the person confirms in the Cofferdam app and change nothing; every other function only reads.`
      : '// Every function only reads.',
  );
  out.push('declare namespace cofferdam {');
  for (const spec of specs) {
    const base = pascalOf(spec.name);
    const pad = '  ';
    out.push(`${pad}type ${base}Input = ${typeOfSchema(spec.inputSchema, pad)};`);
    out.push(`${pad}type ${base}Output = ${typeOfSchema(spec.outputSchema, pad, 'nested')};`);
    const optional = !(spec.inputSchema.required ?? []).length;
    out.push(`${doc([`${spec.title}. ${codeDescription(spec.description)}`], pad)}${pad}function ${spec.name}(args${optional ? '?' : ''}: ${base}Input): Promise<${base}Output>;`);
  }
  out.push('}');
  return `${out.join('\n')}\n`;
}

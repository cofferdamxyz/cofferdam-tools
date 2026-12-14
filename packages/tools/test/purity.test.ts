// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// The import graph (workspace decision 0134 rules 2, 6 and 8): the package imports nothing but its own files, by
// explicit `.ts` paths, so it runs under Hermes, Metro, Vite, esbuild and Workers alike; and nothing in it can name the
// account a person-scoped tool reads for.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { CATALOGUE } from '../src/catalogue/index.ts';
import { declarationsOf } from '../src/codemode/declarations.ts';
import type { JsonSchema } from '../src/schema.ts';
import { describeSpec } from '../src/spec.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

const SOURCES = files(SRC).map((path) => ({ path: relative(ROOT, path), text: readFileSync(path, 'utf8') }));
const SPECIFIER = /(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;

function specifiers(text: string): string[] {
  return [...text.matchAll(SPECIFIER)].map((m) => m[1] ?? m[2] ?? m[3]!);
}

/** The source without its comments, so a comment may name what the code may not. */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

describe('the package is pure', () => {
  it('holds only TypeScript sources', () => {
    expect(SOURCES.length).toBeGreaterThan(20);
    for (const f of SOURCES) expect(f.path, f.path).toMatch(/\.ts$/);
  });

  it('imports only its own files, by explicit relative .ts paths: no React, node:*, cloudflare:*, package or the cards', () => {
    for (const f of SOURCES) {
      for (const s of specifiers(f.text)) {
        expect(s, `${f.path} imports ${s}`).toMatch(/^\.\.?\/[^'"]*\.ts$/);
      }
    }
  });

  it('names no runtime environment, plane service or runtime global', () => {
    // The one exception: the sandbox's own module text, which the executor hands the loader as a string.
    const SANDBOX_IMPORT = `'import { WorkerEntrypoint } from "cloudflare:workers";'`;
    for (const f of SOURCES) {
      const c = code(f.text).replace(SANDBOX_IMPORT, "''");
      expect(c, f.path).not.toMatch(/\bEnv\b/);
      expect(c, f.path).not.toMatch(/services\//);
      expect(c, f.path).not.toMatch(/cloudflare:|node:|from 'react|@cofferdam\/cards/);
      expect(c, f.path).not.toMatch(/\b(process|require|Buffer|globalThis\.crypto|fetch)\s*[.(]/);
    }
  });

  it('carries an Apache-2.0 SPDX header on every source', () => {
    for (const f of SOURCES) expect(f.text.startsWith('// Copyright (c) 2026 Cofferdam Inc.\n// SPDX-License-Identifier: Apache-2.0\n'), f.path).toBe(true);
  });
});

function* keysOf(schema: JsonSchema): Generator<string> {
  for (const [k, child] of Object.entries(schema.properties ?? {})) {
    yield k;
    yield* keysOf(child);
  }
  if (schema.items) yield* keysOf(schema.items);
}

describe('no owner or root crosses', () => {
  it('declares no owner or root field in the code', () => {
    for (const f of SOURCES) {
      const c = code(f.text);
      expect(c, f.path).not.toMatch(/\bToolOwner\b/);
      expect(c, f.path).not.toMatch(/(^|[\s{,;(])['"]?(owner|root)['"]?\??\s*:/m);
      expect(c, f.path).not.toMatch(/\.(owner|root)\b/);
    }
  });

  it('has no owner or root in any schema, descriptor or the declarations', () => {
    for (const s of CATALOGUE) {
      for (const k of [...keysOf(s.inputSchema), ...keysOf(s.outputSchema), ...Object.keys(describeSpec(s))]) expect(k, s.name).not.toMatch(/^(owner|root)$/i);
    }
    expect(declarationsOf(CATALOGUE)).not.toMatch(/\b(owner|root)\??:/);
  });
});

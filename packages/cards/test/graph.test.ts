// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// The cards' import graph (workspace decision 0134 rule 12): the views import React, React Native, `@cofferdam/tools`
// and each other, nothing else (no app, no plane, no node:*, no cloudflare:*); and the pure package never imports them.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOOLS = fileURLToPath(new URL('../../tools/src', import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

const specifiers = (text: string) => [...text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);

describe('the cards depend on tools, never the reverse', () => {
  it('import only React, React Native, @cofferdam/tools and their own files', () => {
    const sources = files(join(ROOT, 'src'));
    expect(sources.length).toBeGreaterThan(5);
    for (const path of sources) {
      const text = readFileSync(path, 'utf8');
      expect(text.startsWith('// Copyright (c) 2026 Cofferdam Inc.\n// SPDX-License-Identifier: Apache-2.0\n'), relative(ROOT, path)).toBe(true);
      for (const s of specifiers(text)) expect(s, `${relative(ROOT, path)} imports ${s}`).toMatch(/^(react|react-native|@cofferdam\/tools|\.\.?\/.+)$/);
    }
  });

  it('are never imported by the pure package', () => {
    for (const path of files(TOOLS)) for (const s of specifiers(readFileSync(path, 'utf8'))) expect(s, path).not.toMatch(/@cofferdam\/cards|cards\/src|\.tsx$/);
  });
});

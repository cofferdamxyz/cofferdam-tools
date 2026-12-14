// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { CATALOGUE } from '../src/catalogue/index.ts';
import { capResult, LoopGuard, MAX_IDENTICAL_CALLS, MAX_TOOL_RESULT_CHARS, stableJson, TurnBudget } from '../src/loop/guards.ts';
import { textOf, toolCallsOf, toolDefs } from '../src/loop/model.ts';
import { decide } from '../src/loop/policy.ts';
import { agentSystem, capabilityLine, FINISH_DEF, FINISH_TOOL, finishOf } from '../src/loop/prompt.ts';

describe('the loop\'s pure half', () => {
  it('offers tools as functions and reads calls and text back, in both answer shapes', () => {
    const defs = toolDefs(CATALOGUE);
    expect(defs[0]).toEqual({ type: 'function', function: { name: 'draft_job', description: CATALOGUE[0]!.description, parameters: CATALOGUE[0]!.inputSchema } });
    const openai = { choices: [{ message: { content: 'hi', tool_calls: [{ id: 'a', function: { name: 'my_jobs', arguments: '{}' } }, { function: { name: 'x', arguments: '{bad' } }, { function: {} }] } }] };
    expect(toolCallsOf(openai)).toEqual([
      { id: 'a', name: 'my_jobs', args: {} },
      { id: 'call_1', name: 'x', args: { _unparsed: true } },
    ]);
    expect(toolCallsOf({ tool_calls: [{ name: 'explain', arguments: { topic: 'fees' } }] })).toEqual([{ id: 'call_0', name: 'explain', args: { topic: 'fees' } }]);
    expect([textOf(openai), textOf({ response: 'legacy' }), textOf(null)]).toEqual(['hi', 'legacy', '']);
  });

  it('decides read, draft, unknown and background as the one policy', () => {
    expect(decide({ mark: null, background: false, offered: true })).toBe('block');
    expect(decide({ mark: null, background: false, offered: false })).toBe('block');
    expect(decide({ mark: 'read', background: true, offered: true })).toBe('allow');
    expect(decide({ mark: 'read', background: false, offered: false })).toBe('block');
    expect(decide({ mark: 'draft', background: false, offered: true })).toBe('ask');
    expect(decide({ mark: 'draft', background: true, offered: true })).toBe('block');
  });

  it('blocks an unoffered tool whatever its mark, drafts included, and fails closed on a missing offer', () => {
    for (const background of [false, true]) {
      expect(decide({ mark: 'draft', background, offered: false })).toBe('block');
      expect(decide({ mark: 'read', background, offered: false })).toBe('block');
    }
    // A caller that forgets to say (a JavaScript host, an `as` cast) gets block, never ask or allow.
    expect(decide({ mark: 'draft', background: false } as unknown as Parameters<typeof decide>[0])).toBe('block');
    expect(decide({ mark: 'read', background: false } as unknown as Parameters<typeof decide>[0])).toBe('block');
    expect(decide({ mark: 'write' as unknown as 'read', background: false, offered: true })).toBe('block');
  });

  it('guards a repeated call, caps a result and nudges a long run', () => {
    const g = new LoopGuard();
    for (let i = 0; i < MAX_IDENTICAL_CALLS; i++) expect(g.check('my_jobs', { a: 1, b: 2 })).toBeNull();
    expect(g.check('my_jobs', { b: 2, a: 1 })).toMatch(/Stop retrying/);
    expect(g.check('my_jobs', { a: 2 })).toBeNull();
    expect(stableJson({ b: 1, a: [undefined, { d: 1, c: 2 }] })).toBe('{"a":[null,{"c":2,"d":1}],"b":1}');
    expect(capResult('x'.repeat(MAX_TOOL_RESULT_CHARS + 1))).toMatch(/\[Truncated/);
    const b = new TurnBudget();
    b.start(0);
    expect(b.check(61_000)?.kind).toBe('update');
    expect(b.check(5 * 60_000)?.kind).toBe('stop');
  });

  it('writes the system prompt in the person\'s zone with what the tools can do, and reads finish', () => {
    const now = Date.UTC(2026, 11, 14, 15);
    const s = agentSystem({ zone: 'America/Sao_Paulo', locale: 'pt-BR' }, now, [{ name: 'my_jobs', title: 'My jobs and offers' }]);
    expect(s).toContain('America/Sao_Paulo');
    expect(s).toContain('12:00');
    expect(s).toContain('(pt-BR)');
    expect(s).toContain('my_jobs (My jobs and offers)');
    expect(agentSystem({ zone: 'Not/AZone' }, now, [])).toContain('time zone UTC');
    expect(capabilityLine([])).toMatch(/no tools/);
    expect(FINISH_DEF.function.name).toBe(FINISH_TOOL);
    expect(finishOf({ outcome: 'cant_do', line: ' no ' })).toEqual({ outcome: 'cant_do', line: 'no' });
    expect(finishOf({ outcome: 'done' })).toBeNull();
  });
});

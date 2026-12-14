// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// Code Mode's executor with a fake Worker Loader (workspace decision 0134 rule 8): the fake runs the very module the
// executor hands the loader, in this process, so these tests exercise the generated sandbox code, the dispatcher, the
// limits and the scan. The real isolate (no network, empty env, timeouts) is the plane's `wrangler dev` smoke test.
import { describe, expect, it } from 'vitest';

import { CONTRACT_VERSION } from '../src/catalogue/index.ts';
import { DEFAULT_CODE_LIMITS, isRunId, normalizeCode, runCode, sandboxId, type CodeRunHost, type CodeRunLimits, type SandboxCode } from '../src/codemode/executor.ts';
import { sha256Hex } from '../src/hash.ts';
import type { ToolResult } from '../src/types.ts';

class FakeRpcTarget {}

/** A loader that keeps what it was given and runs the module's class in-process (no RPC, no isolate). */
function fakeLoader() {
  const loaded: { id: string; code: SandboxCode }[] = [];
  return {
    loaded,
    get(id: string, getCode: () => SandboxCode | Promise<SandboxCode>) {
      return {
        getEntrypoint() {
          return {
            async evaluate(dispatcher: object) {
              const code = await getCode();
              loaded.push({ id, code });
              const source = code.modules[code.mainModule]!
                .replace('import { WorkerEntrypoint } from "cloudflare:workers";', 'const WorkerEntrypoint = class {};')
                .replace('export default class CofferdamCode', 'return class CofferdamCode');
              const Entry = new Function(source)() as new () => { evaluate(d: object): Promise<unknown> };
              return new Entry().evaluate(dispatcher);
            },
          };
        },
      };
    },
  };
}

const ok = (value: Record<string, unknown>): ToolResult => ({ status: 'ok', content: [{ type: 'text', text: 'ok' }], structuredContent: value, card: null });

function host(over: Partial<CodeRunHost> = {}) {
  const loader = fakeLoader();
  const seen: { name: string; args: unknown }[] = [];
  const h: CodeRunHost = {
    loader,
    runId: 'run-0001',
    RpcTarget: FakeRpcTarget,
    names: ['my_payments', 'my_jobs', 'explain'],
    call: async (name, args) => {
      seen.push({ name, args });
      if (name === 'my_payments') return ok({ received: [{ token: 'USDC', total: '1.5' }], countIn: 1 });
      if (name === 'my_jobs') return ok({ jobs: [{ title: 'Paint a fence' }] });
      return { status: 'error', content: [{ type: 'text', text: 'This tool reads the person’s own data.' }], isError: true, error: 'owner_required', card: null };
    },
    ...over,
  };
  return { h, loader, seen };
}

const limits = (over: Partial<CodeRunLimits> = {}): CodeRunLimits => ({ ...DEFAULT_CODE_LIMITS, wallMs: 2_000, ...over });

describe('runCode', () => {
  it('runs the code with cofferdam.* forwarded to the host and returns its value', async () => {
    const { h, seen } = host();
    const code = `const [p, j] = await Promise.all([cofferdam.my_payments({ period: 'week', direction: 'in' }), cofferdam.my_jobs()]);
      console.log('read', p.countIn);
      return { total: p.received[0].total, jobs: j.jobs.length };`;
    const r = await runCode(h, code, limits());
    expect(r).toMatchObject({ outcome: 'ok', result: { total: '1.5', jobs: 1 }, logs: ['read 1'], codeHash: sha256Hex(code), codeLength: code.length });
    expect(r.calls.map((c) => c.name).sort()).toEqual(['my_jobs', 'my_payments']);
    expect(seen).toContainEqual({ name: 'my_payments', args: { period: 'week', direction: 'in' } });
    expect(seen).toContainEqual({ name: 'my_jobs', args: {} });
  });

  it('loads a sandbox with no network and an empty env, under the contract version and the code hash', async () => {
    const { h, loader } = host();
    await runCode(h, 'return 1', limits({ cpuMs: 500, subRequests: 10 }));
    const [{ id, code }] = loader.loaded as [{ id: string; code: SandboxCode }];
    expect(id).toBe(sandboxId(sha256Hex('return 1'), 'run-0001'));
    expect(id).toBe(`cofferdam-codemode:${CONTRACT_VERSION}:${sha256Hex('return 1')}:run-0001`);
    expect(code.globalOutbound).toBeNull();
    expect(code.env).toEqual({});
    expect(code.limits).toEqual({ cpuMs: 500, subRequests: 10 });
    expect(JSON.stringify(code)).not.toMatch(/owner|root|token|secret/i);
  });

  it('turns a refused inner call into an Error the code may catch, starting with its code', async () => {
    const { h } = host();
    const r = await runCode(h, `try { await cofferdam.explain({ topic: 'fees' }); } catch (e) { return e.message; }`, limits());
    expect(r.result).toBe('owner_required: This tool reads the person’s own data.');
    const unknown = await runCode(h, `return await cofferdam.send_money({ amount: 5 })`, limits());
    expect(unknown).toMatchObject({ outcome: 'error' });
    expect(unknown.error).toMatch(/^unknown_tool/);
  });

  it('ends at maxCalls with run_limit and a partial result', async () => {
    const { h, seen } = host();
    const code = `const out = [];
      for (let i = 0; i < 5; i++) { try { out.push((await cofferdam.my_jobs()).jobs.length); } catch (e) { out.push(e.message.split(':')[0]); break; } }
      return out;`;
    const r = await runCode(h, code, limits({ maxCalls: 2 }));
    expect(r.outcome).toBe('run_limit');
    expect(r.result).toEqual([1, 1, 'run_limit']);
    expect(seen).toHaveLength(2);
    expect(r.calls.map((c) => c.status)).toEqual(['ok', 'ok', 'run_limit']);
  });

  it('withholds a result or a log line that joins clean fields into an identifier', async () => {
    const { h } = host();
    const joined = await runCode(h, `return '0x' + 'ab'.repeat(20)`, limits());
    expect(joined).toMatchObject({ outcome: 'withheld', logs: [] });
    expect(joined.result).toBeUndefined();
    const logged = await runCode(h, `console.log('1'.repeat(40)); return 'fine'`, limits());
    expect(logged).toMatchObject({ outcome: 'withheld', logs: [] });
    expect(JSON.stringify(logged)).not.toContain('1'.repeat(40));
  });

  it('caps the result and the log lines', async () => {
    const { h } = host();
    const r = await runCode(h, `for (let i = 0; i < 20; i++) console.log('line ' + i); return 'x'.repeat(100)`, limits({ maxResultChars: 50, maxLogChars: 30 }));
    expect(r.truncated).toBe(true);
    expect((r.result as string).length).toBe(51);
    expect(r.logs.at(-1)).toMatch(/more lines dropped/);
    expect(r.logs.join('').length).toBeLessThan(80);
  });

  it('holds maxCalls against 50 calls made in parallel', async () => {
    const { h, seen } = host();
    const slow: CodeRunHost = {
      ...h,
      call: async (name, args) => {
        seen.push({ name, args });
        await new Promise((resolve) => setTimeout(resolve, 5));
        return ok({ jobs: [] });
      },
    };
    const code = `const all = await Promise.allSettled(Array.from({ length: 50 }, () => cofferdam.my_jobs()));
      return all.map((s) => s.status === 'fulfilled' ? 'ok' : s.reason.message.split(':')[0]);`;
    const r = await runCode(slow, code, limits({ maxCalls: 2 }));
    expect(seen).toHaveLength(2);
    expect(r.outcome).toBe('run_limit');
    const out = r.result as string[];
    expect(out.filter((x) => x === 'ok')).toHaveLength(2);
    expect(out.filter((x) => x === 'run_limit')).toHaveLength(48);
    expect(r.calls.filter((c) => c.status === 'ok')).toHaveLength(2);
    expect(r.calls.filter((c) => c.status === 'run_limit')).toHaveLength(48);
  });

  it('scans the whole result and log lines before cutting them', async () => {
    const { h } = host();
    const id = `0x${'ab'.repeat(20)}`;
    // The cut at maxResultChars falls inside the identifier: the cut text alone would pass the scan.
    const straddle = await runCode(h, `return 'x'.repeat(30) + '${id}'`, limits({ maxResultChars: 40 }));
    expect(straddle).toMatchObject({ outcome: 'withheld', logs: [] });
    expect(straddle.result).toBeUndefined();
    expect(JSON.stringify(straddle)).not.toContain('abab');
    // A line past maxLogChars would be dropped by the cap; it is still found.
    const late = await runCode(h, `console.log('y'.repeat(30)); console.log('${id}'); return 'fine'`, limits({ maxLogChars: 35 }));
    expect(late).toMatchObject({ outcome: 'withheld', logs: [] });
    // And an error longer than its 500-character cut.
    const err = await runCode(h, `throw new Error('z'.repeat(490) + '${id}')`, limits());
    expect(err).toMatchObject({ outcome: 'withheld', logs: [] });
  });

  it('loads every run under its own id, so no warm isolate serves a second run', async () => {
    const { h, loader } = host();
    await runCode({ ...h, runId: 'run-a' }, 'return 1', limits());
    await runCode({ ...h, runId: 'run-b' }, 'return 1', limits());
    const ids = loader.loaded.map((l) => l.id);
    expect(ids).toEqual([`cofferdam-codemode:${CONTRACT_VERSION}:${sha256Hex('return 1')}:run-a`, `cofferdam-codemode:${CONTRACT_VERSION}:${sha256Hex('return 1')}:run-b`]);
    // The run id names the loader entry only: it never enters the sandbox's code or env.
    for (const l of loader.loaded) expect(JSON.stringify(l.code)).not.toMatch(/run-[ab]/);
  });

  it('refuses a missing, malformed or identifier-shaped run id before loading anything', async () => {
    const { h, loader } = host();
    for (const runId of [undefined, '', 'a:b', 'x'.repeat(65), `0x${'ab'.repeat(20)}`, '1'.repeat(40)]) {
      await expect(runCode({ ...h, runId } as unknown as CodeRunHost, 'return 1', limits())).rejects.toThrow(/run id/);
    }
    expect(loader.loaded).toHaveLength(0);
    expect(isRunId('3f2b8c1e-9a4d-4e57-8b1a-2c6d0e9f7a11')).toBe(true);
    expect(() => sandboxId(sha256Hex('x'), '')).toThrow(/run id/);
  });

  it('times out, and refuses every call once the run is over', async () => {
    const { h, seen } = host();
    const slow: CodeRunHost = {
      ...h,
      call: async (name, args) => {
        if (seen.length === 0) {
          seen.push({ name, args });
          await new Promise((resolve) => setTimeout(resolve, 200));
          return ok({ jobs: [] });
        }
        seen.push({ name, args });
        return ok({ jobs: [] });
      },
    };
    const r = await runCode(slow, `await cofferdam.my_jobs(); await cofferdam.my_jobs(); return 1`, limits({ wallMs: 50 }));
    expect(r).toMatchObject({ outcome: 'timeout', logs: [] });
    // The sandbox's later call meets a closed dispatcher.
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(seen).toHaveLength(1);
  });

  it('reports the code\'s own error, and takes a whole async function or a fenced block', async () => {
    const { h } = host();
    expect(await runCode(h, `throw new Error('no data')`, limits())).toMatchObject({ outcome: 'error', error: 'no data' });
    expect((await runCode(h, 'async () => { return 2; }', limits())).result).toBe(2);
    expect((await runCode(h, '```js\nreturn 3\n```', limits())).result).toBe(3);
    expect(normalizeCode('async function () { return 1 }')).toBe('return await (async function () { return 1 })();');
  });

  it('answers an error, never a throw, when the loader fails', async () => {
    const { h } = host({
      loader: {
        get() {
          throw new TypeError('no loader');
        },
      },
    });
    expect(await runCode(h, 'return 1', limits())).toMatchObject({ outcome: 'error', error: 'TypeError' });
  });
});

// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * Code Mode's executor (workspace decision 0134 rule 4): our own thin wrapper over a Worker Loader binding, after the
 * Coworkers fork's `appServer` (`coworkers/src/agents/bot-agent.ts`). The host (the plane's `src/codemode/`) passes
 * in its `LOADER` binding, the runtime's `RpcTarget` class and one function that makes an inner call through its
 * gateway; this file holds no data, no binding and no identity, and imports nothing of a runtime.
 *
 * The sandbox: a Dynamic Worker loaded under `cofferdam-codemode:<CONTRACT_VERSION>:<sha256 of the code>:<runId>`, so an
 * isolate never crosses contract versions, never runs two codes and never serves a second run: `get(id)` may hand back
 * a warm isolate for an id it has seen, whose module and global state would then carry one run's values (one person's
 * rows) into the next. The host's `runId` is required, opaque and never enters the sandbox: it names the loader entry
 * only. `globalOutbound: null`, so `fetch` and `connect` throw;
 * an empty `env`, so no binding, secret or `AI` is inside; optional `cpuMs` and `subRequests` limits; and a wall
 * timeout here, under the op's own.
 *
 * Inside, the code sees one object, `cofferdam`, whose functions forward to the host over an RpcTarget dispatcher: the
 * name and the arguments as JSON, nothing else. Who is calling is a closure on the host side, never in the sandbox.
 * The dispatcher refuses a name it was not given, counts the calls against `maxCalls` (past it: `run_limit`, and the
 * run ends with a partial result) and refuses every call once the run is over. A call's slot is taken before the host
 * is awaited, so calls made in parallel (`Promise.all`) cannot pass the cap.
 *
 * What leaves: the return value and the sandbox's `console.*` lines, scanned whole with `findIdentifier` (code can join
 * clean fields into an identifier), then capped, so a cut can never split an identifier past the scan; a hit withholds
 * the result and the lines whole. The lines are for the
 * model, never for a log. Cards are not taken from the code's return value: the host collects them from its own inner
 * results, so code cannot forge one.
 */

import { CONTRACT_VERSION } from '../catalogue/index.ts';
import { sha256Hex } from '../hash.ts';
import { findIdentifier } from '../identifiers.ts';
import type { ToolErrorCode, ToolResult } from '../types.ts';

// The runtime's timers, which every host here has (Workers, Node, Hermes); typed locally so the package needs no lib.
declare function setTimeout(callback: () => void, ms: number): unknown;
declare function clearTimeout(handle: unknown): void;

/** What the loader is handed: the shape of Workers' `WorkerCode`, with the fields this wrapper sets. */
export interface SandboxCode {
  compatibilityDate: string;
  mainModule: string;
  modules: Record<string, string>;
  /** Always empty: nothing of the host's environment enters the sandbox. */
  env: Record<string, never>;
  /** Always null: no network. */
  globalOutbound: null;
  limits?: { cpuMs?: number; subRequests?: number };
}

/** The host's Worker Loader binding, as far as this wrapper uses it (`env.LOADER`). */
export interface WorkerLoaderLike {
  get(id: string, getCode: () => SandboxCode | Promise<SandboxCode>): { getEntrypoint(name?: string): unknown };
}

/** The runtime's `RpcTarget` class (`cloudflare:workers`), passed in so this package never imports it. */
export type RpcTargetClass = abstract new () => object;

export interface CodeRunHost {
  loader: WorkerLoaderLike;
  /**
   * The run's own id, unique per run (a UUID): part of the loader id, so no warm isolate serves a second run. Opaque,
   * `[A-Za-z0-9_-]`, 1 to 64 characters, never an identifier of a person; it never enters the sandbox.
   */
  runId: string;
  RpcTarget: RpcTargetClass;
  /** The functions the code may call: the session's tools, already filtered (grant, owner, background). */
  names: readonly string[];
  /** One inner call through the host's gateway (`via: 'code'`), with every check a direct call has. */
  call(name: string, args: unknown): Promise<ToolResult>;
}

export interface CodeRunLimits {
  /** Inner calls one run may make; past it a call throws `run_limit` and the run ends with what it has. */
  maxCalls: number;
  /** The wall time of one run, under the op's own timeout. */
  wallMs: number;
  /** The most characters of the result's JSON that leave. */
  maxResultChars: number;
  /** The most characters of `console.*` lines that leave, all lines together. */
  maxLogChars: number;
  cpuMs?: number;
  subRequests?: number;
}

/** Development's limits until the agent eval sets them (decision 0134 rule 4, question 4). */
export const DEFAULT_CODE_LIMITS: CodeRunLimits = { maxCalls: 12, wallMs: 20_000, maxResultChars: 12_000, maxLogChars: 4_000, cpuMs: 1_000, subRequests: 50 };

export type CodeRunOutcome = 'ok' | 'error' | 'timeout' | 'run_limit' | 'withheld';

export interface CodeRunResult {
  outcome: CodeRunOutcome;
  /** The code's return value (JSON), when it finished and nothing was withheld. */
  result?: unknown;
  /** True when the result's JSON was cut at `maxResultChars` (then `result` is the cut text). */
  truncated?: boolean;
  /** The code's error or the run's, in words: never a value the code handled. */
  error?: string;
  logs: string[];
  /** Each inner call in order: the tool and how it ended. Never its arguments or result. */
  calls: { name: string; status: ToolResult['status'] | ToolErrorCode }[];
  /** For the audit line: the code's SHA-256 and length. Never the code. */
  codeHash: string;
  codeLength: number;
}

const RUN_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** True when `runId` may name a run: opaque, `[A-Za-z0-9_-]`, 1 to 64 characters, and no identifier. */
export function isRunId(runId: unknown): runId is string {
  return typeof runId === 'string' && RUN_ID.test(runId) && findIdentifier(runId) == null;
}

/** The loader id of one run of a code at this contract version. Throws on a missing or malformed run id. */
export function sandboxId(codeHash: string, runId: string): string {
  if (!isRunId(runId)) throw new TypeError('runCode needs a run id: [A-Za-z0-9_-], 1 to 64 characters');
  return `cofferdam-codemode:${CONTRACT_VERSION}:${codeHash}:${runId}`;
}

/** The code as a function body: fences dropped; a whole `async () => {…}` or `async function` is called. */
export function normalizeCode(code: string): string {
  let c = code.trim();
  const fenced = /^```[a-zA-Z]*\n([\s\S]*?)\n?```$/.exec(c);
  if (fenced) c = fenced[1]!.trim();
  if (/^async\s*(\(\s*\)\s*=>|function\b)/.test(c)) return `return await (${c})();`;
  return c;
}

const MAIN = 'cofferdam-code.js';

/** The sandbox's one module: the code as the body of an async function that sees only `cofferdam` and a console. */
export function sandboxModule(body: string): string {
  return [
    'import { WorkerEntrypoint } from "cloudflare:workers";',
    'const __run = async (cofferdam, console) => {',
    body,
    '};',
    'export default class CofferdamCode extends WorkerEntrypoint {',
    '  async evaluate(__dispatcher) {',
    '    const __logs = [];',
    '    const __text = (x) => { if (typeof x === "string") return x; try { return JSON.stringify(x); } catch { return String(x); } };',
    '    const __push = (level) => (...a) => { if (__logs.length < 100) __logs.push(level + a.map(__text).join(" ")); };',
    '    const __console = Object.freeze({ log: __push(""), info: __push(""), debug: __push(""), warn: __push("[warn] "), error: __push("[error] ") });',
    '    const cofferdam = new Proxy(Object.freeze({}), {',
    '      get(_, name) {',
    '        if (typeof name !== "string" || name === "then") return undefined;',
    '        return async (args) => {',
    '          const reply = JSON.parse(await __dispatcher.call(name, JSON.stringify(args === undefined ? {} : args)));',
    '          if (reply.error !== undefined) throw new Error(reply.error);',
    '          return reply.result;',
    '        };',
    '      },',
    '    });',
    '    try {',
    '      const value = await __run(cofferdam, __console);',
    '      return { ok: true, json: JSON.stringify(value === undefined ? null : value) ?? "null", logs: __logs };',
    '    } catch (err) {',
    '      return { ok: false, error: String((err && err.message) || err), logs: __logs };',
    '    }',
    '  }',
    '}',
  ].join('\n');
}

interface SandboxReply {
  ok: boolean;
  json?: string;
  error?: string;
  logs?: unknown;
}

/** The text of a failed inner result, as the code's `Error` reads it: its code first. */
function errorOf(r: ToolResult): string {
  const text = r.content.map((c) => c.text).join(' ').trim();
  const code = r.status === 'confirmation_required' ? 'confirmation_required' : (r.error ?? 'unavailable');
  return text ? `${code}: ${text}` : code;
}

/** One run of `code` in a fresh sandbox, its inner calls through `host.call`. */
export async function runCode(host: CodeRunHost, code: string, limits: CodeRunLimits = DEFAULT_CODE_LIMITS): Promise<CodeRunResult> {
  const codeHash = sha256Hex(code);
  if (!isRunId(host.runId)) throw new TypeError('runCode needs a run id: [A-Za-z0-9_-], 1 to 64 characters');
  const calls: CodeRunResult['calls'] = [];
  const base = { codeHash, codeLength: code.length, calls };
  const offered = new Set(host.names);
  let open = true;
  let limited = false;
  let used = 0;

  // The dispatcher is built on the runtime's own RpcTarget, so the sandbox receives a stub and nothing else of the host.
  const Base = host.RpcTarget as unknown as new () => object;
  class Dispatcher extends Base {
    async call(name: unknown, argsJson: unknown): Promise<string> {
      if (!open) return JSON.stringify({ error: 'run_limit: the run has ended' });
      if (typeof name !== 'string' || !offered.has(name)) return JSON.stringify({ error: 'unknown_tool: there is no such cofferdam function' });
      // The slot is taken here, before any await, so parallel calls cannot all pass the check.
      if (used >= limits.maxCalls) {
        limited = true;
        calls.push({ name, status: 'run_limit' });
        return JSON.stringify({ error: `run_limit: this run may make ${limits.maxCalls} calls` });
      }
      used += 1;
      const entry: CodeRunResult['calls'][number] = { name, status: 'unavailable' };
      calls.push(entry);
      let args: unknown;
      try {
        args = typeof argsJson === 'string' ? JSON.parse(argsJson) : {};
      } catch {
        args = { _unparsed: true };
      }
      let result: ToolResult;
      try {
        result = await host.call(name, args);
      } catch {
        result = { status: 'error', content: [{ type: 'text', text: 'The tool failed.' }], isError: true, error: 'unavailable', card: null };
      }
      entry.status = result.status === 'ok' ? 'ok' : (result.error ?? result.status);
      if (result.status !== 'ok') return JSON.stringify({ error: errorOf(result) });
      return JSON.stringify({ result: result.structuredContent ?? { text: result.content.map((c) => c.text).join('\n') } });
    }
  }

  const sandboxCode: SandboxCode = {
    compatibilityDate: '2026-09-01',
    mainModule: MAIN,
    modules: { [MAIN]: sandboxModule(normalizeCode(code)) },
    env: {},
    globalOutbound: null,
    ...(limits.cpuMs != null || limits.subRequests != null
      ? { limits: { ...(limits.cpuMs != null ? { cpuMs: limits.cpuMs } : {}), ...(limits.subRequests != null ? { subRequests: limits.subRequests } : {}) } }
      : {}),
  };

  let timer: unknown;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), limits.wallMs);
  });
  let reply: SandboxReply | 'timeout';
  try {
    const worker = host.loader.get(sandboxId(codeHash, host.runId), () => sandboxCode);
    const entry = worker.getEntrypoint() as { evaluate(dispatcher: object): Promise<SandboxReply> };
    reply = await Promise.race([entry.evaluate(new Dispatcher()), timeout]);
  } catch (err) {
    reply = { ok: false, error: err instanceof Error ? err.name : 'error', logs: [] };
  } finally {
    clearTimeout(timer);
    open = false;
  }

  if (reply === 'timeout') return { ...base, outcome: 'timeout', error: `The run took longer than ${limits.wallMs} ms.`, logs: [] };

  const lines = Array.isArray(reply.logs) ? reply.logs.filter((l): l is string => typeof l === 'string') : [];
  const rawError = reply.ok ? undefined : typeof reply.error === 'string' ? reply.error : 'error';
  // Scanned whole, before any cut: an identifier straddling `maxResultChars` or `maxLogChars` is still found. A result,
  // a line or the error that carries one withholds everything the code produced.
  const json = reply.ok && typeof reply.json === 'string' ? reply.json : undefined;
  if ((json !== undefined && findIdentifier(json)) || findIdentifier(lines) || (rawError && findIdentifier(rawError))) {
    return { ...base, outcome: 'withheld', error: 'Cofferdam withheld this result.', logs: [] };
  }
  const logs = capLines(lines, limits.maxLogChars);
  let result: unknown;
  let truncated = false;
  if (json !== undefined) {
    if (json.length > limits.maxResultChars) {
      result = `${json.slice(0, limits.maxResultChars)}…`;
      truncated = true;
    } else {
      try {
        result = JSON.parse(json);
      } catch {
        result = null;
      }
    }
  }
  const error = rawError?.slice(0, 500);
  // The parsed value is scanned too (keys included), as a second pass over what leaves.
  if (findIdentifier(result)) return { ...base, outcome: 'withheld', error: 'Cofferdam withheld this result.', logs: [] };
  const outcome: CodeRunOutcome = limited ? 'run_limit' : reply.ok ? 'ok' : 'error';
  return { ...base, outcome, ...(result !== undefined ? { result } : {}), ...(truncated ? { truncated } : {}), ...(error ? { error } : {}), logs };
}

/** The lines, in order, until `max` characters; the rest dropped with one marker line. */
function capLines(lines: readonly string[], max: number): string[] {
  const out: string[] = [];
  let used = 0;
  for (const line of lines) {
    if (used + line.length > max) {
      out.push(`[${lines.length - out.length} more lines dropped]`);
      break;
    }
    out.push(line);
    used += line.length;
  }
  return out;
}

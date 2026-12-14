// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The model-facing half of the loop (workspace decision 0134 rule 2): tools as an OpenAI-style function list, and a
 * model's answer read back into tool calls and text, for OpenAI-style and legacy Workers AI shapes alike. Pure: the
 * call to the model is the host's (on the plane, the inference seam through a gateway that cannot store).
 */

import type { JsonSchema } from '../schema.ts';

/** One tool as the model is offered it. */
export interface FunctionDef {
  type: 'function';
  function: { name: string; description: string; parameters: JsonSchema | Record<string, unknown> };
}

/** The tools as an OpenAI-style function list (specs and descriptors alike). */
export function toolDefs(tools: readonly { name: string; description: string; inputSchema: JsonSchema }[]): FunctionDef[] {
  return tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
}

/** One tool call a model asked for. Arguments that are not JSON read as `{ _unparsed: true }`, which no schema takes. */
export interface ToolCallOut {
  id: string;
  name: string;
  args: unknown;
}

/** The tool calls of an OpenAI-style or legacy Workers AI answer. */
export function toolCallsOf(res: unknown): ToolCallOut[] {
  const r = (res ?? {}) as { choices?: { message?: { tool_calls?: unknown[] } }[]; tool_calls?: unknown[] };
  const raw = r.choices?.[0]?.message?.tool_calls ?? r.tool_calls ?? [];
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c, i) => {
    const call = (c ?? {}) as { id?: unknown; name?: unknown; arguments?: unknown; function?: { name?: unknown; arguments?: unknown } };
    const name = call.function?.name ?? call.name;
    if (typeof name !== 'string' || !name) return [];
    const rawArgs = call.function?.arguments ?? call.arguments ?? {};
    let args: unknown = rawArgs;
    if (typeof rawArgs === 'string') {
      try {
        args = rawArgs.trim() ? JSON.parse(rawArgs) : {};
      } catch {
        args = { _unparsed: true };
      }
    }
    return [{ id: typeof call.id === 'string' && call.id ? call.id : `call_${i}`, name, args }];
  });
}

/** The text of an answer, OpenAI-style or legacy. */
export function textOf(res: unknown): string {
  const r = (res ?? {}) as { choices?: { message?: { content?: unknown } }[]; response?: unknown };
  const text = r.choices?.[0]?.message?.content ?? r.response;
  return typeof text === 'string' ? text : '';
}

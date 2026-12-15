// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * A tool's spec (workspace decision 0134 rule 2): everything about a tool but how it runs. The plane pairs each spec
 * with its executor (its runner, keyed by `name`); every consumer reads the spec alone. A spec is add-only (rule 7):
 * a name is never renamed or reused, inputs gain only optional fields, outputs gain only fields, and a breaking change
 * is a new name or a new card version.
 */

import type { GrantScope } from './grants.ts';
import type { JsonSchema } from './schema.ts';
import type { BudgetClass, CardRef, CardType, ToolAudience, ToolDescriptor, ToolMark } from './types.ts';

/** `_I` documents the input `inputSchema` describes (a runner's argument type); the spec itself never reads it. */
export interface ToolSpec<_I = unknown, O = unknown> {
  /** Lower snake case, unique in the catalogue, never renamed or reused. */
  name: string;
  title: string;
  /** What the tool does, for a model, and what it never does (a test holds every spec to a "never" sentence). */
  description: string;
  mark: ToolMark;
  budget: BudgetClass;
  /** The card its `structuredContent` draws as, with its version, or null for text only. */
  card: CardRef | null;
  audience: ToolAudience;
  /**
   * True for a tool that reads the person's own data (`my_schedule`, `my_jobs`, `my_payments`): the plane lists and
   * runs it only for a session it built with the person's account, and it refuses `owner_required` otherwise. The
   * account itself never appears here, in a schema or in a result.
   */
  needsOwner: boolean;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  /**
   * True for a tool that reaches the open web (`browse`, workspace decision 0136 C7.3); omitted means false. MCP's
   * `openWorldHint`. Added in contract 1.1.0, optional, so the specs of 1.0.0 hash as they did.
   */
  openWorldHint?: boolean;
  /**
   * A grant scope the tool needs on top of the one its mark needs (`scopeFor`): `browse` for `browse` (0136 C7.2), so a
   * `read` grant alone never reaches it. Omitted for every tool of 1.0.0. `checkGrant` enforces it.
   */
  scope?: Exclude<GrantScope, 'read' | 'draft'>;
  /**
   * Whether a host may offer the tool in a background run (a routine) at all. A hint: `decide` still blocks every
   * draft there, and `browse` is offered in a routine only when the person turned it on for that bot (0136 C2.6).
   * Omitted for every tool of 1.0.0.
   */
  background?: boolean;
  /** The result's text form, for hosts with no cards and for a model: total on every valid output. */
  text(output: O): string;
}

/** Any spec, whatever its input and output. */
export type AnyToolSpec = ToolSpec<never, never>;

/** The card's name in a ref (`job_draft@1` → `job_draft`), as MCP descriptors and results carry it. */
export function cardTypeOf(ref: CardRef | null): CardType | null {
  return ref ? (ref.slice(0, ref.lastIndexOf('@')) as CardType) : null;
}

/** The card's version in a ref (`job_draft@1` → 1). */
export function cardVersionOf(ref: CardRef): number {
  return Number(ref.slice(ref.lastIndexOf('@') + 1));
}

/** What a client is told about a spec: MCP's `tools/list` entry. */
export function describeSpec(
  spec: Pick<ToolSpec, 'name' | 'title' | 'description' | 'mark' | 'budget' | 'card' | 'inputSchema' | 'outputSchema' | 'openWorldHint'>,
): ToolDescriptor {
  return {
    name: spec.name,
    title: spec.title,
    description: spec.description,
    inputSchema: spec.inputSchema,
    outputSchema: spec.outputSchema,
    annotations: { readOnlyHint: spec.mark === 'read', destructiveHint: false, idempotentHint: spec.mark === 'read' && spec.openWorldHint !== true, openWorldHint: spec.openWorldHint === true },
    mark: spec.mark,
    budget: spec.budget,
    card: cardTypeOf(spec.card),
  };
}

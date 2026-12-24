// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The catalogue (workspace decision 0134 rules 2 and 7): every Cofferdam tool's spec, in the order a client lists
 * them, its contract version and its hash. One place to add a tool: a spec here and a runner on the plane, in one
 * commit. The plane serves the catalogue at runtime (`list`, `describeSurface`), so a consumer that pins an older
 * commit still calls the plane's tools.
 *
 * `CONTRACT_VERSION` is semver and moves with the hash: `CONTRACT_HISTORY` records each version's hash, append-only,
 * and a test fails when the catalogue's hash is not the one recorded for the current version.
 */

import { sha256Hex, stableJson } from '../hash.ts';
import type { AnyToolSpec } from '../spec.ts';
import { browse } from './browse.ts';
import { draftJob } from './draftJob.ts';
import { explain } from './explain.ts';
import { handOff } from './handOff.ts';
import { getPlan, getUnlocks, getUsage } from './ledger.ts';
import { myJobs } from './myJobs.ts';
import { myPayments } from './myPayments.ts';
import { mySchedule } from './mySchedule.ts';

/** Every tool, in the order a client lists them. */
export const CATALOGUE: readonly AnyToolSpec[] = [
  draftJob,
  explain,
  handOff,
  getUnlocks,
  getPlan,
  getUsage,
  mySchedule,
  myJobs,
  myPayments,
];

/**
 * The tools a host offers only behind a flag and a grant scope of their own (contract 1.1.0, workspace decision 0136
 * C7-C8): `browse` (flag `COMPUTER_USE`, scope `browse`). They are in the contract (its hash, `specOf`) but not in
 * `CATALOGUE`, so a host that lists and runs `CATALOGUE` (with a runner per entry) is unchanged until it opts in by
 * mapping these with their runners; they are never in Code Mode's declarations.
 */
export const GATED_CATALOGUE: readonly AnyToolSpec[] = [browse];

/** Every spec of the contract: `CATALOGUE`, then `GATED_CATALOGUE`. What `catalogueHash()` covers by default. */
export const CONTRACT_SPECS: readonly AnyToolSpec[] = [...CATALOGUE, ...GATED_CATALOGUE];

/** The surface's contract version (semver), carried by every `list` and `describeSurface` reply and the sandbox's id. */
export const CONTRACT_VERSION = '1.3.0';

/**
 * Each contract version's catalogue hash, append-only: a change to any spec changes the hash, so it needs a new
 * version here (a minor for an added tool or field, a major for what rule 7 forbids, which is a new name instead).
 */
export const CONTRACT_HISTORY: Readonly<Record<string, string>> = {
  '1.0.0': '01f62b99fa92aa809c3afaf233e4228112f6952d5d16e4e9c68c8c24864f0cac',
  // 1.1.0 (decision 0136 C7): `browse` (gated), budget `compute`, scope `browse`, the optional `openWorldHint`,
  // `scope` and `background` fields; `CATALOGUE`'s own specs hash as in 1.0.0.
  '1.1.0': '74e4dfe3012b83b0bc980f3bb3601cf1c5b9838c975b13f0414c1be53a7910e5',
  // 1.2.0: optional per-payment `items` (direction, amount, token, local time; never addresses or hashes) on `my_payments`.
  '1.2.0': '34825de028aa9e2124e554dad9c007e8a5a10af61bafb29e3bb944373300b754',
  // 1.3.0: `draft_job` drafts a pay in BRS as well as USDC: the optional input `settings.currency`, and `job_draft@2` for
  // a draft in BRS. A draft in USDC is `job_draft@1` as it was.
  '1.3.0': '528e44f04eb386ec35a5367bef22b0c9fb3649a7ac2a850996f7612eea28a627',
};

/** What of a spec the hash covers: everything a model or a client is told, never the text function's code. */
export function specFacts(spec: AnyToolSpec) {
  const { name, title, description, mark, budget, card, audience, needsOwner, inputSchema, outputSchema, openWorldHint, scope, background } = spec;
  // The fields 1.1.0 added count only when a spec sets them, so a spec of 1.0.0 hashes as it did.
  return {
    name,
    title,
    description,
    mark,
    budget,
    card,
    audience,
    needsOwner,
    inputSchema,
    outputSchema,
    ...(openWorldHint !== undefined ? { openWorldHint } : {}),
    ...(scope !== undefined ? { scope } : {}),
    ...(background !== undefined ? { background } : {}),
  };
}

/** The hash of a list of specs (the whole contract by default): SHA-256 over their stable JSON, lower-case hex. */
export function catalogueHash(specs: readonly AnyToolSpec[] = CONTRACT_SPECS): string {
  return sha256Hex(stableJson(specs.map(specFacts)));
}

const BY_NAME = new Map(CONTRACT_SPECS.map((s) => [s.name, s]));

/** The spec of a tool, gated ones included, or undefined when the contract has none by that name. */
export function specOf(name: string): AnyToolSpec | undefined {
  return BY_NAME.get(name);
}

export { browse, draftJob, explain, getPlan, getUnlocks, getUsage, handOff, myJobs, myPayments, mySchedule };

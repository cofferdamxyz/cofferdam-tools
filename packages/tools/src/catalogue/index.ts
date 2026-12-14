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

/** The surface's contract version (semver), carried by every `list` and `describeSurface` reply and the sandbox's id. */
export const CONTRACT_VERSION = '1.0.0';

/**
 * Each contract version's catalogue hash, append-only: a change to any spec changes the hash, so it needs a new
 * version here (a minor for an added tool or field, a major for what rule 7 forbids, which is a new name instead).
 */
export const CONTRACT_HISTORY: Readonly<Record<string, string>> = {
  '1.0.0': '01f62b99fa92aa809c3afaf233e4228112f6952d5d16e4e9c68c8c24864f0cac',
};

/** What of a spec the hash covers: everything a model or a client is told, never the text function's code. */
export function specFacts(spec: AnyToolSpec) {
  const { name, title, description, mark, budget, card, audience, needsOwner, inputSchema, outputSchema } = spec;
  return { name, title, description, mark, budget, card, audience, needsOwner, inputSchema, outputSchema };
}

/** The hash of a list of specs (the catalogue by default): SHA-256 over their stable JSON, lower-case hex. */
export function catalogueHash(specs: readonly AnyToolSpec[] = CATALOGUE): string {
  return sha256Hex(stableJson(specs.map(specFacts)));
}

const BY_NAME = new Map(CATALOGUE.map((s) => [s.name, s]));

/** The spec of a tool, or undefined when the catalogue has none by that name. */
export function specOf(name: string): AnyToolSpec | undefined {
  return BY_NAME.get(name);
}

export { draftJob, explain, getPlan, getUnlocks, getUsage, handOff, myJobs, myPayments, mySchedule };

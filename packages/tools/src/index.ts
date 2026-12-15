// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `@cofferdam/tools` (workspace decision 0134 rules 2 and 12): the Cofferdam tool surface, pure. The schema subset and
 * the identifier scan, the contract types and grants, the catalogue of specs, the one action vocabulary, the card
 * documents and readers, the agent loop's pure half and Code Mode. No React, no `node:*`, no `cloudflare:*`, no
 * runtime dependency; the plane keeps its executors, the grant resolver and the account a session reads for.
 */

export * from './schema.ts';
export * from './identifiers.ts';
export * from './types.ts';
export * from './spec.ts';
export * from './grants.ts';
export * from './hash.ts';
export * from './constants.ts';
export * from './time.ts';
export * from './actions.ts';
export * from './flags.ts';

export * from './catalogue/index.ts';
export * from './catalogue/draftJob.ts';
export * from './catalogue/explain.ts';
export * from './catalogue/handOff.ts';
export * from './catalogue/ledger.ts';
export * from './catalogue/mySchedule.ts';
export * from './catalogue/myJobs.ts';
export * from './catalogue/myPayments.ts';
export * from './catalogue/browse.ts';

export * from './cards/contract.ts';
export { CARD_STRINGS, cardText, type CardStringKey } from './cards/strings.ts';
export * from './cards/time.ts';
export * from './cards/schedule.ts';
export * from './cards/nextUp.ts';
export * from './cards/agentRun.ts';
export * from './cards/webSources.ts';
export * from './cards/x402.ts';
export * from './cards/registry.ts';

export * from './loop/model.ts';
export * from './loop/guards.ts';
export * from './loop/policy.ts';
export * from './loop/prompt.ts';

export * from './codemode/declarations.ts';
export * from './codemode/surface.ts';
export * from './codemode/executor.ts';

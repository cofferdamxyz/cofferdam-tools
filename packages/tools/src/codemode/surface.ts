// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * What a model sees of the surface (workspace decision 0134 rules 1 and 4): the `cofferdam.*` declarations and one
 * prompt fragment, for the specs a session may call, with the contract version and the hash of those specs. The
 * plane filters the specs (grant, owner, background) and serves this as `describeSurface`; the same function makes
 * the description of the one Code Mode tool, `cofferdam_code`, wherever it is offered.
 */

import { catalogueHash, CONTRACT_VERSION } from '../catalogue/index.ts';
import type { FunctionDef } from '../loop/model.ts';
import type { AnyToolSpec } from '../spec.ts';
import { declarationsOf } from './declarations.ts';

/** The one function a model is offered when Code Mode is on for its op. */
export const CODE_TOOL = 'cofferdam_code';

/** The most characters of code one `cofferdam_code` call may carry. */
export const CODE_MAX_CHARS = 8_000;

/** The prompt fragment: how to write a run, before the declarations. */
export const CODE_MODE_PROMPT = [
  `Give ${CODE_TOOL} the body of an async JavaScript function: await the cofferdam calls below (Promise.all when independent) and return a small object or string, no markdown.`,
  'Only these functions exist: no network, imports or timers. Calls are checked and limited as yours are; past the run\'s limit one throws "run_limit".',
  'A refused or failed call throws an Error whose message starts with its code: a failed read means tell the person what could not be read; do not retry it.',
  'Results never carry an identifier; never build one.',
].join('\n');

export interface Surface {
  version: string;
  /** The hash of the specs described, so a consumer can tell when the surface changed. */
  hash: string;
  declarations: string;
  prompt: string;
}

/** The surface for these specs (already filtered to the session): the version, their hash, the declarations, the prompt. */
export function describeSurface(specs: readonly AnyToolSpec[]): Surface {
  const declarations = declarationsOf(specs, { version: CONTRACT_VERSION });
  return { version: CONTRACT_VERSION, hash: catalogueHash(specs), declarations, prompt: `${CODE_MODE_PROMPT}\n\n${declarations}` };
}

/** `cofferdam_code` as the model is offered it: its description is the surface's prompt and declarations. */
export function codeToolDef(surface: Pick<Surface, 'prompt'>): FunctionDef {
  return {
    type: 'function',
    function: {
      name: CODE_TOOL,
      description: surface.prompt,
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['code'],
        properties: { code: { type: 'string', minLength: 1, maxLength: CODE_MAX_CHARS, description: 'The body of an async function that calls cofferdam.* and returns the result.' } },
      },
    },
  };
}

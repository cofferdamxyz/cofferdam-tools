// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The one policy (workspace decisions 0133 rule 5.3 and 0134 rule 3): every tool call an agent, the chat's tool step
 * or a Code Mode run makes is `allow`, `ask` or `block`, decided here and nowhere else.
 *
 *  - A tool not in the catalogue is `block`, never `ask`: it is never run, and an invented name never reaches a card.
 *    The policy fails closed.
 *  - A tool the session was not offered is `block`, whatever its mark: a read of another audience's and a draft alike.
 *    The caller always says whether it was offered; there is no default.
 *  - An offered `read` is `allow`.
 *  - An offered `draft` is `ask`: it becomes a proposal the person confirms with a passkey, never a call that changes anything
 *    (decision 0024).
 *  - A background run (a routine) has nobody to ask, so every `ask` there is a `block`.
 */

import type { ToolMark } from '../types.ts';

export type Policy = 'allow' | 'ask' | 'block';

export interface PolicyInput {
  /** The catalogue's mark for the tool, or null when the catalogue has no such tool. */
  mark: ToolMark | null;
  background: boolean;
  /** True only when the session was offered this tool (any mark). Required: an unoffered tool is never run or asked. */
  offered: boolean;
}

export function decide({ mark, background, offered }: PolicyInput): Policy {
  if (mark == null || offered !== true) return 'block';
  if (mark === 'read') return 'allow';
  if (mark === 'draft') return background ? 'block' : 'ask';
  return 'block';
}

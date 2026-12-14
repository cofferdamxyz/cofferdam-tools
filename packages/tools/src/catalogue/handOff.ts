// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `hand_off(intent)`: what an agent answers when the person must act in the Cofferdam app (decision 0085's ruling
 * (b); 0106 rule 7). The intent and a link, nothing else: no amount, no recipient, no job, no address. The intents
 * are `actions.ts`' hand-off vocabulary.
 */

import { HAND_OFF_INTENTS, type HandOffIntent } from '../actions.ts';
import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';

export interface HandOff {
  card: 'hand_off';
  v: 1;
  intent: HandOffIntent;
  title: string;
  link: string;
}

const INPUT: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['intent'],
  properties: {
    intent: {
      type: 'string',
      enum: Object.keys(HAND_OFF_INTENTS),
      description: 'What the person must do in the Cofferdam app.',
    },
  },
};

export const HAND_OFF_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['card', 'v', 'intent', 'title', 'link'],
  properties: {
    card: { const: 'hand_off' },
    v: { const: 1 },
    intent: { enum: Object.keys(HAND_OFF_INTENTS) },
    title: { type: 'string' },
    link: { type: 'string', pattern: '^https://' },
  },
};

export const handOffText = (v: HandOff): string => `${v.title}: ${v.link}`;

export const handOff: ToolSpec<{ intent: HandOffIntent }, HandOff> = {
  name: 'hand_off',
  title: 'Hand off to the Cofferdam app',
  description:
    'Gives the person a link to finish a step in the Cofferdam app: funding a job, choosing or accepting a worker, checking a job out, sending, adding or withdrawing money, or approving a role grant. Use it whenever the person asks for one of these. It never performs the step, never carries an amount, a recipient or an address, and never signs: the person does that in the app with their passkey.',
  mark: 'read',
  budget: 'none',
  card: 'hand_off@1',
  audience: 'signed_in',
  needsOwner: false,
  inputSchema: INPUT,
  outputSchema: HAND_OFF_SCHEMA,
  text: handOffText,
};

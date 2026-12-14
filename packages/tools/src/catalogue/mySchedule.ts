// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `my_schedule(range)`'s spec: the person's own schedule blocks for today, tomorrow, the seven days from today, or the
 * next ones (decision 0133 rule 4). The plane's executor reads the person's schedule from the session it built and
 * reduces each block to its local day and times, a plain label, its state and whether a change waits; never an
 * Assignment id, a block key, the log's hash or the sealed detail.
 */

import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';
import { SCHEDULE_RANGES, type ScheduleRange } from '../time.ts';

/** The most blocks one answer carries. */
export const MAX_SCHEDULE_BLOCKS = 40;
/** How many blocks `next` answers. */
export const NEXT_BLOCKS = 3;

export interface ScheduleBlockView {
  day: string;
  weekday: string;
  start: string;
  end: string;
  /** The local day the block ends on, when it is not the day it starts. */
  endDay: string | null;
  label: string;
  state: string;
  place: 'onsite' | 'remote';
  changePending: boolean;
  /** Leave or absence marked over the block, or null. */
  off: 'leave' | 'absence' | null;
}

export interface MySchedule {
  range: ScheduleRange;
  zone: string;
  from: string;
  to: string;
  blocks: ScheduleBlockView[];
  count: number;
  truncated: boolean;
}

export function myScheduleText(v: MySchedule): string {
  if (!v.blocks.length) {
    return v.range === 'next' ? `Nothing on the schedule in the next 30 days (${v.zone}).` : `Nothing on the schedule from ${v.from} to ${v.to} (${v.zone}).`;
  }
  const lines = v.blocks.map((b) => {
    const until = b.endDay ? `${b.endDay} ${b.end}` : b.end;
    const extra = [b.state, b.changePending ? 'change pending' : null, b.off].filter(Boolean).join(', ');
    return `- ${b.weekday} ${b.day} ${b.start}–${until}: ${b.label} (${extra})`;
  });
  const head = v.range === 'next' ? `Next on the schedule (${v.zone}):` : `Schedule from ${v.from} to ${v.to} (${v.zone}):`;
  return [head, ...lines, ...(v.truncated ? [`…and ${v.count - v.blocks.length} more.`] : [])].join('\n');
}

const INPUT: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['range'],
  properties: {
    range: { type: 'string', enum: [...SCHEDULE_RANGES], description: 'today, tomorrow, week (the seven days from today) or next (the next blocks coming up).' },
  },
};

const BLOCK: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['day', 'weekday', 'start', 'end', 'endDay', 'label', 'state', 'place', 'changePending', 'off'],
  properties: {
    day: { type: 'string' },
    weekday: { type: 'string' },
    start: { type: 'string' },
    end: { type: 'string' },
    endDay: { type: ['string', 'null'] },
    label: { type: 'string' },
    state: { type: 'string' },
    place: { type: 'string', enum: ['onsite', 'remote'] },
    changePending: { type: 'boolean' },
    off: { type: ['string', 'null'], enum: ['leave', 'absence', null] },
  },
};

export const MY_SCHEDULE_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['range', 'zone', 'from', 'to', 'blocks', 'count', 'truncated'],
  properties: {
    range: { type: 'string', enum: [...SCHEDULE_RANGES] },
    zone: { type: 'string' },
    from: { type: 'string' },
    to: { type: 'string' },
    blocks: { type: 'array', items: BLOCK, maxItems: MAX_SCHEDULE_BLOCKS },
    count: { type: 'integer' },
    truncated: { type: 'boolean' },
  },
};

export const mySchedule: ToolSpec<{ range: ScheduleRange }, MySchedule> = {
  name: 'my_schedule',
  title: 'My schedule',
  description:
    'Reads the person’s own schedule: the blocks of today, tomorrow, the seven days from today, or the next ones coming up, each with its local day and times in the person’s time zone, a plain label (a job, an own entry, busy, a company shift; on site or remote), its state and whether a change is waiting. It never shows the private detail of an entry, an identifier or anyone else’s schedule, and never changes anything.',
  mark: 'read',
  budget: 'none',
  card: null,
  audience: 'signed_in',
  needsOwner: true,
  inputSchema: INPUT,
  outputSchema: MY_SCHEDULE_SCHEMA,
  text: myScheduleText,
};

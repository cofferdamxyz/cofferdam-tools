// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `my_jobs()`'s spec: the person's own jobs and offers (decisions 0064 and 0133). As a hirer: the jobs it requested,
 * open, choosing, waiting for it to award, awarded or unfilled. As a worker: the offers to answer, accepted, or chosen
 * and waiting for the award. The plane's executor reads them from the session it built and reduces each row; never an
 * escrow, a job or offer id, a worker, a hirer, an inbox or the terms' thread commitment.
 */

import type { JsonSchema } from '../schema.ts';
import type { ToolSpec } from '../spec.ts';

export const JOB_STATES = [
  // hirer
  'open',
  'choosing',
  'award_due',
  'awarded',
  'unfilled',
  // worker
  'offer_to_answer',
  'accepted_waiting',
  'chosen_waiting_award',
] as const;
export type JobState = (typeof JOB_STATES)[number];

export interface JobView {
  role: 'hirer' | 'worker';
  state: JobState;
  title: string;
  pay: { amount: string; token: string } | null;
  start: string | null;
  end: string | null;
  scope: 'onsite' | 'remote' | null;
  /** By when the person must act (answer, award) or the window closes, local; null when nothing is due. */
  dueBy: string | null;
  /** For an open job: how many workers accepted so far. */
  accepts: number | null;
}

export interface MyJobs {
  zone: string;
  jobs: JobView[];
}

export function myJobsText(v: MyJobs): string {
  if (!v.jobs.length) return 'No open jobs or offers.';
  return v.jobs
    .map((j) => {
      const pay = j.pay ? `, ${j.pay.amount} ${j.pay.token}` : '';
      const when = j.start ? `, starts ${j.start}${j.end ? ` until ${j.end}` : ''}` : '';
      const due = j.dueBy ? `, due by ${j.dueBy}` : '';
      const accepts = j.accepts !== null && j.accepts > 0 ? `, ${j.accepts} accepted` : '';
      return `- As ${j.role}: ${j.title} (${j.state.replace(/_/g, ' ')}${pay}${when}${due}${accepts})`;
    })
    .concat(`Times in ${v.zone}.`)
    .join('\n');
}

const INPUT: JsonSchema = { type: 'object', additionalProperties: false, properties: {} };

const JOB: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['role', 'state', 'title', 'pay', 'start', 'end', 'scope', 'dueBy', 'accepts'],
  properties: {
    role: { type: 'string', enum: ['hirer', 'worker'] },
    state: { type: 'string', enum: [...JOB_STATES] },
    title: { type: 'string' },
    pay: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: ['amount', 'token'],
      properties: { amount: { type: 'string' }, token: { type: 'string' } },
    },
    start: { type: ['string', 'null'] },
    end: { type: ['string', 'null'] },
    scope: { type: ['string', 'null'], enum: ['onsite', 'remote', null] },
    dueBy: { type: ['string', 'null'] },
    accepts: { type: ['integer', 'null'] },
  },
};

export const MY_JOBS_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['zone', 'jobs'],
  properties: { zone: { type: 'string' }, jobs: { type: 'array', items: JOB } },
};

export const myJobs: ToolSpec<Record<string, never>, MyJobs> = {
  name: 'my_jobs',
  title: 'My jobs and offers',
  description:
    'Reads the person’s own jobs and offers: as a hirer, the jobs they requested (open, choosing among accepts, waiting for them to award, awarded, unfilled); as a worker, the offers to answer, accepted, or chosen and waiting for the award. Each with its title, pay and token, start and end in the person’s time zone, scope and the deadline that matters. It never shows who the other side is, an identifier or an escrow, and never accepts, declines, awards or changes anything.',
  mark: 'read',
  budget: 'none',
  card: null,
  audience: 'signed_in',
  needsOwner: true,
  inputSchema: INPUT,
  outputSchema: MY_JOBS_SCHEMA,
  text: myJobsText,
};

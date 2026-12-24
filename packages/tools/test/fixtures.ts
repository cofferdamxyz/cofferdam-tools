// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/** One valid output per tool in the catalogue (synthetic), for the text forms and the schemas. */
export const OUTPUTS: Record<string, Record<string, unknown>[]> = {
  draft_job: [
    {
      card: 'job_draft',
      v: 1,
      job: { text: 'Fix a leaking kitchen sink today after 2pm, $120.', shortened: false },
      read: { task: 'Fix a leaking sink', when: 'today after 2pm', budgetUsd: 120, credential: null, language: null, needs: [{ token: 'plumbing', label: 'Plumbing', p: 0.9 }], scope: 'on_site', missing: [] },
      place: { kind: 'coarse_area', region: 'us-tx', label: 'Austin 78704' },
      count: { state: 'after_sign_in' },
      settings: { amount: 120, currency: 'USDC', minimum: 50, maximum: 1_000_000, mode: 'curated', instantAllowed: true, shortlist: 5, start: { date: '2026-11-28', time: '14:00', said: 'today after 2pm' }, fee: null },
      gaps: [],
      next: { kind: 'not_open', link: null, expiresAt: null },
      privacy: { gated: 0 },
    },
    {
      card: 'job_draft',
      v: 1,
      job: { text: 'Remote bookkeeping', shortened: false },
      read: { task: null, when: null, budgetUsd: null, credential: null, language: 'Portuguese', needs: [], scope: 'remote', missing: ['budget', 'when'] },
      place: { kind: 'remote', region: 'br', label: null },
      count: { state: 'not_counted' },
      settings: { amount: 20, currency: 'USDC', minimum: 50, maximum: 1_000_000, mode: 'instant', instantAllowed: false, shortlist: 1, start: null, fee: null },
      gaps: ['below_minimum', 'instant_unavailable', 'start'],
      next: { kind: 'not_open', link: null, expiresAt: null },
      privacy: { gated: 0 },
    },
    {
      card: 'job_draft',
      v: 2,
      job: { text: 'Pintar uma parede amanhã às 9h, 400 reais.', shortened: false },
      read: { task: 'Pintar uma parede', when: 'amanhã às 9h', budgetUsd: null, credential: null, language: null, needs: [{ token: 'painting', label: 'Painting', p: 0.9 }], scope: 'on_site', missing: [] },
      place: { kind: 'coarse_area', region: 'br-sp', label: 'Pinheiros' },
      count: { state: 'after_sign_in' },
      settings: { amount: 400, currency: 'BRS', minimum: 100, maximum: 1_000_000, mode: 'curated', instantAllowed: true, shortlist: 5, start: { date: '2026-11-29', time: '09:00', said: 'amanhã às 9h' }, fee: null },
      gaps: [],
      next: { kind: 'not_open', link: null, expiresAt: null },
      privacy: { gated: 0 },
    },
  ],
  explain: [
    { topic: 'escrow', matched: true, facts: ['A job is paid through an escrow.'], docs: 'https://cofferdam.xyz/docs' },
    { topic: 'zzz', matched: false, facts: ['Cofferdam is a work wallet.'], docs: 'https://cofferdam.xyz/docs' },
  ],
  hand_off: [{ card: 'hand_off', v: 1, intent: 'fund_job', title: 'Fund the job in the Cofferdam app', link: 'https://id.cofferdam.xyz/handoff/fund_job' }],
  get_unlocks: [{ card: 'unlock_balance', v: 1, available: 12, grant: 2, plan: { included: 5, left: 5, rolledOver: 0, expiresOn: '2027-01-27' }, packs: [{ left: 5, expiresOn: '2027-11-01' }], spentThisMonth: 3 }],
  get_plan: [
    { card: 'plan_usage', v: 1, plan: 'team', price: { amount: 199.9, currency: 'BRL', interval: 'month' }, limits: { members: 10, unlocksPerMonth: 5, aiCreditsPerMonth: 20_000 }, renewsOn: '2026-12-28' },
    { card: 'plan_usage', v: 1, plan: 'free', price: null, limits: { members: null, unlocksPerMonth: 0, aiCreditsPerMonth: 100 }, renewsOn: null },
  ],
  get_usage: [{ card: 'plan_usage', v: 1, month: '2026-11', aiUsedPercent: 62, stopped: false, resetsOn: '2026-12-01' }],
  my_schedule: [
    {
      range: 'week',
      zone: 'America/Sao_Paulo',
      from: '2026-03-02',
      to: '2026-03-08',
      blocks: [
        { day: '2026-03-02', weekday: 'Monday', start: '06:00', end: '18:00', endDay: null, label: 'Job, on site', state: 'accepted', place: 'onsite', changePending: false, off: null },
        { day: '2026-03-03', weekday: 'Tuesday', start: '22:00', end: '06:00', endDay: '2026-03-04', label: 'Company shift, remote', state: 'accepted', place: 'remote', changePending: true, off: 'leave' },
      ],
      count: 3,
      truncated: true,
    },
    { range: 'next', zone: 'UTC', from: '2026-03-02', to: '2026-03-31', blocks: [], count: 0, truncated: false },
  ],
  my_jobs: [
    {
      zone: 'America/Mexico_City',
      jobs: [
        { role: 'hirer', state: 'choosing', title: 'Paint a fence', pay: { amount: '120', token: 'USDC' }, start: '2026-03-02 09:00', end: '2026-03-02 17:00', scope: 'onsite', dueBy: '2026-03-01 12:00', accepts: 2 },
        { role: 'worker', state: 'offer_to_answer', title: 'A job', pay: null, start: null, end: null, scope: null, dueBy: '2026-03-01 10:00', accepts: null },
      ],
    },
    { zone: 'UTC', jobs: [] },
  ],
  my_payments: [
    { period: 'week', from: '2026-03-02', to: '2026-03-08', zone: 'UTC', received: [{ token: 'USDC', total: '1.5' }], sent: [], countIn: 1, countOut: null },
    { period: 'month', from: '2026-03-01', to: '2026-03-31', zone: 'UTC', received: [], sent: [{ token: 'USDC', total: '20' }], countIn: null, countOut: 1, note: 'There were more payments than one read covers, so these totals may be low.' },
    { period: 'today', from: '2026-03-02', to: '2026-03-02', zone: 'UTC', received: [], sent: [], countIn: null, countOut: null, note: 'Cofferdam keeps no record of payments for this account yet, so it cannot say what came in or went out.' },
    { period: 'last_week', from: '2026-02-23', to: '2026-03-01', zone: 'UTC', received: [], sent: [], countIn: 0, countOut: 0 },
  ],
};

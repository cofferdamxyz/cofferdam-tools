// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `next_up` card, v1 (workspace decision 0133 rule 1; docs/product/assignments.md §7.1's NEXT UP): one line for the
 * block under way or the next one, as the Work card's line shows and the chat's card opens. The pay line of §7.1
 * comes with the work escrow. Pure.
 */
import { findIdentifier, isRecord, readDate, readDateTime, readLine, readOneOf, type CardDefinition, type CardLocale } from './contract.ts';
import { cardText } from './strings.ts';
import { clockLabel, daysBetween, shortDateLabel } from './time.ts';
import type { AssignmentBlocks } from './schedule.ts';

export type NextUpState = 'on_now' | 'on_leave' | 'starts' | 'none';

export interface NextUpCardDoc {
  card: 'next_up';
  v: 1;
  state: NextUpState;
  today: string;
  /** The role in words, for every state but `none`. */
  title?: string;
  /** `on_now` and `on_leave`: when it ends; `starts`: when it starts. Local `YYYY-MM-DDTHH:MM`. */
  at?: string;
}

const STATES: readonly NextUpState[] = ['on_now', 'on_leave', 'starts', 'none'];

export function readNextUpCard(value: unknown): NextUpCardDoc | null {
  if (!isRecord(value) || value.card !== 'next_up' || value.v !== 1) return null;
  const state = readOneOf(value.state, STATES);
  const today = readDate(value.today);
  if (!state || !today) return null;
  const doc: NextUpCardDoc = { card: 'next_up', v: 1, state, today };
  if (state !== 'none') {
    const title = readLine(value.title, 80);
    const at = readDateTime(value.at);
    if (!title || !at) return null;
    doc.title = title;
    doc.at = at;
  }
  return findIdentifier(doc) ? null : doc;
}

/** The card's one line: "On shift now · until 19:00", "Starts in 6 days · Mar 3"; `clock24` is the host's hour cycle. */
export function nextUpLine(doc: NextUpCardDoc, locale: CardLocale, clock24?: boolean): string {
  if (doc.state === 'none' || !doc.at) return cardText(locale, 'nextUp.none');
  const day = doc.at.slice(0, 10);
  if (doc.state === 'on_now') return cardText(locale, 'nextUp.onNow', { time: clockLabel(doc.at, locale, clock24) });
  if (doc.state === 'on_leave') return cardText(locale, 'nextUp.onLeave', { date: shortDateLabel(day, locale) });
  const days = daysBetween(doc.today, day);
  if (days <= 0) return cardText(locale, 'nextUp.startsToday', { time: clockLabel(doc.at, locale, clock24) });
  if (days === 1) return cardText(locale, 'nextUp.startsTomorrow', { time: clockLabel(doc.at, locale, clock24) });
  return cardText(locale, 'nextUp.startsIn', { days, date: shortDateLabel(day, locale) });
}

export function nextUpText(doc: NextUpCardDoc, locale: CardLocale): string[] {
  const line = nextUpLine(doc, locale);
  return doc.title ? [`${cardText(locale, 'nextUp.title')}: ${doc.title}`, line] : [line];
}

export const nextUpCard: CardDefinition<NextUpCardDoc> = { card: 'next_up', v: 1, read: readNextUpCard, text: nextUpText };

/**
 * The `next_up` document at `now` (UTC milliseconds): the accepted block under way (on leave when a leave mark covers
 * now), else on leave when now falls between a block that ended on leave and one that starts on leave, else the next
 * accepted block to start that is not wholly on leave, else none. On leave, `at` is when the leave ends: the first
 * later point a leave mark does not cover. Offers hold no time and are never next up.
 */
export function buildNextUpCard(assignments: readonly AssignmentBlocks[], now: number, today: string): NextUpCardDoc {
  let current: { title: string; at: string; leave: boolean } | null = null;
  let between: { title: string; at: string } | null = null;
  let next: { title: string; at: string; start: number } | null = null;
  for (const a of assignments) {
    if (a.offered) continue;
    const blocks = [...a.blocks].sort((x, y) => x.start - y.start);
    for (const [i, b] of blocks.entries()) {
      if (b.start <= now && now < b.end) {
        if (current) continue;
        const leave = leaveUntil(b, now) !== null;
        current = { title: a.title, at: leave ? returnAt(blocks, i, now) : b.localEnd, leave };
      } else if (b.start > now) {
        const prev = i > 0 ? blocks[i - 1] : undefined;
        if (!between && prev && prev.end <= now && leaveUntil(prev, prev.end - 1) !== null && leaveUntil(b, b.start) !== null) {
          between = { title: a.title, at: returnAt(blocks, i, b.start) };
        }
        if (!wholeLeave(b) && (!next || b.start < next.start)) next = { title: a.title, at: b.localStart, start: b.start };
      }
    }
  }
  if (current) return { card: 'next_up', v: 1, state: current.leave ? 'on_leave' : 'on_now', today, title: current.title, at: current.at };
  if (between) return { card: 'next_up', v: 1, state: 'on_leave', today, title: between.title, at: between.at };
  if (next) return { card: 'next_up', v: 1, state: 'starts', today, title: next.title, at: next.at };
  return { card: 'next_up', v: 1, state: 'none', today };
}

type Block = AssignmentBlocks['blocks'][number];

/** Where the leave that covers `t` in the block ends (overlapping marks joined), or null when no leave covers `t`. */
function leaveUntil(b: Block, t: number): number | null {
  const leaves = (b.marks ?? []).filter((m) => m.kind === 'leave');
  let until = t;
  for (;;) {
    const reach = leaves.reduce((max, m) => (m.start <= until && until < m.end && m.end > max ? m.end : max), until);
    if (reach === until) break;
    until = reach;
  }
  return until > t ? until : null;
}

function wholeLeave(b: Block): boolean {
  const until = leaveUntil(b, b.start);
  return until !== null && until >= b.end;
}

/** A UTC instant inside the block as its local `YYYY-MM-DDTHH:MM`, by the block's own offset. */
function localAt(b: Block, t: number): string {
  const offset = Date.parse(`${b.localStart}:00Z`) - b.start;
  return new Date(t + offset).toISOString().slice(0, 16);
}

/**
 * The first point from `t` in blocks[i] on that leave does not cover: the leave's end inside a block it covers in
 * part, else the start of the next block it does not cover; the last block's end when every later block is on leave.
 */
function returnAt(blocks: readonly Block[], i: number, t: number): string {
  let last = '';
  for (const [j, b] of blocks.entries()) {
    if (j < i) continue;
    const at = j > i ? b.start : t;
    const until = leaveUntil(b, at);
    if (until === null) return j > i ? b.localStart : localAt(b, at);
    if (until < b.end) return localAt(b, until);
    last = b.localEnd;
  }
  return last;
}

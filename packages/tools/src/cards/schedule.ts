// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `schedule` card, v1 (workspace decision 0133 rules 1 and 2; docs/product/assignments.md §7.1, drawn in the chat):
 * a person's Assignments over a day, a week or a month, as the plane expanded them (`cofferdam-api`
 * `src/services/schedule/`). Each item is one block: its title and issuer come from the Assignment's sealed detail,
 * opened on the phone, and its times are local strings in the Assignment's zone. No place beyond remote or on site,
 * no address, no pay. Pure.
 */
import {
  findIdentifier,
  isRecord,
  readDate,
  readDateTime,
  readLine,
  readOneOf,
  type CardDefinition,
  type CardLocale,
} from './contract.ts';
import { cardText } from './strings.ts';
import { clockLabel, dayLabel, localInZone, monthLabel, shortDateLabel } from './time.ts';

export type ScheduleView = 'day' | 'week' | 'month';
export type ScheduleItemState = 'now' | 'next' | 'past' | 'offered';
export type ScheduleMark = 'leave' | 'absence';

export interface ScheduleItem {
  /** The block's key (the base plan's local start), unique with the Assignment it belongs to. */
  key: string;
  /** The role in words, from the sealed detail. */
  title: string;
  issuer?: string;
  place: 'remote' | 'onsite';
  /** `YYYY-MM-DDTHH:MM`, local to the Assignment. */
  start: string;
  end: string;
  /** The local day the block belongs to. */
  day: string;
  state: ScheduleItemState;
  marks?: ScheduleMark[];
}

export interface ScheduleCardDoc {
  card: 'schedule';
  v: 1;
  view: ScheduleView;
  /** The range shown, local dates, `to` exclusive. */
  from: string;
  to: string;
  today: string;
  items: ScheduleItem[];
}

/** At most this many items in one card; a host asks again for a narrower range. */
export const SCHEDULE_MAX_ITEMS = 200;
const TITLE_MAX = 80;

const VIEWS: readonly ScheduleView[] = ['day', 'week', 'month'];
const STATES: readonly ScheduleItemState[] = ['now', 'next', 'past', 'offered'];
const MARKS: readonly ScheduleMark[] = ['leave', 'absence'];

function readItem(v: unknown): ScheduleItem | null {
  if (!isRecord(v)) return null;
  const key = readLine(v.key, 40);
  const title = readLine(v.title, TITLE_MAX);
  const place = readOneOf(v.place, ['remote', 'onsite'] as const);
  const start = readDateTime(v.start);
  const end = readDateTime(v.end);
  const day = readDate(v.day);
  const state = readOneOf(v.state, STATES);
  if (!key || !title || !place || !start || !end || !day || !state || end <= start) return null;
  const item: ScheduleItem = { key, title, place, start, end, day, state };
  if (v.issuer !== undefined) {
    const issuer = readLine(v.issuer, TITLE_MAX);
    if (!issuer) return null;
    item.issuer = issuer;
  }
  if (v.marks !== undefined) {
    if (!Array.isArray(v.marks)) return null;
    const marks = v.marks.map((m) => readOneOf(m, MARKS));
    if (marks.some((m) => !m)) return null;
    if (marks.length) item.marks = [...new Set(marks as ScheduleMark[])];
  }
  return item;
}

export function readScheduleCard(value: unknown): ScheduleCardDoc | null {
  if (!isRecord(value) || value.card !== 'schedule' || value.v !== 1) return null;
  const view = readOneOf(value.view, VIEWS);
  const from = readDate(value.from);
  const to = readDate(value.to);
  const today = readDate(value.today);
  if (!view || !from || !to || !today || to <= from) return null;
  if (!Array.isArray(value.items) || value.items.length > SCHEDULE_MAX_ITEMS) return null;
  const items = value.items.map(readItem);
  if (items.some((i) => !i)) return null;
  const doc: ScheduleCardDoc = { card: 'schedule', v: 1, view, from, to, today, items: items as ScheduleItem[] };
  return findIdentifier(doc) ? null : doc;
}

/** The items grouped by day, days in order, each day's items by start. */
export function scheduleDays(doc: ScheduleCardDoc): { day: string; items: ScheduleItem[] }[] {
  const byDay = new Map<string, ScheduleItem[]>();
  for (const item of [...doc.items].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))) {
    const list = byDay.get(item.day) ?? [];
    list.push(item);
    byDay.set(item.day, list);
  }
  return [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, items]) => ({ day, items }));
}

/**
 * The days a month's card lists under its grid: from today on first, then the past from the latest day back, a whole
 * day at a time until `maxRows` items are listed; the rows of every day left out are counted in `hidden`. The days
 * come back in calendar order.
 */
export function monthRows(doc: ScheduleCardDoc, maxRows: number): { days: { day: string; items: ScheduleItem[] }[]; hidden: number } {
  const all = scheduleDays(doc);
  const ordered = [...all.filter((d) => d.day >= doc.today), ...all.filter((d) => d.day < doc.today).reverse()];
  const days: { day: string; items: ScheduleItem[] }[] = [];
  let rows = 0;
  let hidden = 0;
  for (const d of ordered) {
    if (rows >= maxRows) {
      hidden += d.items.length;
      continue;
    }
    days.push(d);
    rows += d.items.length;
  }
  days.sort((a, b) => (a.day < b.day ? -1 : 1));
  return { days, hidden };
}

/** The card's heading: "Your week · Mar 2 – Mar 8", "Your month · March 2026". */
export function scheduleHeading(doc: ScheduleCardDoc, locale: CardLocale): string {
  const name = cardText(locale, doc.view === 'day' ? 'schedule.day' : doc.view === 'week' ? 'schedule.week' : 'schedule.month');
  if (doc.view === 'month') return `${name} · ${monthLabel(doc.from, locale)}`;
  if (doc.view === 'day') return `${name} · ${dayLabel(doc.from, locale)}`;
  const last = new Date(Date.parse(`${doc.to}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return `${name} · ${shortDateLabel(doc.from, locale)} – ${shortDateLabel(last, locale)}`;
}

/** "07:00 – 19:00", an end on a later day with its date; `clock24` is the host's hour cycle (`clockLabel`). */
export function itemTimes(item: ScheduleItem, locale: CardLocale, clock24?: boolean): string {
  const endDay = item.end.slice(0, 10);
  const endClock = clockLabel(item.end, locale, clock24);
  const end = endDay === item.day ? endClock : `${shortDateLabel(endDay, locale)} ${endClock}`;
  return `${clockLabel(item.start, locale, clock24)} – ${end}`;
}

/** The item's tags in words: Now, Offer, Leave, Absence, Remote. */
export function itemTags(item: ScheduleItem, locale: CardLocale): string[] {
  const tags: string[] = [];
  if (item.state === 'now') tags.push(cardText(locale, 'schedule.now'));
  if (item.state === 'offered') tags.push(cardText(locale, 'schedule.offer'));
  for (const m of item.marks ?? []) tags.push(cardText(locale, m === 'leave' ? 'schedule.leave' : 'schedule.absence'));
  if (item.place === 'remote') tags.push(cardText(locale, 'schedule.remote'));
  return tags;
}

export function scheduleText(doc: ScheduleCardDoc, locale: CardLocale): string[] {
  const lines = [scheduleHeading(doc, locale)];
  const days = scheduleDays(doc);
  if (!days.length) return [...lines, cardText(locale, 'schedule.empty')];
  for (const { day, items } of days) {
    for (const item of items) {
      const tags = itemTags(item, locale);
      const who = item.issuer ? `${item.title}, ${item.issuer}` : item.title;
      lines.push(`${dayLabel(day, locale)}: ${who}, ${itemTimes(item, locale)}${tags.length ? ` (${tags.join(', ')})` : ''}`);
    }
  }
  return lines;
}

export const scheduleCard: CardDefinition<ScheduleCardDoc> = {
  card: 'schedule',
  v: 1,
  read: readScheduleCard,
  text: scheduleText,
};

// ── The builder: from the blocks the plane sent and the details the phone opened ──────────────────────────────────

/** A block as the plane's expander answers it (cofferdam-api `Block`). */
export interface BlockLike {
  key: string;
  /** UTC milliseconds, half-open. */
  start: number;
  end: number;
  localStart: string;
  localEnd: string;
  day: string;
  marks?: { kind: ScheduleMark; start: number; end: number }[];
}

/** One Assignment as the phone holds it: its opened detail and its expanded blocks. */
export interface AssignmentBlocks {
  title: string;
  issuer?: string;
  place: 'remote' | 'onsite';
  /** An offer holds no time (§2.4); everything else drawn is accepted or under way. */
  offered: boolean;
  blocks: BlockLike[];
}

export interface ScheduleCardRange {
  view: ScheduleView;
  /** Local dates, `to` exclusive. */
  from: string;
  to: string;
  today: string;
  /** UTC milliseconds: what is now, next or past. */
  now: number;
}

/**
 * The blocks re-read in `timeZone` (the phone's): each block's `localStart`, `localEnd` and `day` written again from
 * its UTC instants, so a block the plane or a job's terms wrote in another zone (or at UTC) shows at the phone's wall
 * clock. Marks keep their instants. An unknown zone leaves the blocks as they came.
 */
export function blocksInZone(assignments: readonly AssignmentBlocks[], timeZone: string): AssignmentBlocks[] {
  try {
    localInZone(0, timeZone);
  } catch {
    return [...assignments];
  }
  return assignments.map((a) => ({
    ...a,
    blocks: a.blocks.map((b) => {
      const localStart = localInZone(b.start, timeZone);
      return { ...b, localStart, localEnd: localInZone(b.end, timeZone), day: localStart.slice(0, 10) };
    }),
  }));
}

/** The `schedule` document for a range: every block whose day falls in it, at most SCHEDULE_MAX_ITEMS. */
export function buildScheduleCard(assignments: readonly AssignmentBlocks[], range: ScheduleCardRange): ScheduleCardDoc {
  const items: ScheduleItem[] = [];
  for (const a of assignments) {
    for (const b of a.blocks) {
      if (b.day < range.from || b.day >= range.to) continue;
      const state: ScheduleItemState = a.offered
        ? 'offered'
        : b.end <= range.now
          ? 'past'
          : b.start <= range.now
            ? 'now'
            : 'next';
      const item: ScheduleItem = { key: b.key, title: a.title, place: a.place, start: b.localStart, end: b.localEnd, day: b.day, state };
      if (a.issuer) item.issuer = a.issuer;
      const marks = [...new Set((b.marks ?? []).map((m) => m.kind))];
      if (marks.length) item.marks = marks;
      items.push(item);
    }
  }
  items.sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0));
  return { card: 'schedule', v: 1, view: range.view, from: range.from, to: range.to, today: range.today, items: items.slice(0, SCHEDULE_MAX_ITEMS) };
}

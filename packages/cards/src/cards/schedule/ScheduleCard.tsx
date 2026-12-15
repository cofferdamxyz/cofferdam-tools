// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `schedule` card's view (decision 0133 rule 2): the range's heading, a month's grid when the view is a month, then
 * the blocks by day. Monochrome: the block under way is the one filled tag; everything else is ink on the card.
 */
import { Fragment } from 'react';
import { Text, View } from 'react-native';
import { cardText, addDays, dayLabel, daysBetween, weekdayOf, itemTags, itemTimes, monthRows, scheduleDays, scheduleHeading, type ScheduleCardDoc, type ScheduleItem } from '@cofferdam/tools';

import { CardFrame } from '../../CardFrame';
import { useCardHost, useCardStyles, type CardTheme } from '../../host';

/** A month shows at most this many rows under its grid; the rest are counted. */
const MONTH_ROWS = 8;

export function ScheduleCard({ doc }: { doc: ScheduleCardDoc }) {
  const { locale } = useCardHost();
  const styles = useCardStyles(scheduleStyles);
  // A month lists today onward first, then the past, so its rows show what is still to come; the rest are counted.
  const { days, hidden } = doc.view === 'month' ? monthRows(doc, MONTH_ROWS) : { days: scheduleDays(doc), hidden: 0 };
  return (
    <CardFrame title={cardText(locale, 'schedule.title')} icon="calendar">
      <Text style={styles.heading}>{scheduleHeading(doc, locale)}</Text>
      {doc.view === 'month' ? <MonthGrid doc={doc} /> : null}
      {!doc.items.length ? <Text style={styles.empty}>{cardText(locale, 'schedule.empty')}</Text> : null}
      {days.map(({ day, items }) => (
        <View key={day} style={styles.day}>
          <Text style={[styles.dayLabel, day === doc.today && styles.today]}>{dayLabel(day, locale)}</Text>
          {items.map((item) => (
            <Row key={`${item.day}|${item.key}|${item.title}`} item={item} />
          ))}
        </View>
      ))}
      {hidden ? <Text style={styles.more}>{cardText(locale, 'schedule.more', { count: hidden })}</Text> : null}
    </CardFrame>
  );
}

function Row({ item }: { item: ScheduleItem }) {
  const { locale, clock24 } = useCardHost();
  const styles = useCardStyles(scheduleStyles);
  const tags = itemTags(item, locale);
  // The phone's hour cycle, as the run card's time follows it.
  const times = itemTimes(item, locale, clock24);
  return (
    <View style={[styles.row, item.state === 'past' && styles.past]} accessible accessibilityLabel={[item.title, item.issuer, times, ...tags].filter(Boolean).join(', ')}>
      <Text style={styles.times}>{times}</Text>
      <View style={styles.what}>
        <Text style={styles.title} numberOfLines={1}>
          {item.issuer ? `${item.title} · ${item.issuer}` : item.title}
        </Text>
        {tags.length ? (
          <View style={styles.tags}>
            {tags.map((tag, i) => (
              <Text key={tag} style={[styles.tag, i === 0 && item.state === 'now' && styles.tagNow]}>
                {tag}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The month as a grid of days from Monday, a dot under each day that holds a block, today ringed. */
function MonthGrid({ doc }: { doc: ScheduleCardDoc }) {
  const styles = useCardStyles(scheduleStyles);
  const busy = new Set(doc.items.map((i) => i.day));
  const lead = weekdayOf(doc.from) - 1;
  const count = daysBetween(doc.from, doc.to);
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(doc.from, i))];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  return (
    <View style={styles.grid} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, i) => (
            <Fragment key={day ?? `pad-${w}-${i}`}>
              <View style={[styles.cell, day === doc.today && styles.cellToday]}>
                {day ? <Text style={styles.cellText}>{Number(day.slice(8))}</Text> : null}
                <View style={[styles.dot, day && busy.has(day) ? styles.dotOn : null]} />
              </View>
            </Fragment>
          ))}
        </View>
      ))}
    </View>
  );
}

function scheduleStyles(t: CardTheme) {
  return {
    heading: { ...t.type.h2, color: t.colors.fg },
    empty: { ...t.type.bodyMuted, color: t.colors.fgMuted },
    day: { gap: t.spacing.xs },
    dayLabel: { ...t.type.caption, fontWeight: '600' as const, color: t.colors.fgMuted },
    today: { color: t.colors.fg },
    row: { flexDirection: 'row' as const, gap: t.spacing.md, paddingVertical: t.spacing.xxs },
    past: { opacity: 0.5 },
    times: { ...t.type.labelSm, color: t.colors.fg, minWidth: 104, fontVariant: ['tabular-nums' as const] },
    what: { flex: 1, gap: t.spacing.xxs },
    title: { ...t.type.labelSm, fontWeight: '500' as const, color: t.colors.fg },
    tags: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: t.spacing.xs },
    tag: {
      ...t.type.caption,
      color: t.colors.fgMuted,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radii.pill,
      paddingHorizontal: t.spacing.sm,
      overflow: 'hidden' as const,
    },
    tagNow: { color: t.colors.bg, backgroundColor: t.colors.fg, borderColor: t.colors.fg },
    more: { ...t.type.caption, color: t.colors.fgMuted },
    grid: { gap: t.spacing.xxs },
    week: { flexDirection: 'row' as const, justifyContent: 'space-between' as const },
    cell: { width: 32, height: 36, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: t.radii.md, gap: 2 },
    cellToday: { borderWidth: 1, borderColor: t.colors.fg },
    cellText: { ...t.type.caption, color: t.colors.fg, fontVariant: ['tabular-nums' as const] },
    dot: { width: 4, height: 4, borderRadius: 2 },
    dotOn: { backgroundColor: t.colors.fg },
  };
}

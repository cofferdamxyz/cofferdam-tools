// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `agent_run` card's view (workspace decision 0133 rules 2 and 6): the agent's name with how and when it ran, the
 * status line, the answer's lines, the writes it wanted and did not make, then the read tools' own cards (a schedule,
 * say) drawn by the host's `renderCard`. Monochrome ink on the card ground; a run that needs the person is marked by
 * weight and an outline, never a colour, and one that came back short (it cannot do that, nothing new, a tool failed)
 * by the `info` mark. Nothing on it executes (decision 0024).
 *
 * `renderCard` is a prop, not an import of `CardView`, so this file and `CardView.tsx` do not import each other:
 * `CardView` passes itself, and a host that draws this view directly passes its own (or nothing: the run's tool cards
 * are then left out, never drawn half).
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cardText, agentRunIsShort, agentRunStatusLine, agentRunTriggerLabel, agentRunWhen, sourceHostsOf, stripCites, type AgentRunCardDoc } from '@cofferdam/tools';

import { useCardHost, useCardStyles, type CardTheme } from '../../host';

export interface AgentRunCardProps {
  doc: AgentRunCardDoc;
  /** Draws one of the run's tool cards (`doc.cards`, each already read by the run's reader). */
  renderCard?: (card: Record<string, unknown>, index: number) => ReactNode;
}

export function AgentRunCard({ doc, renderCard }: AgentRunCardProps) {
  const host = useCardHost();
  const styles = useCardStyles(agentRunStyles);
  const status = agentRunStatusLine(doc, host.locale);
  const meta = `${doc.title} · ${agentRunTriggerLabel(doc, host.locale)} · ${agentRunWhen(doc, host.locale, undefined, { clock24: host.clock24 })}`;
  const short = agentRunIsShort(doc);
  // With the host's rich text the run's web sources are its citation chips, so their cards are not drawn again.
  const sources = sourceHostsOf(doc.cards);
  const toolCards = renderCard ? (host.richText ? doc.cards.filter((c) => c.card !== 'web_sources') : doc.cards) : [];
  return (
    <View style={styles.stack}>
      <View style={[styles.card, doc.needsYou && styles.needsYou]} accessible accessibilityLabel={[doc.title, status, ...doc.lines.map(stripCites)].join('. ')}>
        <View style={styles.header}>
          {host.icon ? host.icon('spark', 14, host.theme.colors.fgMuted) : null}
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <View style={styles.statusRow}>
          {short && host.icon ? host.icon('info', 14, host.theme.colors.fgMuted) : null}
          <Text style={[styles.status, doc.needsYou && styles.statusStrong]}>{status}</Text>
        </View>
        {host.richText && doc.lines.length > 0
          ? host.richText(doc.lines.join('\n'), sources)
          : doc.lines.map((line, i) => (
              <Text key={i} style={styles.line} selectable>
                {stripCites(line)}
              </Text>
            ))}
        {doc.asks.length > 0 ? (
          <View style={styles.asks}>
            <Text style={styles.asksTitle}>{cardText(host.locale, 'agentRun.asks')}</Text>
            {doc.asks.map((a, i) => (
              <Text key={`${a.tool}-${i}`} style={styles.ask}>
                {a.title}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      {toolCards.map((card, i) => (
        <View key={`${String(card.card)}-${i}`}>{renderCard!(card, i)}</View>
      ))}
    </View>
  );
}

function agentRunStyles(t: CardTheme) {
  return {
    stack: { gap: t.spacing.sm },
    card: {
      backgroundColor: t.colors.card,
      borderRadius: t.radii.xl,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: t.colors.cardBorder,
      padding: t.spacing.base,
      gap: t.spacing.sm,
    },
    needsYou: { borderColor: t.colors.fg },
    header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.spacing.xs },
    meta: { ...t.type.caption, color: t.colors.fgMuted, flex: 1 },
    statusRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: t.spacing.xs },
    status: { ...t.type.label, color: t.colors.fgMuted, flex: 1 },
    statusStrong: { color: t.colors.fg },
    line: { ...t.type.body, color: t.colors.fg },
    asks: {
      gap: t.spacing.xs,
      marginTop: t.spacing.xs,
      paddingTop: t.spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth * 2,
      borderTopColor: t.colors.divider,
    },
    asksTitle: { ...t.type.caption, color: t.colors.fgMuted },
    ask: { ...t.type.body, color: t.colors.fg },
  };
}

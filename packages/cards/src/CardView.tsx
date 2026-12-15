// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * Draws any card from whatever arrived (`registry.ts`): the card's own view when the registry knows it, else its text
 * form in the shared frame. Hosts render this one component for every card, so a new card needs no change in a host.
 */
import type { ComponentType } from 'react';
import { Text } from 'react-native';
import { type AgentRunCardDoc, resolveCard, type KnownCardDoc, type KnownCardName, cardText } from '@cofferdam/tools';

import { CardFrame } from './CardFrame';
import { AgentRunCard } from './cards/agentRun/AgentRunCard';
import { NextUpCard } from './cards/nextUp/NextUpCard';
import { ScheduleCard } from './cards/schedule/ScheduleCard';
import { WebSourcesCard } from './cards/webSources/WebSourcesCard';
import { X402PaymentCard } from './cards/x402/X402PaymentCard';
import { X402ReceiptCard } from './cards/x402/X402ReceiptCard';
import { useCardHost, useCardStyles, type CardTheme } from './host';

/** An agent's run with its tool cards, each drawn as any card is: the renderer is passed down, never imported back. */
function AgentRunView({ doc }: { doc: AgentRunCardDoc }) {
  return <AgentRunCard doc={doc} renderCard={renderRunCard} />;
}

function renderRunCard(card: Record<string, unknown>) {
  return <CardView value={card} />;
}

/** One view per known card; the mapped type fails the build when a card in `KnownCardDoc` has none. */
const VIEWS: { [K in KnownCardName]: ComponentType<{ doc: Extract<KnownCardDoc, { card: K }> }> } = {
  schedule: ScheduleCard,
  next_up: NextUpCard,
  agent_run: AgentRunView,
  web_sources: WebSourcesCard,
  x402_payment: X402PaymentCard,
  x402_receipt: X402ReceiptCard,
};

export function CardView({ value }: { value: unknown }) {
  const { locale } = useCardHost();
  const resolved = resolveCard(value, locale);
  if (!resolved) return null;
  if (resolved.kind === 'text') return <CardTextForm lines={resolved.lines} />;
  const View = VIEWS[resolved.doc.card] as ComponentType<{ doc: KnownCardDoc }>;
  return <View doc={resolved.doc} />;
}

/** A card the host cannot draw: its text form, line by line, in the shared frame. */
export function CardTextForm({ lines }: { lines: readonly string[] }) {
  const { locale } = useCardHost();
  const styles = useCardStyles(textStyles);
  return (
    <CardFrame title={cardText(locale, 'card.title')}>
      {lines.map((line, i) => (
        <Text key={i} style={i === 0 ? styles.first : styles.line} selectable>
          {line}
        </Text>
      ))}
    </CardFrame>
  );
}

function textStyles(t: CardTheme) {
  return {
    first: { ...t.type.body, color: t.colors.fg },
    line: { ...t.type.bodyMuted, color: t.colors.fgMuted },
  };
}

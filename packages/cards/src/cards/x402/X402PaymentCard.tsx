// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `x402_payment` card's view (workspace decision 0136 rule 2.3, C6.3): the amount and the site, the network, the
 * bot's task and where it found the link, the warning and the linkability note, what is left of the bot's limits, then
 * Pay and Decline. Monochrome: Pay is ink on the card, Decline an outline, the warning carries the `info` mark, never a
 * colour. Neither button signs or pays: each emits an intent and the host's own step does the rest (decision 0024).
 * Past its ref's expiry the buttons give way to a line saying so.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardText, x402Amount, x402NetworkLabel, x402PaymentExpired, x402PaymentNotes, type X402PaymentCardDoc } from '@cofferdam/tools';

import { CardFrame } from '../../CardFrame';
import { useCardHost, useCardStyles, type CardTheme } from '../../host';

export function X402PaymentCard({ doc }: { doc: X402PaymentCardDoc }) {
  const host = useCardHost();
  const styles = useCardStyles(paymentStyles);
  const { locale } = host;
  const expired = x402PaymentExpired(doc, host.now ? host.now() : Date.now());
  const notes = x402PaymentNotes(doc, locale);
  const line = cardText(locale, 'x402.payment.line', { amount: x402Amount(doc), host: doc.host });
  const left = cardText(locale, 'x402.payment.left', { today: `${doc.left.today} ${doc.token}`, week: `${doc.left.week} ${doc.token}` });
  return (
    <CardFrame title={cardText(locale, 'x402.payment.title')} icon="spark">
      <View style={styles.body} accessible accessibilityLabel={[line, x402NetworkLabel(doc.network, locale), ...notes, left].join('. ')}>
        <Text style={styles.amount}>{x402Amount(doc)}</Text>
        <Text style={styles.line} selectable>
          {line}
        </Text>
        <Text style={styles.muted}>{x402NetworkLabel(doc.network, locale)}</Text>
        {doc.task ? (
          <Text style={styles.muted}>
            {cardText(locale, 'x402.payment.task')}: {doc.task}
          </Text>
        ) : null}
        {doc.foundOn ? (
          <Text style={styles.muted}>
            {cardText(locale, 'x402.payment.foundOn')}: {doc.foundOn}
          </Text>
        ) : null}
      </View>
      {notes.map((note, i) => (
        <View key={i} style={styles.note}>
          {host.icon ? host.icon('info', 14, host.theme.colors.fg) : null}
          <Text style={styles.noteText}>{note}</Text>
        </View>
      ))}
      <Text style={styles.muted}>{left}</Text>
      {expired ? (
        <Text style={styles.muted}>{cardText(locale, 'x402.payment.expired')}</Text>
      ) : (
        <>
          <Text style={styles.muted}>{cardText(locale, 'x402.payment.how')}</Text>
          {host.onIntent ? (
            <View style={styles.buttons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${cardText(locale, 'x402.payment.decline')}, ${line}`}
                onPress={() => host.onIntent?.({ kind: 'decline_payment', agentId: doc.agentId, ref: doc.ref })}
                style={({ pressed }) => [styles.button, styles.decline, pressed && styles.pressed]}>
                <Text style={styles.declineText}>{cardText(locale, 'x402.payment.decline')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${cardText(locale, 'x402.payment.pay')}, ${line}`}
                onPress={() => host.onIntent?.({ kind: 'open_payment', agentId: doc.agentId, ref: doc.ref })}
                style={({ pressed }) => [styles.button, styles.pay, pressed && styles.pressed]}>
                <Text style={styles.payText}>{cardText(locale, 'x402.payment.pay')}</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </CardFrame>
  );
}

function paymentStyles(t: CardTheme) {
  return {
    body: { gap: t.spacing.xxs },
    amount: { ...t.type.h2, color: t.colors.fg },
    line: { ...t.type.body, color: t.colors.fg },
    muted: { ...t.type.bodyMuted, color: t.colors.fgMuted },
    note: {
      flexDirection: 'row' as const,
      alignItems: 'flex-start' as const,
      gap: t.spacing.xs,
      paddingTop: t.spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth * 2,
      borderTopColor: t.colors.divider,
    },
    noteText: { ...t.type.label, color: t.colors.fg, flex: 1 },
    buttons: { flexDirection: 'row' as const, gap: t.spacing.sm, marginTop: t.spacing.xs },
    button: { flex: 1, alignItems: 'center' as const, paddingVertical: t.spacing.md, borderRadius: t.radii.pill },
    pay: { backgroundColor: t.colors.fg },
    payText: { ...t.type.label, fontWeight: '600' as const, color: t.colors.card },
    decline: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.colors.border },
    declineText: { ...t.type.label, color: t.colors.fg },
    pressed: { opacity: 0.6 },
  };
}

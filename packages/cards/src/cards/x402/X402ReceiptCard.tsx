// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `x402_receipt` card's view (workspace decision 0136 rule 2.4, C6.7): what was paid to which site, when, whether
 * it is settled on chain or only reported by the site, and that x402 payments have no refunds or disputes through
 * Cofferdam. The settlement transaction is the host's to show from its own lookup by `ref`, never this card's.
 */
import { Text, View } from 'react-native';
import { cardText, instantWhen, x402Amount, x402NetworkLabel, type X402ReceiptCardDoc } from '@cofferdam/tools';

import { CardFrame } from '../../CardFrame';
import { useCardHost, useCardStyles, type CardTheme } from '../../host';

export function X402ReceiptCard({ doc }: { doc: X402ReceiptCardDoc }) {
  const host = useCardHost();
  const styles = useCardStyles(receiptStyles);
  const { locale } = host;
  const line = cardText(locale, 'x402.receipt.line', { amount: x402Amount(doc), host: doc.host });
  const when = instantWhen(doc.at, locale, undefined, { clock24: host.clock24 });
  return (
    <CardFrame title={cardText(locale, 'x402.receipt.title')} icon="spark">
      <View style={styles.body}>
        <Text style={styles.amount}>{x402Amount(doc)}</Text>
        <Text style={styles.line} selectable>
          {line}
        </Text>
        <Text style={styles.muted}>
          {when} · {x402NetworkLabel(doc.network, locale)}
        </Text>
      </View>
      <Text style={doc.state === 'settled' ? styles.line : styles.muted}>{cardText(locale, `x402.receipt.${doc.state}`)}</Text>
      <Text style={styles.muted}>{cardText(locale, 'x402.receipt.final')}</Text>
    </CardFrame>
  );
}

function receiptStyles(t: CardTheme) {
  return {
    body: { gap: t.spacing.xxs },
    amount: { ...t.type.h2, color: t.colors.fg },
    line: { ...t.type.body, color: t.colors.fg },
    muted: { ...t.type.bodyMuted, color: t.colors.fgMuted },
  };
}

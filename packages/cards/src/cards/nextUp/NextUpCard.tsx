// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `next_up` card's view (decision 0133 rule 1): the role and one line, and, when the host lets it, the schedule
 * opened from it. The Work card's own line is the host's; this is the card the chat draws.
 */
import { Pressable, Text, View } from 'react-native';
import { cardText, nextUpLine, type NextUpCardDoc } from '@cofferdam/tools';

import { CardFrame } from '../../CardFrame';
import { useCardHost, useCardStyles, type CardTheme } from '../../host';

export function NextUpCard({ doc }: { doc: NextUpCardDoc }) {
  const host = useCardHost();
  const styles = useCardStyles(nextUpStyles);
  const line = nextUpLine(doc, host.locale, host.clock24);
  const body = (
    <View style={styles.body}>
      {doc.title ? (
        <Text style={styles.title} numberOfLines={1}>
          {doc.title}
        </Text>
      ) : null}
      <Text style={doc.state === 'none' ? styles.muted : styles.line}>{line}</Text>
    </View>
  );
  return (
    <CardFrame title={cardText(host.locale, 'nextUp.title')} icon="clock">
      {host.onIntent && doc.state !== 'none' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[doc.title, line].filter(Boolean).join(', ')}
          onPress={() => host.onIntent?.({ kind: 'open_schedule', view: 'week', from: doc.today })}
          style={({ pressed }) => pressed && styles.pressed}>
          {body}
        </Pressable>
      ) : (
        body
      )}
    </CardFrame>
  );
}

function nextUpStyles(t: CardTheme) {
  return {
    body: { gap: t.spacing.xxs },
    title: { ...t.type.h2, color: t.colors.fg },
    line: { ...t.type.body, color: t.colors.fg },
    muted: { ...t.type.bodyMuted, color: t.colors.fgMuted },
    pressed: { opacity: 0.6 },
  };
}

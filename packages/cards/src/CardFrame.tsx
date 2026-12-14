// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The frame every card sits in: the brand's card surface, a small icon and title, then the card's content. It matches
 * the app's chat cards (`cofferdam-app` `src/components/chat/cv/parts.tsx` `CardFrame`).
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useCardHost, useCardStyles, type CardIconName, type CardTheme } from './host';

export function CardFrame({ title, icon, children }: { title: string; icon?: CardIconName; children: ReactNode }) {
  const host = useCardHost();
  const styles = useCardStyles(frameStyles);
  return (
    <View style={styles.card} accessibilityLabel={title}>
      <View style={styles.header}>
        {icon && host.icon ? host.icon(icon, 16, host.theme.colors.fgMuted) : null}
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function frameStyles(t: CardTheme) {
  return {
    card: {
      backgroundColor: t.colors.card,
      borderRadius: t.radii.xl,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: t.colors.cardBorder,
      padding: t.spacing.base,
      gap: t.spacing.md,
    },
    header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.spacing.xs },
    title: { ...t.type.caption, fontWeight: '600' as const, color: t.colors.fgMuted, flex: 1 },
  };
}

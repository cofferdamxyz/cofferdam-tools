// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The `web_sources` card's view (decision 0135 rule 9, workspace decision 0136 C4.5): one chip per source, the site's
 * favicon in its own colours when the host draws one (the brand's bounded exception), the host and the redacted title.
 * A chip only asks the host to open the site, never acts (decision 0024).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardText, type WebSourcesCardDoc } from '@cofferdam/tools';

import { CardFrame } from '../../CardFrame';
import { useCardHost, useCardStyles, type CardTheme } from '../../host';

export function WebSourcesCard({ doc }: { doc: WebSourcesCardDoc }) {
  const host = useCardHost();
  const styles = useCardStyles(sourcesStyles);
  return (
    <CardFrame title={cardText(host.locale, 'webSources.title')}>
      <View style={styles.list}>
        {doc.sources.map((s, i) => {
          const label = s.title ? `${s.host}, ${s.title}` : s.host;
          const chip = (
            <View style={styles.chip}>
              {host.favicon ? host.favicon(s.host, 16) : null}
              <View style={styles.text}>
                <Text style={styles.host} numberOfLines={1}>
                  {s.host}
                </Text>
                {s.title ? (
                  <Text style={styles.title} numberOfLines={1}>
                    {s.title}
                  </Text>
                ) : null}
              </View>
            </View>
          );
          return host.onIntent ? (
            <Pressable
              key={`${s.host}-${i}`}
              accessibilityRole="link"
              accessibilityLabel={label}
              onPress={() => host.onIntent?.({ kind: 'open_site', host: s.host })}
              style={({ pressed }) => pressed && styles.pressed}>
              {chip}
            </Pressable>
          ) : (
            <View key={`${s.host}-${i}`} accessible accessibilityLabel={label}>
              {chip}
            </View>
          );
        })}
      </View>
    </CardFrame>
  );
}

function sourcesStyles(t: CardTheme) {
  return {
    list: { gap: t.spacing.xs },
    chip: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: t.spacing.sm,
      paddingVertical: t.spacing.xs,
      paddingHorizontal: t.spacing.sm,
      borderRadius: t.radii.md,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: t.colors.border,
    },
    text: { flex: 1, gap: 0 },
    host: { ...t.type.label, color: t.colors.fg },
    title: { ...t.type.caption, color: t.colors.fgMuted },
    pressed: { opacity: 0.6 },
  };
}

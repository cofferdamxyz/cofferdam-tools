// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The host seam (decision 0106 rule 3, after the app's chat kit `src/chat/host/`): the cards import nothing from an
 * app. A host wraps them in `CardHostProvider` with its theme (the brand's tokens for the scheme on screen), its
 * locale, an icon renderer and an intent handler. A card never signs or sends: it emits an intent and the host decides
 * what it means (the app's native step, the console's hand-off, an MCP host's link).
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import type { CardLocale } from '@cofferdam/tools';


/** The brand's colour tokens the cards use (cofferdam-branding `darkColors` / `lightColors`). */
export interface CardColors {
  bg: string;
  card: string;
  cardBorder: string;
  border: string;
  divider: string;
  fg: string;
  fgMuted: string;
  fgMuted2: string;
  fgDim: string;
}

type TextToken = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'fontWeight' | 'letterSpacing' | 'lineHeight'>;

export interface CardTheme {
  scheme: 'light' | 'dark';
  colors: CardColors;
  type: { h2: TextToken; body: TextToken; bodyMuted: TextToken; label: TextToken; labelSm: TextToken; caption: TextToken };
  spacing: { xxs: number; xs: number; sm: number; md: number; base: number; lg: number; xl: number };
  radii: { sm: number; md: number; lg: number; xl: number; pill: number };
}

/** The icons a card may ask the host to draw: `spark` marks an agent's run, `info` a run that came back short. */
export type CardIconName = 'calendar' | 'clock' | 'spark' | 'info';

/**
 * What a card may ask its host to do. Nothing in it signs or moves value (decision 0024): `open_payment` asks the host
 * to open its own payment step for the ask's `ref` (it re-quotes, shows the card's facts again and has the person sign
 * with their passkey, workspace decision 0136 rule 2), `decline_payment` to release it, `open_site` to open a source's
 * site (decision 0135 rule 9). A host that does not know an intent ignores it.
 */
export type CardIntent =
  | { kind: 'open_schedule'; view: 'day' | 'week' | 'month'; from?: string }
  | { kind: 'open_payment'; agentId: string; ref: string }
  | { kind: 'decline_payment'; agentId: string; ref: string }
  | { kind: 'open_site'; host: string };

export interface CardHostValue {
  theme: CardTheme;
  locale: CardLocale;
  /** The phone's hour cycle: true for 24-hour, false for 12-hour; the locale's own when omitted. */
  clock24?: boolean;
  icon?: (name: CardIconName, size: number, color: string) => ReactNode;
  /** A web source's favicon (decision 0135 rule 9: it keeps its own colours); the card draws none when absent. */
  favicon?: (host: string, size: number) => ReactNode;
  /**
   * Draws a reply's words, with its inline citations (`[[cite:host]]`) as chips for `sources` (the founder,
   * 2026-12-15). A card that has it draws its words through it and no `web_sources` card; without it, the words are
   * plain lines with the markers dropped.
   */
  richText?: (text: string, sources: readonly string[]) => ReactNode;
  /** The present in UTC milliseconds, for an ask's expiry (tests pass one); the clock when omitted. */
  now?: () => number;
  onIntent?: (intent: CardIntent) => void;
}

const Host = createContext<CardHostValue | null>(null);

export function CardHostProvider({ value, children }: { value: CardHostValue; children: ReactNode }) {
  return <Host.Provider value={value}>{children}</Host.Provider>;
}

export function useCardHost(): CardHostValue {
  const host = useContext(Host);
  if (!host) throw new Error('A Cofferdam card needs a CardHostProvider');
  return host;
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** A card's styles from the host's theme, made again only when the theme changes. */
export function useCardStyles<T extends NamedStyles<T>>(factory: (theme: CardTheme) => T): T {
  const { theme } = useCardHost();
  // The factory is a module-level function in every card, so the theme alone decides.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => StyleSheet.create(factory(theme) as Parameters<typeof StyleSheet.create>[0]) as unknown as T, [theme]);
}

// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * `@cofferdam/cards` (workspace decision 0134 rule 12, after 0106 rule 3 and 0133 rule 2): the Cofferdam cards' React
 * Native views. Each card's document, reader, text form and strings are `@cofferdam/tools`'; this package draws them
 * inside a `CardHostProvider`. Cards depend on tools, never the reverse.
 */
// The pure half of each card (document, reader, builder, text form, strings) is `@cofferdam/tools`'; it is re-exported
// here so a consumer that took `@cofferdam/common` gets the same surface from this one entry (decision 0134 rule 12).
export {
  CARD_LOCALES, isRecord, readLine, readDate, readDateTime, readOneOf, DECIMAL_IDENTIFIER, findIdentifier, HEX_IDENTIFIER,
  type CardLocale, type CardDoc, type CardDefinition,
  CARD_STRINGS, cardText, type CardStringKey,
  SCHEDULE_MAX_ITEMS, readScheduleCard, scheduleDays, monthRows, scheduleHeading, itemTimes, itemTags, scheduleText, scheduleCard,
  buildScheduleCard, blocksInZone, localInZone, type ScheduleView, type ScheduleItemState, type ScheduleMark, type ScheduleItem, type ScheduleCardDoc,
  type BlockLike, type AssignmentBlocks, type ScheduleCardRange,
  readNextUpCard, nextUpLine, nextUpText, nextUpCard, buildNextUpCard, type NextUpState, type NextUpCardDoc,
  AGENT_RUN_STATUSES, AGENT_RUN_REASONS, AGENT_RUN_LIMITS, readAgentRunCard, agentRunStatusLine, agentRunIsShort, agentRunTriggerLabel,
  agentRunWhen, agentRunText, agentRunCard, type AgentRunStatus, type AgentRunTrigger, type AgentRunReason, type AgentRunAsk,
  type AgentRunCardDoc, AGENT_RUN_TRIGGERS, RUN_ASK_REF, readRunRef, instantWhen,
  WEB_SOURCES_MAX, WEB_SOURCE_TITLE_MAX, readWebSourcesCard, webSourcesText, webSourcesCard, type WebSource, type WebSourcesCardDoc,
  X402_NETWORKS, X402_TOKENS, X402_DEFAULT_LIMITS, X402_REF_TTL_DAYS, X402_PAYEE_SOURCES, X402_RECEIPT_STATES, UNFAMILIAR_PAYEE, usdcMicros,
  readX402PaymentCard, readX402ReceiptCard, x402NetworkLabel, x402PaymentExpired, x402Amount, x402PaymentNotes, x402PaymentText, x402ReceiptText,
  x402PaymentCard, x402ReceiptCard, type X402Network, type X402Token, type X402PayeeSource, type X402PaymentCardDoc, type X402ReceiptState,
  type X402ReceiptCardDoc, readHost,
  CARD_DEFINITIONS, cardKey, findCardDefinition, cardHead, readCardDoc, FALLBACK_MAX_LINES, FALLBACK_LINE_MAX, readFallbackText,
  resolveCard, cardLines, cardToKeep, type KnownCardDoc, type KnownCardName, type ResolvedCard,
} from '@cofferdam/tools';
export { CardHostProvider, useCardHost, useCardStyles, type CardColors, type CardHostValue, type CardIconName, type CardIntent, type CardTheme } from './host';
export { CardFrame } from './CardFrame';
export { ScheduleCard } from './cards/schedule/ScheduleCard';
export { NextUpCard } from './cards/nextUp/NextUpCard';
export { AgentRunCard, type AgentRunCardProps } from './cards/agentRun/AgentRunCard';
export { WebSourcesCard } from './cards/webSources/WebSourcesCard';
export { X402PaymentCard } from './cards/x402/X402PaymentCard';
export { X402ReceiptCard } from './cards/x402/X402ReceiptCard';
export { CardView, CardTextForm } from './CardView';

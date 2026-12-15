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
  type AgentRunCardDoc,
  CARD_DEFINITIONS, cardKey, findCardDefinition, cardHead, readCardDoc, FALLBACK_MAX_LINES, FALLBACK_LINE_MAX, readFallbackText,
  resolveCard, cardLines, cardToKeep, type KnownCardDoc, type KnownCardName, type ResolvedCard,
} from '@cofferdam/tools';
export { CardHostProvider, useCardHost, useCardStyles, type CardColors, type CardHostValue, type CardIconName, type CardIntent, type CardTheme } from './host';
export { CardFrame } from './CardFrame';
export { ScheduleCard } from './cards/schedule/ScheduleCard';
export { NextUpCard } from './cards/nextUp/NextUpCard';
export { AgentRunCard, type AgentRunCardProps } from './cards/agentRun/AgentRunCard';
export { CardView, CardTextForm } from './CardView';

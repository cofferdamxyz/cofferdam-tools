// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The cards' own words, in the three launch languages (decision 0046): the card contract keeps the same strings on
 * every renderer (decision 0133 rule 2), so they live here, not in a host. A host passes only its locale. Keyed by
 * card, never by the English sentence; `test/strings.test.ts` holds that every language has every key and keeps
 * every `%{placeholder}`. Pure.
 */
import type { CardLocale } from './contract.ts';

const en = {
  'card.title': 'Card',
  'card.unsupported': 'This card needs a newer version of Cofferdam.',
  'schedule.title': 'Schedule',
  'schedule.day': 'Your day',
  'schedule.week': 'Your week',
  'schedule.month': 'Your month',
  'schedule.empty': 'Nothing scheduled.',
  'schedule.now': 'Now',
  'schedule.offer': 'Offer',
  'schedule.leave': 'Leave',
  'schedule.absence': 'Absence',
  'schedule.remote': 'Remote',
  'schedule.more': '%{count} more',
  'nextUp.title': 'Next up',
  'nextUp.onNow': 'On shift now · until %{time}',
  'nextUp.onLeave': 'On leave · back %{date}',
  'nextUp.startsToday': 'Starts today · %{time}',
  'nextUp.startsTomorrow': 'Starts tomorrow · %{time}',
  'nextUp.startsIn': 'Starts in %{days} days · %{date}',
  'nextUp.none': 'Nothing scheduled',
  'agentRun.title': 'Agent',
  'agentRun.status.done': 'Done',
  'agentRun.status.needs_you': 'Needs you',
  'agentRun.status.failed': "Didn't finish",
  'agentRun.status.skipped': 'Skipped',
  'agentRun.status.cant_do': "It can't do that yet. Here's what it can do instead.",
  'agentRun.status.nothing_new': 'Nothing new to tell you.',
  'agentRun.status.tool_failed': "Didn't finish: it couldn't read what it needed. Nothing was guessed. Try again later.",
  'agentRun.reason.step_cap': 'Needs you: it stopped at its step limit. Run it again to continue.',
  'agentRun.reason.write_wanted': 'Needs you: it wanted to change something. Nothing was done.',
  'agentRun.reason.model_failed': "Didn't finish: the assistant didn't answer. Try again later.",
  'agentRun.reason.tool_failed': "Didn't finish: it couldn't read what it needed. Nothing was guessed. Try again later.",
  'agentRun.reason.fair_use_cap': "Skipped: this month's AI allowance is used up.",
  'agentRun.reason.ai_budget_reached': "Skipped: Cofferdam's AI is at its limit for now.",
  'agentRun.reason.missed': "Skipped: it couldn't run on time.",
  'agentRun.reason.unreadable': "Didn't finish: this agent can't be read anymore. Delete it and make a new one.",
  'agentRun.reason.busy': 'Skipped: a run you started was still going.',
  'agentRun.trigger.manual': 'Run now',
  'agentRun.trigger.routine': 'Routine',
  'agentRun.asks': 'It wanted to',
} as const;

export type CardStringKey = keyof typeof en;

const pt: Record<CardStringKey, string> = {
  'card.title': 'Cartão',
  'card.unsupported': 'Este cartão precisa de uma versão mais nova do Cofferdam.',
  'schedule.title': 'Agenda',
  'schedule.day': 'Seu dia',
  'schedule.week': 'Sua semana',
  'schedule.month': 'Seu mês',
  'schedule.empty': 'Nada agendado.',
  'schedule.now': 'Agora',
  'schedule.offer': 'Oferta',
  'schedule.leave': 'Folga',
  'schedule.absence': 'Ausência',
  'schedule.remote': 'Remoto',
  'schedule.more': 'Mais %{count}',
  'nextUp.title': 'A seguir',
  'nextUp.onNow': 'Em turno agora · até %{time}',
  'nextUp.onLeave': 'De folga · volta em %{date}',
  'nextUp.startsToday': 'Começa hoje · %{time}',
  'nextUp.startsTomorrow': 'Começa amanhã · %{time}',
  'nextUp.startsIn': 'Começa em %{days} dias · %{date}',
  'nextUp.none': 'Nada agendado',
  'agentRun.title': 'Agente',
  'agentRun.status.done': 'Pronto',
  'agentRun.status.needs_you': 'Precisa de você',
  'agentRun.status.failed': 'Não terminou',
  'agentRun.status.skipped': 'Pulado',
  'agentRun.status.cant_do': 'Ele ainda não consegue fazer isso. Veja o que ele pode fazer no lugar.',
  'agentRun.status.nothing_new': 'Nada de novo para contar.',
  'agentRun.status.tool_failed': 'Não terminou: ele não conseguiu ler o que precisava. Nada foi inventado. Tente mais tarde.',
  'agentRun.reason.step_cap': 'Precisa de você: ele parou no limite de passos. Execute de novo para continuar.',
  'agentRun.reason.write_wanted': 'Precisa de você: ele queria mudar algo. Nada foi feito.',
  'agentRun.reason.model_failed': 'Não terminou: o assistente não respondeu. Tente mais tarde.',
  'agentRun.reason.tool_failed': 'Não terminou: ele não conseguiu ler o que precisava. Nada foi inventado. Tente mais tarde.',
  'agentRun.reason.fair_use_cap': 'Pulado: a cota de IA deste mês acabou.',
  'agentRun.reason.ai_budget_reached': 'Pulado: a IA da Cofferdam está no limite por enquanto.',
  'agentRun.reason.missed': 'Pulado: não deu para executar na hora.',
  'agentRun.reason.unreadable': 'Não terminou: este agente não pode mais ser lido. Apague e crie um novo.',
  'agentRun.reason.busy': 'Pulado: uma execução que você iniciou ainda estava em andamento.',
  'agentRun.trigger.manual': 'Executar agora',
  'agentRun.trigger.routine': 'Rotina',
  'agentRun.asks': 'Ele queria',
};

const es: Record<CardStringKey, string> = {
  'card.title': 'Tarjeta',
  'card.unsupported': 'Esta tarjeta necesita una versión más reciente de Cofferdam.',
  'schedule.title': 'Agenda',
  'schedule.day': 'Tu día',
  'schedule.week': 'Tu semana',
  'schedule.month': 'Tu mes',
  'schedule.empty': 'Nada programado.',
  'schedule.now': 'Ahora',
  'schedule.offer': 'Oferta',
  'schedule.leave': 'Descanso',
  'schedule.absence': 'Ausencia',
  'schedule.remote': 'Remoto',
  'schedule.more': '%{count} más',
  'nextUp.title': 'Lo próximo',
  'nextUp.onNow': 'En turno ahora · hasta las %{time}',
  'nextUp.onLeave': 'De descanso · vuelves el %{date}',
  'nextUp.startsToday': 'Empieza hoy · %{time}',
  'nextUp.startsTomorrow': 'Empieza mañana · %{time}',
  'nextUp.startsIn': 'Empieza en %{days} días · %{date}',
  'nextUp.none': 'Nada programado',
  'agentRun.title': 'Agente',
  'agentRun.status.done': 'Listo',
  'agentRun.status.needs_you': 'Te necesita',
  'agentRun.status.failed': 'No terminó',
  'agentRun.status.skipped': 'Omitido',
  'agentRun.status.cant_do': 'Todavía no puede hacer eso. Mira lo que sí puede hacer.',
  'agentRun.status.nothing_new': 'Nada nuevo que contarte.',
  'agentRun.status.tool_failed': 'No terminó: no pudo leer lo que necesitaba. No se inventó nada. Inténtalo más tarde.',
  'agentRun.reason.step_cap': 'Te necesita: se detuvo en su límite de pasos. Ejecútalo de nuevo para seguir.',
  'agentRun.reason.write_wanted': 'Te necesita: quería cambiar algo. No se hizo nada.',
  'agentRun.reason.model_failed': 'No terminó: el asistente no respondió. Inténtalo más tarde.',
  'agentRun.reason.tool_failed': 'No terminó: no pudo leer lo que necesitaba. No se inventó nada. Inténtalo más tarde.',
  'agentRun.reason.fair_use_cap': 'Omitido: se acabó la cuota de IA de este mes.',
  'agentRun.reason.ai_budget_reached': 'Omitido: la IA de Cofferdam está al límite por ahora.',
  'agentRun.reason.missed': 'Omitido: no se pudo ejecutar a tiempo.',
  'agentRun.reason.unreadable': 'No terminó: este agente ya no se puede leer. Bórralo y crea uno nuevo.',
  'agentRun.reason.busy': 'Omitido: una ejecución que iniciaste seguía en curso.',
  'agentRun.trigger.manual': 'Ejecutar ahora',
  'agentRun.trigger.routine': 'Rutina',
  'agentRun.asks': 'Quería',
};

export const CARD_STRINGS: Readonly<Record<CardLocale, Readonly<Record<CardStringKey, string>>>> = {
  'en-US': en,
  'pt-BR': pt,
  'es-MX': es,
};

/** A card string in the locale, its `%{name}` placeholders filled. */
export function cardText(locale: CardLocale, key: CardStringKey, params: Record<string, string | number> = {}): string {
  const s = CARD_STRINGS[locale][key];
  return s.replace(/%\{(\w+)\}/g, (_, name: string) => (name in params ? String(params[name]) : `%{${name}}`));
}

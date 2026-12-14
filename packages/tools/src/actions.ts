// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * One action vocabulary (workspace decision 0134 rule 2): what a person does in the Cofferdam app, as the hosted
 * chat's router opens it (decision 0037; the app's `src/lib/actions.ts`) and as `hand_off` names it (decision 0085's
 * ruling (b)). Merged from the plane's `CHAT_ACTIONS` and `HAND_OFF_INTENTS`, which are derived from it below and keep
 * their order, shape and words. Append-only: an id is never renamed or reused, and a new action goes at the end.
 *
 * An action only opens a screen or names a step: the app validates it and the person confirms there (decision 0024).
 */

export interface ActionField {
  type: 'number' | 'string';
  description: string;
}

export interface ActionDef {
  id: string;
  /** What the chat's router reads when choosing the action; absent for a hand-off-only step the router never offers. */
  description?: string;
  /** The fields the chat's action model may fill; absent = opens with nothing prefilled. */
  fields?: Record<string, ActionField>;
  /** The screen shows a notice today: the chat still opens it, but says it is coming, never "ready". */
  planned?: true;
  /** Opened only by the router's hiring check, never offered by the action question. */
  hiring?: true;
  /** The hand-off's title when an agent hands this step to the app (`hand_off`); absent when it is never handed off. */
  handOff?: string;
}

/**
 * Every action, the chat's first in the router's order (its descriptions name the verbs in Portuguese and Spanish,
 * tuned on the router's evaluation: never reworded without one), then the hand-off-only steps.
 */
export const ACTIONS: readonly ActionDef[] = [
  {
    id: 'send',
    handOff: 'Send money in the Cofferdam app',
    description:
      'Send or pay money to someone, in any language (send, pay, transfer; manda, envia, paga, transfere, passa; envía, paga, transfiere), to a person or a handle such as @ana',
    fields: {
      amount: { type: 'number', description: 'The amount as a number, in whatever currency the user wrote it (dollars, USDC, reais, R$, or no currency at all); the plane reads the currency itself' },
      recipient: { type: 'string', description: 'The recipient handle without @, only if the user typed one' },
    },
  },
  {
    id: 'add_money',
    handOff: 'Add money in the Cofferdam app',
    description:
      'Add money to the account, in any language (add, top up, deposit; adicionar, depositar, colocar; añadir, depositar, recargar)',
    fields: { amount: { type: 'number', description: 'The amount as a number, in whatever currency the user wrote it (dollars, USDC, reais, R$, or no currency at all); the plane reads the currency itself' } },
  },
  {
    id: 'find_document',
    description: 'Find or show a document the user keeps in the app (a passport, a certificate, a contract)',
    fields: { query: { type: 'string', description: 'What to search for, in a few words' } },
  },
  {
    id: 'filter_activity',
    description: 'Show past payments, filtered by an app or a month',
    fields: {
      app: { type: 'string', description: 'The app the payments came from, only if named' },
      month: { type: 'string', description: 'The month, as YYYY-MM, only if named' },
    },
  },
  // Built in the app's chat on 2026-10-31 (workspace decision 0021): the card reads the CV on the phone's side, never here.
  { id: 'import_cv', description: 'Import or update a CV or resume' },
  { id: 'add_document', description: 'Add or scan a new document' },
  // A question about work is an answer, not this screen: "What's the average
  // offshore rotation in the Gulf of Mexico" opened Looking for work on the
  // founder's phone (2026-10-20); with this wording the Spanish "¿cuántas
  // horas se trabaja en una plataforma?" after a job-search exchange moved from
  // looking_for 0.73 to none 0.82, and real requests stayed above the floor.
  { id: 'looking_for', description: "Turn the user's own job search on or off, or change where they can work; not a question about jobs or the industry" },
  { id: 'message', description: 'Write a text message to a friend or a contact (tell someone something), not a payment' },
  { id: 'create_group', description: 'Create a group chat' },
  // Assignments live in the chat (workspace decision 0133 rule 1): the app draws the schedule card from the phone's own
  // copy of the blocks, so nothing about the schedule reaches a model; the router only names the view.
  {
    id: 'my_schedule',
    description:
      "Show the user's own work schedule, shifts or assignments: when they work or are off, in any language (what's my week, am I working Saturday, when am I next off; minha escala, trabalho sábado, qual meu próximo turno; mi horario, trabajo el sábado, cuándo es mi próximo turno); not a question about schedules in general",
    fields: {
      view: { type: 'string', description: 'One of next, day, week or month: next for the next shift or "when do I start", day for one day, week for a week, month for a month' },
      date: {
        type: 'string',
        description:
          'The day the user named, only if they named one, in English: today, tomorrow or yesterday, or a weekday name (monday … sunday) for "Saturday", "sábado" or "next Friday"; YYYY-MM-DD only when they wrote a date (3 March, 2026-03-03). Never turn today, tomorrow or a weekday into a date',
      },
    },
  },
  // The hirer's flow (workspace decision 0065): only the hiring check opens it,
  // so it never takes probability from the screens above. The app opens Find
  // workers with the user's message (2026-10-31, workspace decision 0073).
  { id: 'post_job', description: 'Post a job: hire a worker for work the user wants done', hiring: true },
 // Hand-off-only steps: an agent names them, the chat's router never offers them (decision 0085's ruling (b)).
  { id: 'fund_job', handOff: 'Fund the job in the Cofferdam app' },
  { id: 'award_job', handOff: 'Choose the worker in the Cofferdam app' },
  { id: 'accept_job', handOff: 'Accept the job in the Cofferdam app' },
  { id: 'check_out', handOff: 'Check the job out and release the pay in the Cofferdam app' },
  { id: 'withdraw', handOff: 'Withdraw in the Cofferdam app' },
  { id: 'approve_role_grant', handOff: 'Approve the role grant with a High passkey in the Cofferdam app' },
];

/** The chat router's view of an action (the plane's `ChatActionDef`). */
export interface ChatActionDef {
  id: string;
  description: string;
  fields?: Record<string, ActionField>;
  planned?: true;
  hiring?: true;
}

/** The actions the chat's router may open, in its order. */
export const CHAT_ACTIONS: readonly ChatActionDef[] = ACTIONS.flatMap((a) =>
  a.description
    ? [{ id: a.id, description: a.description, ...(a.fields ? { fields: a.fields } : {}), ...(a.planned ? { planned: a.planned } : {}), ...(a.hiring ? { hiring: a.hiring } : {}) }]
    : [],
);

/** The steps `hand_off` names, in the order the plane has always listed them, each with its title. */
const HAND_OFF_ORDER = ['fund_job', 'award_job', 'accept_job', 'check_out', 'send', 'add_money', 'withdraw', 'approve_role_grant'] as const;
export type HandOffIntent = (typeof HAND_OFF_ORDER)[number];

export const HAND_OFF_INTENTS: Readonly<Record<HandOffIntent, string>> = Object.fromEntries(
  HAND_OFF_ORDER.map((id) => {
    const title = ACTIONS.find((a) => a.id === id)?.handOff;
    if (!title) throw new Error(`actions.ts: ${id} has no hand-off title`);
    return [id, title];
  }),
) as Record<HandOffIntent, string>;

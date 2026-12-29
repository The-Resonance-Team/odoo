// Pure ports of the event page registration building.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   addToCart          :350-385 (the ticket loop)
//   createRegistrations :387-414
//   extractAnswers     :416-436
//   formatTextAnswers  :438-446
//   formatChoiceAnswers:447-457
// The self-order store, the rpc and the record creates stay with the caller.

import { isUserDataField } from './event-page-questions';
import type { EventQuestion, EventTicket, TicketDetails, TicketQuantities } from './types';

export type QuestionLookup = Pick<EventQuestion, 'id' | 'questionType'>;

export interface AnswerLookup {
  readonly id: number;
}

export interface ExtractedAnswers {
  readonly userData: Record<string, string>;
  readonly simpleChoice: Record<number, string>;
  readonly textAnswer: Record<number, string>;
}

/**
 * `extractAnswers` (:416-436): known questions only; user data fields fill
 * their question type, simple choices are kept apart, and other non-empty
 * values become text answers.
 */
export function extractAnswers(
  details: Readonly<Record<number, { readonly value: string }>>,
  questions: ReadonlyMap<number, QuestionLookup>,
): ExtractedAnswers {
  const userData: Record<string, string> = {};
  const simpleChoice: Record<number, string> = {};
  const textAnswer: Record<number, string> = {};

  for (const [questionId, { value }] of Object.entries(details)) {
    const id = Number(questionId);
    const question = questions.get(id);
    if (!question) {
      continue;
    }
    if (isUserDataField(question.questionType)) {
      userData[question.questionType] = value;
    }
    if (question.questionType === 'simple_choice') {
      simpleChoice[id] = value;
    } else if (value) {
      textAnswer[id] = value;
    }
  }
  return { userData, simpleChoice, textAnswer };
}

export type AnswerCommand = readonly [
  'create',
  {
    readonly question_id: number;
    readonly value_text_box?: string;
    readonly value_answer_id?: number;
  },
];

/** `formatTextAnswers` (:438-446); Odoo stores the question record, the port its id. */
export function formatTextAnswers(
  textAnswer: Readonly<Record<number, string>>,
  questions: ReadonlyMap<number, QuestionLookup>,
): AnswerCommand[] {
  return Object.entries(textAnswer).flatMap(([questionId, answer]) => {
    const question = questions.get(Number(questionId));
    if (!question) {
      return [];
    }
    return [['create', { question_id: question.id, value_text_box: answer }] as const];
  });
}

/** `formatChoiceAnswers` (:447-457); the port keeps the answer id. */
export function formatChoiceAnswers(
  simpleChoice: Readonly<Record<number, string>>,
  questions: ReadonlyMap<number, QuestionLookup>,
  answers: ReadonlyMap<number, AnswerLookup>,
): AnswerCommand[] {
  return Object.entries(simpleChoice).flatMap(([questionId, answerId]) => {
    const question = questions.get(Number(questionId));
    const answer = answers.get(Number(answerId));
    if (!question || !answer) {
      return [];
    }
    return [['create', { question_id: question.id, value_answer_id: answer.id }] as const];
  });
}

export interface RegistrationValuesInput {
  readonly ticketId: number;
  readonly formIndex: number;
  readonly eventId: number;
  readonly isMultiSlots: boolean;
  readonly selectedSlot: number | null;
  readonly posOrderLineId: number;
  readonly partnerId: number | null;
  readonly globalAnswers: Readonly<Record<number, string>>;
  readonly ticketDetails: TicketDetails;
  readonly questions: ReadonlyMap<number, QuestionLookup>;
  readonly answers: ReadonlyMap<number, AnswerLookup>;
}

/**
 * `createRegistrations` (:387-414) for one form: the global answers are merged
 * under the ticket details (details win), then the user data, the forced event
 * fields and the formatted answer commands are returned. Record values become
 * ids.
 */
export function buildRegistrationValues(input: RegistrationValuesInput): Record<string, unknown> {
  const details = input.ticketDetails[`${input.ticketId}_${input.formIndex}`] || {};
  const mergedDetails: Record<number, { readonly value: string }> = {
    ...Object.fromEntries(
      Object.entries(input.globalAnswers).map(([questionId, value]) => [
        Number(questionId),
        { value },
      ]),
    ),
    ...details,
  };
  const { userData, simpleChoice, textAnswer } = extractAnswers(mergedDetails, input.questions);

  return {
    ...userData,
    event_id: input.eventId,
    event_ticket_id: input.ticketId,
    event_slot_id: input.isMultiSlots ? input.selectedSlot : null,
    pos_order_line_id: input.posOrderLineId,
    partner_id: input.partnerId,
    registration_answer_ids: [
      ...formatTextAnswers(textAnswer, input.questions),
      ...formatChoiceAnswers(simpleChoice, input.questions, input.answers),
    ],
  };
}

export interface TicketCartLine {
  readonly ticket: EventTicket;
  readonly qty: number;
}

/**
 * The ticket loop of `addToCart` (:357-368): only event-tracked ticket products
 * with a positive quantity, matched by ticket id.
 */
export function planTicketCartLines(
  tickets: readonly EventTicket[],
  quantities: TicketQuantities,
): TicketCartLine[] {
  const eventTickets = tickets.filter((ticket) => ticket.productServiceTracking === 'event');
  return Object.entries(quantities).flatMap(([ticketId, qty]) => {
    if (qty <= 0) {
      return [];
    }
    const ticket = eventTickets.find((candidate) => candidate.id === Number(ticketId));
    return ticket ? [{ ticket, qty }] : [];
  });
}

import { describe, expect, test } from 'bun:test';

import {
  buildRegistrationValues,
  extractAnswers,
  formatChoiceAnswers,
  formatTextAnswers,
  planTicketCartLines,
  type AnswerLookup,
  type QuestionLookup,
} from '../event-page';
import type { EventTicket } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   createRegistrations :387-414, extractAnswers :416-436,
//   formatTextAnswers :438-446, formatChoiceAnswers :447-457,
//   addToCart :350-385.

const questions = new Map<number, QuestionLookup>([
  [1, { id: 1, questionType: 'name' }],
  [2, { id: 2, questionType: 'simple_choice' }],
  [3, { id: 3, questionType: 'text_box' }],
]);

const answers = new Map<number, AnswerLookup>([[30, { id: 30 }]]);

describe('extractAnswers (:416-436)', () => {
  test('splits user data, choices and text answers', () => {
    expect(
      extractAnswers(
        {
          1: { value: 'Guest' },
          2: { value: '30' },
          3: { value: 'Hello' },
          4: { value: 'unknown question' },
        },
        questions,
      ),
    ).toEqual({
      userData: { name: 'Guest' },
      simpleChoice: { 2: '30' },
      // A user-data field is also kept as a text answer, as in Odoo.
      textAnswer: { 1: 'Guest', 3: 'Hello' },
    });
  });

  test('an empty value is not a text answer', () => {
    expect(extractAnswers({ 3: { value: '' } }, questions).textAnswer).toEqual({});
  });
});

describe('format answers (:438-457)', () => {
  test('text answers become create commands with the question id', () => {
    expect(formatTextAnswers({ 3: 'Hello' }, questions)).toEqual([
      ['create', { question_id: 3, value_text_box: 'Hello' }],
    ]);
  });

  test('choice answers become create commands with the answer id', () => {
    expect(formatChoiceAnswers({ 2: '30' }, questions, answers)).toEqual([
      ['create', { question_id: 2, value_answer_id: 30 }],
    ]);
  });

  test('an unknown question or answer is skipped', () => {
    expect(formatTextAnswers({ 9: 'x' }, questions)).toEqual([]);
    expect(formatChoiceAnswers({ 2: '99' }, questions, answers)).toEqual([]);
  });
});

describe('createRegistrations (:387-414)', () => {
  const base = {
    ticketId: 10,
    formIndex: 1,
    eventId: 1,
    isMultiSlots: true,
    selectedSlot: 5,
    posOrderLineId: 99,
    partnerId: 7,
    globalAnswers: { 1: 'Global' },
    ticketDetails: { '10_1': { 2: { title: 'Choice', value: '30' } } },
    questions,
    answers,
  };

  test('merges the global answers under the ticket details and forces the event', () => {
    expect(buildRegistrationValues(base)).toEqual({
      name: 'Global',
      event_id: 1,
      event_ticket_id: 10,
      event_slot_id: 5,
      pos_order_line_id: 99,
      partner_id: 7,
      registration_answer_ids: [
        ['create', { question_id: 1, value_text_box: 'Global' }],
        ['create', { question_id: 2, value_answer_id: 30 }],
      ],
    });
  });

  test('the ticket detail wins over the global answer and a single-slot event has no slot', () => {
    const values = buildRegistrationValues({
      ...base,
      isMultiSlots: false,
      ticketDetails: { '10_1': { 1: { title: 'Name', value: 'Local' } } },
    });
    expect(values.name).toBe('Local');
    expect(values.event_slot_id).toBeNull();
  });

  test('a missing form contributes only the global answers', () => {
    const values = buildRegistrationValues({ ...base, formIndex: 2 });
    expect(values.name).toBe('Global');
    expect(values.registration_answer_ids).toEqual([
      ['create', { question_id: 1, value_text_box: 'Global' }],
    ]);
  });
});

describe('the addToCart ticket loop (:350-385)', () => {
  const ticket = (overrides: Partial<EventTicket>): EventTicket => ({
    id: 10,
    name: 'VIP',
    price: 100,
    seatsMax: 10,
    seatsAvailable: 5,
    productId: 100,
    productServiceTracking: 'event',
    ...overrides,
  });

  test('keeps positive event-tracked tickets only', () => {
    const tickets = [
      ticket({ id: 10 }),
      ticket({ id: 11, productServiceTracking: 'product' }),
      ticket({ id: 12 }),
    ];
    expect(
      planTicketCartLines(tickets, { 10: 2, 11: 1, 12: 0, 13: 1 }).map((line) => [
        line.ticket.id,
        line.qty,
      ]),
    ).toEqual([[10, 2]]);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  checkEventRegistrationVals,
  checkPosOrderLine,
  Command,
  computeLinePrice,
  createCommand,
  PosOrderValidationError,
  type EventQuestionRecord,
  type EventTicketRecord,
  type PosCommand,
  type RegistrationLookups,
} from '../order';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/models/pos_order.py
// (pinned 67611077d3ee)
//   _check_pos_order_lines         :8-43
//   _check_event_registration_vals :46-85
//   _compute_line_price            :87-90
// Odoo cases: odoo-old/addons/pos_self_order_event/tests/test_self_order_event.py
//   test_event_registration_payload_is_sanitized
//   test_event_ticket_order_price

const eventId = 1;
const ticket: EventTicketRecord = { id: 10, productId: 100, eventId };
const question: EventQuestionRecord = { id: 20 };
const otherQuestion: EventQuestionRecord = { id: 40 };
const victimAnswerId = 50;

const lookups: RegistrationLookups = {
  eventQuestionIds: [20],
  slots: new Map([
    [60, { id: 60, eventId }],
    [61, { id: 61, eventId: 2 }],
  ]),
  questions: new Map([
    [20, question],
    [40, otherQuestion],
  ]),
  answers: new Map([
    [30, { id: 30, questionId: 20 }],
    [31, { id: 31, questionId: 20 }],
    [41, { id: 41, questionId: 40 }],
    [victimAnswerId, { id: victimAnswerId, questionId: 20 }],
  ]),
};

function checkLine(registrationVals: Record<string, unknown>): PosCommand {
  return checkPosOrderLine({
    line: [
      Command.CREATE,
      0,
      {
        product_id: ticket.productId,
        qty: 1,
        event_ticket_id: ticket.id,
        event_registration_ids: [createCommand(registrationVals)],
      },
    ],
    result: [Command.CREATE, 0, {}],
    ticket,
    lineTicket: null,
    lookups,
  });
}

describe('_check_pos_order_lines (:8-43)', () => {
  // Port of test_event_registration_payload_is_sanitized: superuser writes must
  // not reach records outside the new registration.
  test('registration answer commands are create-only', () => {
    const invalidAnswerCommands: PosCommand[] = [
      [Command.UPDATE, victimAnswerId, { value_text_box: 'Hacked' }],
      [Command.DELETE, victimAnswerId],
      [Command.UNLINK, victimAnswerId],
      [Command.LINK, victimAnswerId],
      [Command.SET, 0, [victimAnswerId]] as unknown as PosCommand,
      createCommand({ question_id: otherQuestion.id, value_answer_id: 41 }),
      createCommand({ question_id: question.id, value_answer_id: 41 }),
    ];

    for (const command of invalidAnswerCommands) {
      expect(() => checkLine({ name: 'Attacker', registration_answer_ids: [command] })).toThrow(
        PosOrderValidationError,
      );
    }
  });

  test('the payload keeps only known fields and forces the line event and ticket', () => {
    const result = checkLine({
      name: 'Guest',
      email: 'guest@example.com',
      event_id: 999,
      event_ticket_id: 999,
      state: 'done',
      mail_registration_ids: [Command.CLEAR],
      registration_answer_ids: [
        createCommand({
          question_id: question.id,
          value_answer_id: 31,
          registration_id: 77,
          partner_id: 7,
        }),
      ],
    });

    expect(result[2]?.event_ticket_id).toBe(ticket.id);
    expect(result[2]?.event_registration_ids).toEqual([
      createCommand({
        event_id: eventId,
        event_ticket_id: ticket.id,
        event_slot_id: null,
        name: 'Guest',
        email: 'guest@example.com',
        phone: null,
        company_name: null,
        registration_answer_ids: [
          createCommand({ question_id: question.id, value_answer_id: 31, value_text_box: null }),
        ],
      }),
    ]);
    // The victim answer is never touched.
    expect(lookups.answers.get(victimAnswerId)).toEqual({
      id: victimAnswerId,
      questionId: 20,
    });
  });

  test('a ticket whose product differs from the line product leaves the result as-is', () => {
    const result: PosCommand = [Command.CREATE, 0, {}];
    expect(
      checkPosOrderLine({
        line: [Command.CREATE, 0, { product_id: 200, event_ticket_id: ticket.id }],
        result,
        ticket,
        lineTicket: null,
        lookups,
      }),
    ).toBe(result);
  });

  test('registrations require a ticket', () => {
    expect(() =>
      checkPosOrderLine({
        line: [
          Command.CREATE,
          0,
          { product_id: 100, event_registration_ids: [createCommand({ name: 'Guest' })] },
        ],
        result: [Command.CREATE, 0, {}],
        ticket: null,
        lineTicket: null,
        lookups,
      }),
    ).toThrow('Event registrations require an event ticket.');
  });

  test('an update line cannot edit its registrations', () => {
    expect(() =>
      checkPosOrderLine({
        line: [
          Command.UPDATE,
          5,
          {
            product_id: ticket.productId,
            event_registration_ids: [createCommand({ name: 'Guest' })],
          },
        ],
        result: [Command.UPDATE, 5, {}],
        ticket,
        lineTicket: ticket,
        lookups,
      }),
    ).toThrow('Event ticket and registration cannot be edited or removed once set.');
  });

  test('the quantity cannot be below the registration count unless zero', () => {
    const twoRegistrations = [createCommand({ name: 'One' }), createCommand({ name: 'Two' })];
    expect(() =>
      checkPosOrderLine({
        line: [
          Command.CREATE,
          0,
          {
            product_id: ticket.productId,
            qty: 1,
            event_ticket_id: ticket.id,
            event_registration_ids: twoRegistrations,
          },
        ],
        result: [Command.CREATE, 0, {}],
        ticket,
        lineTicket: null,
        lookups,
      }),
    ).toThrow(
      'The quantity of the event ticket cannot be less than the number of event registrations.',
    );

    // qty 0 skips the check, as `line_qty > 0` does.
    expect(() =>
      checkPosOrderLine({
        line: [
          Command.CREATE,
          0,
          {
            product_id: ticket.productId,
            qty: 0,
            event_ticket_id: ticket.id,
            event_registration_ids: twoRegistrations,
          },
        ],
        result: [Command.CREATE, 0, {}],
        ticket,
        lineTicket: null,
        lookups,
      }),
    ).not.toThrow();
  });
});

describe('_check_event_registration_vals (:46-85)', () => {
  test('a slot from another event is invalid', () => {
    expect(() => checkEventRegistrationVals(ticket, { event_slot_id: 61 }, lookups)).toThrow(
      'Invalid event slot.',
    );
  });

  test('a known slot is kept and an unknown one becomes null', () => {
    expect(checkEventRegistrationVals(ticket, { event_slot_id: 60 }, lookups).event_slot_id).toBe(
      60,
    );
    expect(
      checkEventRegistrationVals(ticket, { event_slot_id: 999 }, lookups).event_slot_id,
    ).toBeNull();
  });

  test('an answer to a question outside the event is invalid', () => {
    expect(() =>
      checkEventRegistrationVals(
        ticket,
        { registration_answer_ids: [createCommand({ question_id: otherQuestion.id })] },
        lookups,
      ),
    ).toThrow('Invalid event question answer.');
  });
});

describe('_compute_line_price (:87-90)', () => {
  // Port of test_event_ticket_order_price: the ticket price wins over the
  // product price during recomputation.
  test('a ticket line uses the ticket price', () => {
    expect(
      computeLinePrice({ price: 50, lineProductId: 100, ticket: { price: 80, productId: 100 } }),
    ).toBe(80);
  });

  test('another product keeps the super price', () => {
    expect(
      computeLinePrice({ price: 50, lineProductId: 200, ticket: { price: 80, productId: 100 } }),
    ).toBe(50);
  });

  test('a line without a ticket keeps the super price', () => {
    expect(computeLinePrice({ price: 50, lineProductId: 100, ticket: null })).toBe(50);
  });
});

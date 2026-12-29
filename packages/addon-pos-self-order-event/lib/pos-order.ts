// Pure ports of the pos_self_order_event pos.order extensions.
// Source: odoo-old/addons/pos_self_order_event/models/pos_order.py
// (pinned 67611077d3ee):
//   _check_pos_order_lines         :8-43
//   _check_event_registration_vals :46-85
//   _compute_line_price            :87-90
// The ORM browse/exists lookups, the super() result and the writes stay with
// the caller; this module takes their plain values and returns the decision.

/** Odoo's `Command` values used by the ported methods. */
export const Command = {
  CREATE: 0,
  UPDATE: 1,
  DELETE: 2,
  UNLINK: 3,
  LINK: 4,
  SET: 5,
  CLEAR: 6,
} as const;

/** An Odoo command tuple `[command, id, values]`. */
export type PosCommand = readonly [command: number, id: number, values?: Record<string, unknown>];

/** `Command.create(values)`. */
export function createCommand(values: Record<string, unknown>): PosCommand {
  return [Command.CREATE, 0, values];
}

export type PosOrderErrorCode =
  | 'missing-ticket'
  | 'immutable-registration'
  | 'immutable-answer'
  | 'invalid-slot'
  | 'invalid-answer'
  | 'quantity-below-registrations';

/** The English ValueError message Odoo raises, with a stable code. */
export class PosOrderValidationError extends Error {
  readonly code: PosOrderErrorCode;

  constructor(message: string, code: PosOrderErrorCode) {
    super(message);
    this.name = 'PosOrderValidationError';
    this.code = code;
  }
}

/** The event ticket fields the line check reads. */
export interface EventTicketRecord {
  readonly id: number;
  readonly productId: number | null;
  readonly eventId: number | null;
}

export interface EventSlotRecord {
  readonly id: number;
  readonly eventId: number | null;
}

export interface EventQuestionRecord {
  readonly id: number;
}

export interface EventQuestionAnswerRecord {
  readonly id: number;
  readonly questionId: number | null;
}

/** The browsed records `_check_event_registration_vals` reads from the env. */
export interface RegistrationLookups {
  /** `ticket.event_id.question_ids.ids`. */
  readonly eventQuestionIds: readonly number[];
  readonly slots: ReadonlyMap<number, EventSlotRecord>;
  readonly questions: ReadonlyMap<number, EventQuestionRecord>;
  readonly answers: ReadonlyMap<number, EventQuestionAnswerRecord>;
}

function toId(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Python `==` for an id: an empty recordset id is False, which equals 0 but not
 * None. `lineProductId` undefined is None (the key is absent).
 */
function sameOdooId(ticketProductId: number | null, lineProductId: unknown): boolean {
  if (ticketProductId === null) {
    return lineProductId === 0;
  }
  return ticketProductId === lineProductId;
}

function commandValues(command: PosCommand): Record<string, unknown> {
  return command[2] ?? {};
}

/**
 * `_check_event_registration_vals` (:46-85): keep only known fields and force
 * the event, ticket and slot from the line. Returns the sanitized values;
 * command tuples become `Command.create` values. Raises on an invalid slot or
 * answer, or on any answer command that is not a create.
 */
export function checkEventRegistrationVals(
  ticket: EventTicketRecord,
  vals: Record<string, unknown>,
  lookups: RegistrationLookups,
): Record<string, unknown> {
  const eventId = ticket.eventId;
  const slotId = toId(vals.event_slot_id);
  const slot = slotId === null ? null : (lookups.slots.get(slotId) ?? null);
  const answers: PosCommand[] = [];

  if (slot && slot.eventId !== eventId) {
    throw new PosOrderValidationError('Invalid event slot.', 'invalid-slot');
  }

  const commands = vals.registration_answer_ids;
  for (const command of Array.isArray(commands) ? (commands as PosCommand[]) : []) {
    if (command[0] !== Command.CREATE) {
      throw new PosOrderValidationError(
        'Event ticket and registration cannot be edited or removed once set.',
        'immutable-answer',
      );
    }

    const answerVals = commandValues(command);
    const questionId = toId(answerVals.question_id);
    const valueAnswerId = toId(answerVals.value_answer_id);
    const question = questionId === null ? null : (lookups.questions.get(questionId) ?? null);
    const valueAnswer =
      valueAnswerId === null ? null : (lookups.answers.get(valueAnswerId) ?? null);

    if (
      !question ||
      !lookups.eventQuestionIds.includes(question.id) ||
      (valueAnswer && valueAnswer.questionId !== question.id)
    ) {
      throw new PosOrderValidationError('Invalid event question answer.', 'invalid-answer');
    }

    answers.push(
      createCommand({
        question_id: question.id,
        value_answer_id: valueAnswer?.id ?? null,
        value_text_box: answerVals.value_text_box ?? null,
      }),
    );
  }

  return {
    event_id: eventId,
    event_ticket_id: ticket.id,
    event_slot_id: slot?.id ?? null,
    registration_answer_ids: answers,
    name: vals.name ?? null,
    email: vals.email ?? null,
    phone: vals.phone ?? null,
    company_name: vals.company_name ?? null,
  };
}

export interface CheckPosOrderLineInput {
  /** The incoming line command. */
  readonly line: PosCommand;
  /** The `super()._check_pos_order_lines(...)` result. */
  readonly result: PosCommand;
  /** `event.event.ticket.browse(line_data.event_ticket_id).exists()`. */
  readonly ticket: EventTicketRecord | null;
  /** `pos.order.line.browse(result[1]).event_ticket_id` for an update. */
  readonly lineTicket: EventTicketRecord | null;
  readonly lookups: RegistrationLookups;
}

/**
 * `_check_pos_order_lines` (:8-43): sanitize the event ticket and registration
 * commands of a create/update line. Raises when a registration has no ticket,
 * when it is edited, or when the line quantity is below the registration count.
 * A ticket whose product differs from the line product leaves the result as-is.
 */
export function checkPosOrderLine(input: CheckPosOrderLineInput): PosCommand {
  const { line, ticket, lookups } = input;
  let result = input.result;

  if (line[0] !== Command.CREATE && line[0] !== Command.UPDATE) {
    return result;
  }

  const lineData = commandValues(line);
  if (ticket && !sameOdooId(ticket.productId, lineData.product_id)) {
    return result;
  }

  const values = { ...commandValues(result) };
  result = [result[0], result[1], values];

  if (line[0] === Command.CREATE) {
    values.event_ticket_id = ticket?.id ?? null;
  }

  const commands = lineData.event_registration_ids;
  if (Array.isArray(commands) && commands.length > 0) {
    const lineTicket = line[0] === Command.CREATE ? ticket : input.lineTicket;

    if (!lineTicket) {
      throw new PosOrderValidationError(
        'Event registrations require an event ticket.',
        'missing-ticket',
      );
    }

    const registrations: PosCommand[] = [];
    values.event_registration_ids = registrations;
    for (const command of commands as PosCommand[]) {
      if (command[0] !== Command.CREATE || line[0] !== Command.CREATE) {
        throw new PosOrderValidationError(
          'Event ticket and registration cannot be edited or removed once set.',
          'immutable-registration',
        );
      }
      registrations.push(
        createCommand(checkEventRegistrationVals(lineTicket, commandValues(command), lookups)),
      );
    }

    const lineQty = Number(lineData.qty ?? 1);
    if (line[0] === Command.CREATE && lineQty < registrations.length && lineQty > 0) {
      throw new PosOrderValidationError(
        'The quantity of the event ticket cannot be less than the number of event registrations.',
        'quantity-below-registrations',
      );
    }
  }

  return result;
}

export interface LinePriceInput {
  /** The price the super compute would produce. */
  readonly price: number;
  readonly lineProductId: number | null;
  /** `line.event_ticket_id`, null when the line has none. */
  readonly ticket: { readonly price: number; readonly productId: number | null } | null;
}

/**
 * `_compute_line_price` (:87-90): a ticket line takes the ticket price when the
 * ticket product is the line product; otherwise the super price is kept.
 */
export function computeLinePrice(input: LinePriceInput): number {
  if (input.ticket && input.ticket.productId === input.lineProductId) {
    return input.ticket.price;
  }
  return input.price;
}

// Plain-value shapes shared by the pos_self_order_event ports.
// Recordsets, ORM fields, browser services and model registries stay with the
// caller; these interfaces carry only the values the pure decisions read.

import type { QuestionType } from '@odoo/addon-event';

/** `event.event.ticket` values used by the self-order ports. */
export interface EventTicket {
  readonly id: number;
  readonly name: string;
  readonly price: number;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly productId: number | null;
  /** `ticket.product_id.service_tracking`. */
  readonly productServiceTracking: string | null;
}

/** `event.event` values used by the self-order ports. */
export interface EventSummary {
  readonly id: number;
  /** `seats_limited`. */
  readonly seatsLimited: boolean;
  /** `seats_available`. */
  readonly seatsAvailable: number;
  /** `is_multi_slots`. */
  readonly isMultiSlots: boolean;
  /** `event.event_slot_ids.ids`. */
  readonly slotIds: readonly number[];
  /** `event.event_ticket_ids`. */
  readonly tickets: readonly EventTicket[];
}

/** `event.question` values used by the event page. */
export interface EventQuestion {
  readonly id: number;
  /** `question_type`. */
  readonly questionType: QuestionType;
  /** `once_per_order`. */
  readonly oncePerOrder: boolean;
  /** `is_mandatory_answer`. */
  readonly isMandatoryAnswer: boolean;
}

/** One attendee form: a ticket bought `index` times. */
export interface TicketForm {
  readonly ticketId: number;
  readonly ticketName: string;
  readonly index: number;
}

export interface TicketDetail {
  readonly title: string;
  readonly value: string;
}

/** Answers per `${ticketId}_${index}` form, then per question id. */
export type TicketDetails = Readonly<Record<string, Readonly<Record<number, TicketDetail>>>>;

/** Ticket id to selected quantity. */
export type TicketQuantities = Readonly<Record<number, number>>;

/** `null` availability is represented as `'unlimited'`, as the event page does. */
export type SlotTicketAvailability = number | 'unlimited';

/** Ticket id to slot id to availability. */
export type SlotTicketAvailabilities = Readonly<
  Record<number, Readonly<Record<number, SlotTicketAvailability>>>
>;

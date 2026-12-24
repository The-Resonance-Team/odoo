// Pure POS data loading lists and domains for pos_event models.
// Source: odoo-old/addons/pos_event/models/*.py (pinned 67611077d3ee)
// The caller runs the search and serializes the fields.

import type { Domain } from '@odoo/addon-event/registration';

export const EVENT_EVENT_POS_FIELDS = [
  'id',
  'name',
  'seats_available',
  'event_ticket_ids',
  'registration_ids',
  'seats_limited',
  'write_date',
  'question_ids',
  'general_question_ids',
  'specific_question_ids',
  'seats_max',
  'is_multi_slots',
  'event_slot_ids',
  'image_1024',
] as const;

export const EVENT_QUESTION_POS_FIELDS = [
  'title',
  'question_type',
  'event_type_ids',
  'event_ids',
  'sequence',
  'once_per_order',
  'is_mandatory_answer',
  'answer_ids',
] as const;

export const EVENT_QUESTION_ANSWER_POS_FIELDS = ['question_id', 'name', 'sequence'] as const;

export const EVENT_REGISTRATION_POS_FIELDS = [
  'id',
  'event_id',
  'event_ticket_id',
  'event_slot_id',
  'pos_order_line_id',
  'pos_order_id',
  'phone',
  'uuid',
  'company_name',
  'email',
  'name',
  'registration_answer_ids',
  'write_date',
] as const;

export const EVENT_REGISTRATION_ANSWER_POS_FIELDS = [
  'question_id',
  'registration_id',
  'value_answer_id',
  'value_text_box',
  'partner_id',
  'write_date',
  'event_id',
  'uuid',
] as const;

export const EVENT_SLOT_POS_FIELDS = [
  'id',
  'date',
  'display_name',
  'event_id',
  'registration_ids',
  'seats_available',
  'start_datetime',
] as const;

export const EVENT_TICKET_POS_FIELDS = [
  'id',
  'name',
  'event_id',
  'seats_used',
  'seats_available',
  'limit_max_per_order',
  'price',
  'product_id',
  'seats_max',
  'start_sale_datetime',
  'end_sale_datetime',
] as const;

export const POS_ORDER_LINE_EVENT_POS_FIELDS = [
  'event_ticket_id',
  'event_registration_ids',
] as const;

/** `pos_order_line._load_pos_data_fields`: super fields plus the event fields. */
export function appendPosOrderLineEventFields(base: readonly string[]): string[] {
  return [...base, ...POS_ORDER_LINE_EVENT_POS_FIELDS];
}

export const POS_SESSION_EVENT_MODELS = [
  'event.event.ticket',
  'event.event',
  'event.slot',
  'event.registration',
  'event.question',
  'event.question.answer',
  'event.registration.answer',
] as const;

/** `pos_session._load_pos_data_models`: super models plus the event models. */
export function appendPosSessionEventModels(base: readonly string[]): string[] {
  return [...base, ...POS_SESSION_EVENT_MODELS];
}

export const EVENT_EVENT_DEPENDENCIES = ['event.event.ticket'] as const;
export const EVENT_QUESTION_DEPENDENCIES = ['event.event'] as const;
export const EVENT_QUESTION_ANSWER_DEPENDENCIES = ['event.question'] as const;
export const EVENT_TICKET_DEPENDENCIES = ['product.product'] as const;

/** `event.event._load_pos_data_domain` (event_event.py:29-31). */
export function eventEventLoadDomain(eventTicketIds: readonly number[]): Domain {
  return [['event_ticket_ids', 'in', [...eventTicketIds]]];
}

/** `event.question._load_pos_data_domain` (event_question.py:14-16). */
export function eventQuestionLoadDomain(eventIds: readonly number[]): Domain {
  return [['event_ids', 'in', [...eventIds]]];
}

/** `event.question.answer._load_pos_data_domain` (event_question_answer.py:14-16). */
export function eventQuestionAnswerLoadDomain(questionIds: readonly number[]): Domain {
  return [['question_id', 'in', [...questionIds]]];
}

/** `event.registration._load_pos_data_domain` and its answer (False: all). */
export function eventRegistrationLoadDomain(): false {
  return false;
}

/** `pos_event/event_registration_answer._load_pos_data_domain` (False: all). */
export function eventRegistrationAnswerLoadDomain(): false {
  return false;
}

export interface EventSlotLoadDomainInput {
  readonly companyId: number;
  readonly eventIds: readonly number[];
  readonly now: Date;
}

/** `event.slot._load_pos_data_domain` (event_slot.py:9-16). */
export function eventSlotLoadDomain(input: EventSlotLoadDomainInput): Domain {
  return [
    ['event_id.is_finished', '=', false],
    ['event_id.company_id', '=', input.companyId],
    ['event_id', 'in', [...input.eventIds]],
    ['start_datetime', '>=', input.now],
  ];
}

export interface EventTicketLoadDomainInput {
  readonly companyId: number;
  readonly productIds: readonly number[];
  readonly now: Date;
}

/** `event.event.ticket._load_pos_data_domain` (event_ticket.py:9-17). */
export function eventTicketLoadDomain(input: EventTicketLoadDomainInput): Domain {
  return [
    ['event_id.is_finished', '=', false],
    ['event_id.company_id', '=', input.companyId],
    ['product_id', 'in', [...input.productIds]],
    '|',
    ['end_sale_datetime', '>=', input.now],
    ['end_sale_datetime', '=', false],
    '|',
    ['start_sale_datetime', '<=', input.now],
    ['start_sale_datetime', '=', false],
  ];
}

/** `pos_order.action_view_attendee_list` domain (pos_order.py:15-18). */
export function buildAttendeeListDomain(orderIds: readonly number[]): Domain {
  return [['pos_order_id', 'in', [...orderIds]]];
}

export const EVENT_REGISTRATION_ACTION_XMLID = 'event.event_registration_action_tree';
export const EVENT_TICKET_REPORT_XMLID = 'event.action_report_event_registration_full_page_ticket';
export const EVENT_BADGE_REPORT_XMLID = 'event.action_report_event_registration_badge';

import { describe, expect, test } from 'bun:test';

import {
  appendPosOrderLineEventFields,
  appendPosSessionEventModels,
  buildAttendeeListDomain,
  EVENT_EVENT_POS_FIELDS,
  EVENT_QUESTION_ANSWER_POS_FIELDS,
  EVENT_QUESTION_POS_FIELDS,
  EVENT_REGISTRATION_ANSWER_POS_FIELDS,
  EVENT_REGISTRATION_POS_FIELDS,
  EVENT_SLOT_POS_FIELDS,
  EVENT_TICKET_POS_FIELDS,
  eventEventLoadDomain,
  eventQuestionAnswerLoadDomain,
  eventQuestionLoadDomain,
  eventRegistrationAnswerLoadDomain,
  eventRegistrationLoadDomain,
  eventSlotLoadDomain,
  eventTicketLoadDomain,
  POS_SESSION_EVENT_MODELS,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_event/models/*.py (pinned
// 67611077d3ee) _load_pos_data_fields/domain/models.

describe('_load_pos_data_fields', () => {
  test('field lists match the addon models', () => {
    expect(EVENT_EVENT_POS_FIELDS).toContain('image_1024');
    expect(EVENT_EVENT_POS_FIELDS).toContain('event_slot_ids');
    expect(EVENT_QUESTION_POS_FIELDS).toEqual([
      'title',
      'question_type',
      'event_type_ids',
      'event_ids',
      'sequence',
      'once_per_order',
      'is_mandatory_answer',
      'answer_ids',
    ]);
    expect(EVENT_QUESTION_ANSWER_POS_FIELDS).toEqual(['question_id', 'name', 'sequence']);
    expect(EVENT_REGISTRATION_POS_FIELDS).toContain('uuid');
    expect(EVENT_REGISTRATION_ANSWER_POS_FIELDS).toContain('value_text_box');
    expect(EVENT_SLOT_POS_FIELDS).toContain('start_datetime');
    expect(EVENT_TICKET_POS_FIELDS).toContain('limit_max_per_order');
  });

  test('pos.order.line and pos.session append their event entries', () => {
    expect(appendPosOrderLineEventFields(['id'])).toEqual([
      'id',
      'event_ticket_id',
      'event_registration_ids',
    ]);
    expect(appendPosSessionEventModels(['pos.order'])).toEqual([
      'pos.order',
      ...POS_SESSION_EVENT_MODELS,
    ]);
  });
});

describe('_load_pos_data_domain', () => {
  test('event, question and suggested answer domains filter by parents', () => {
    expect(eventEventLoadDomain([3, 4])).toEqual([['event_ticket_ids', 'in', [3, 4]]]);
    expect(eventQuestionLoadDomain([1, 2])).toEqual([['event_ids', 'in', [1, 2]]]);
    expect(eventQuestionAnswerLoadDomain([5])).toEqual([['question_id', 'in', [5]]]);
    expect(eventRegistrationLoadDomain()).toBe(false);
    expect(eventRegistrationAnswerLoadDomain()).toBe(false);
    expect(buildAttendeeListDomain([8])).toEqual([['pos_order_id', 'in', [8]]]);
  });

  test('slot domain filters unfinished company events from now', () => {
    const now = new Date('2026-01-02T03:04:05.000Z');
    expect(eventSlotLoadDomain({ companyId: 7, eventIds: [1, 2], now })).toEqual([
      ['event_id.is_finished', '=', false],
      ['event_id.company_id', '=', 7],
      ['event_id', 'in', [1, 2]],
      ['start_datetime', '>=', now],
    ]);
  });

  test('ticket domain includes open sale windows or unset bounds', () => {
    const now = new Date('2026-01-02T03:04:05.000Z');
    expect(eventTicketLoadDomain({ companyId: 7, productIds: [9], now })).toEqual([
      ['event_id.is_finished', '=', false],
      ['event_id.company_id', '=', 7],
      ['product_id', 'in', [9]],
      '|',
      ['end_sale_datetime', '>=', now],
      ['end_sale_datetime', '=', false],
      '|',
      ['start_sale_datetime', '<=', now],
      ['start_sale_datetime', '=', false],
    ]);
  });
});

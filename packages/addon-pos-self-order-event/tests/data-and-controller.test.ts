import { describe, expect, test } from 'bun:test';

import {
  buildRegistrationsDataResponse,
  canReturnContent,
  checkRegistrationDataParams,
  checkSlotAvailabilityParams,
  extendPosSelfDataFields,
  extendSelfDataModels,
  POS_SELF_EVENT_DATA_MODELS,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/ (pinned 67611077d3ee)
//   models/event_event.py :9-18
//   models/pos_config.py  :9-11
//   controllers/main.py   :10-41

describe('_load_pos_self_data_fields (event_event.py:9-10)', () => {
  test('appends image_1024 to the super fields', () => {
    expect(extendPosSelfDataFields(['name', 'description'])).toEqual([
      'name',
      'description',
      'image_1024',
    ]);
    expect(extendPosSelfDataFields([])).toEqual(['image_1024']);
  });
});

describe('_can_return_content (event_event.py:12-18)', () => {
  test('an image size field is public when the event has tickets', () => {
    for (const fieldName of ['image_1920', 'image_1024', 'image_512', 'image_256', 'image_128']) {
      expect(canReturnContent({ fieldName, hasEventTickets: true, superAllowed: false })).toBe(
        true,
      );
    }
  });

  test('without tickets or for another field, the super decision stands', () => {
    expect(
      canReturnContent({ fieldName: 'image_1024', hasEventTickets: false, superAllowed: true }),
    ).toBe(true);
    expect(
      canReturnContent({ fieldName: 'image_1024', hasEventTickets: false, superAllowed: false }),
    ).toBe(false);
    expect(
      canReturnContent({ fieldName: 'name', hasEventTickets: true, superAllowed: false }),
    ).toBe(false);
    expect(canReturnContent({ fieldName: null, hasEventTickets: true, superAllowed: true })).toBe(
      true,
    );
  });
});

describe('_load_self_data_models (pos_config.py:9-11)', () => {
  test('appends the event models to the super list', () => {
    expect(extendSelfDataModels(['pos.order'])).toEqual([
      'pos.order',
      ...POS_SELF_EVENT_DATA_MODELS,
    ]);
    expect(POS_SELF_EVENT_DATA_MODELS).toContain('event.registration.answer');
  });
});

describe('the controller parameter checks (controllers/main.py)', () => {
  test('get_slot_availability needs an event and a ticket list (:13-14)', () => {
    expect(checkSlotAvailabilityParams({ eventId: 1, slotTickets: [[1, 2]] })).toBe(true);
    expect(checkSlotAvailabilityParams({ eventId: null, slotTickets: [[1, 2]] })).toBe(false);
    expect(checkSlotAvailabilityParams({ eventId: 1, slotTickets: [] })).toBe(false);
    expect(checkSlotAvailabilityParams({ eventId: 1 })).toBe(false);
  });

  test('get_order_registrations_data needs an order and a ticket (:22-23)', () => {
    expect(checkRegistrationDataParams({ orderId: 1, eventTicketId: 2 })).toBe(true);
    expect(checkRegistrationDataParams({ orderId: 1 })).toBe(false);
    expect(checkRegistrationDataParams({ eventTicketId: 2 })).toBe(false);
  });

  test('the response shape (:37-41)', () => {
    expect(
      buildRegistrationsDataResponse({ eventId: 1, registrationIds: [2, 3], ticketsHash: 'h' }),
    ).toEqual({ event_id: 1, registration_ids: [2, 3], tickets_hash: 'h' });
  });
});

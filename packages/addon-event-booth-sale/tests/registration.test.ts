// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/event_booth_registration.py:29-84
// Odoo tests: test_event_booth_sale.py test_event_booth_registrations_inverse
// (the registrations follow the selected booths).
import { describe, expect, test } from 'bun:test';

import {
  BOOTH_CONFIRMATION_FIELDS,
  buildBoothReservedMessage,
  computeRegistrationContactEmail,
  computeRegistrationContactName,
  computeRegistrationContactPhone,
  planPendingRegistrationCancellation,
  registrationConfirmationValues,
} from '../index';

describe('event.booth.registration contact computes (event_booth_registration.py:29-45)', () => {
  test('an empty contact takes the order partner value', () => {
    expect(computeRegistrationContactName(null, 'Azure Interior')).toBe('Azure Interior');
    expect(computeRegistrationContactEmail(null, 'azure@example.com')).toBe('azure@example.com');
    expect(computeRegistrationContactPhone(null, '+1 555 0100')).toBe('+1 555 0100');
  });

  test('a filled contact is kept and an empty partner gives null', () => {
    expect(computeRegistrationContactName('Custom', 'Azure Interior')).toBe('Custom');
    expect(computeRegistrationContactEmail('', 'azure@example.com')).toBe('azure@example.com');
    expect(computeRegistrationContactPhone(null, null)).toBeNull();
  });
});

describe('event.booth.registration confirmation values (event_booth_registration.py:47-57)', () => {
  test('the confirmation fields are the five registration fields', () => {
    expect(BOOTH_CONFIRMATION_FIELDS).toEqual([
      'sale_order_line_id',
      'partner_id',
      'contact_name',
      'contact_email',
      'contact_phone',
    ]);
  });

  test('relations become ids and chars keep their value', () => {
    expect(
      registrationConfirmationValues({
        saleOrderLineId: 11n,
        partnerId: 7n,
        contactName: 'Azure Interior',
        contactEmail: 'azure@example.com',
        contactPhone: null,
      }),
    ).toEqual({
      sale_order_line_id: 11n,
      partner_id: 7n,
      contact_name: 'Azure Interior',
      contact_email: 'azure@example.com',
      contact_phone: null,
    });
  });
});

describe('pending registration cancellation (event_booth_registration.py:59-84)', () => {
  test('the message lists the confirmed booths, escaped like markupsafe', () => {
    expect(buildBoothReservedMessage(['Test Booth 1', 'A & B'])).toBe(
      '<p>Your order has been cancelled because the following booths have been reserved: <ul><li>Test Booth 1</li><li>A &amp; B</li></ul></p>',
    );
  });

  test('the other registrations of the confirmed booths are planned', () => {
    const plan = planPendingRegistrationCancellation({
      confirmedRegistrationIds: [1n],
      confirmedBoothIds: [10n],
      confirmedBoothDisplayNames: ['Test Booth 1'],
      registrations: [
        { id: 1n, eventBoothId: 10n, saleOrderId: 100n, orderUserIdPartnerIds: [7n] },
        { id: 2n, eventBoothId: 10n, saleOrderId: 100n, orderUserIdPartnerIds: [7n] },
        { id: 3n, eventBoothId: 10n, saleOrderId: 101n, orderUserIdPartnerIds: [8n] },
        { id: 4n, eventBoothId: 11n, saleOrderId: 102n, orderUserIdPartnerIds: [9n] },
      ],
    });

    expect(plan.unlinkRegistrationIds).toEqual([2n, 3n]);
    // One cancellation per sale order, in first appearance order.
    expect(plan.orderCancellations).toEqual([
      { saleOrderId: 100n, partnerIds: [7n] },
      { saleOrderId: 101n, partnerIds: [8n] },
    ]);
    expect(plan.messageBody).toBe(
      '<p>Your order has been cancelled because the following booths have been reserved: <ul><li>Test Booth 1</li></ul></p>',
    );
  });

  test('a registration without a sale order is unlinked but not cancelled', () => {
    const plan = planPendingRegistrationCancellation({
      confirmedRegistrationIds: [1n],
      confirmedBoothIds: [10n],
      confirmedBoothDisplayNames: ['Test Booth 1'],
      registrations: [
        { id: 1n, eventBoothId: 10n, saleOrderId: 100n, orderUserIdPartnerIds: [7n] },
        { id: 2n, eventBoothId: 10n, saleOrderId: null, orderUserIdPartnerIds: [] },
      ],
    });
    expect(plan.unlinkRegistrationIds).toEqual([2n]);
    expect(plan.orderCancellations).toEqual([]);
  });
});

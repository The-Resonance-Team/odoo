// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/sale_order_line.py:78-89
// Odoo tests: test_event_booth_sale.py test_event_booth_prices_with_sale_order
// and test_event_booth_with_invoice (booking on confirmation, paid on invoice).
import { describe, expect, test } from 'bun:test';

import { planEventBoothUpdate } from '../index';

const availableBooth = { id: 10n, displayName: 'Test Booth 1', isAvailable: true };
const otherAvailableBooth = { id: 11n, displayName: 'Test Booth 2', isAvailable: true };

describe('sale.order.line _update_event_booths (sale_order_line.py:78-89)', () => {
  test('non booth lines are ignored', () => {
    expect(
      planEventBoothUpdate([
        {
          serviceTracking: 'event',
          pendingBooths: [availableBooth],
          confirmedBoothIds: [],
          registrationIds: [1n],
        },
      ]),
    ).toEqual({ error: null, confirmRegistrationIds: [], paidBoothIds: [] });
  });

  test('available pending booths confirm their registrations', () => {
    expect(
      planEventBoothUpdate([
        {
          serviceTracking: 'event_booth',
          pendingBooths: [availableBooth, otherAvailableBooth],
          confirmedBoothIds: [],
          registrationIds: [1n, 2n],
        },
      ]),
    ).toEqual({ error: null, confirmRegistrationIds: [1n, 2n], paidBoothIds: [] });
  });

  test('an unavailable pending booth blocks with the exact message', () => {
    const unavailable = { id: 12n, displayName: 'Test Booth 3', isAvailable: false };
    expect(
      planEventBoothUpdate([
        {
          serviceTracking: 'event_booth',
          pendingBooths: [availableBooth, unavailable],
          confirmedBoothIds: [],
          registrationIds: [1n, 2n],
        },
      ]),
    ).toEqual({
      error:
        'The following booths are unavailable, please remove them to continue : \n\t- Test Booth 3',
      confirmRegistrationIds: [],
      paidBoothIds: [],
    });
  });

  test('set_paid marks the confirmed booths paid', () => {
    // _invoice_paid_hook (account_move.py:10-15) calls it with set_paid=True;
    // test_event_booth_with_invoice asserts is_paid after the payment.
    expect(
      planEventBoothUpdate(
        [
          {
            serviceTracking: 'event_booth',
            pendingBooths: [],
            confirmedBoothIds: [10n, 11n],
            registrationIds: [],
          },
        ],
        true,
      ),
    ).toEqual({ error: null, confirmRegistrationIds: [], paidBoothIds: [10n, 11n] });
  });

  test('set_paid marks the just confirmed pending booths paid', () => {
    expect(
      planEventBoothUpdate(
        [
          {
            serviceTracking: 'event_booth',
            pendingBooths: [availableBooth],
            confirmedBoothIds: [],
            registrationIds: [1n],
          },
        ],
        true,
      ),
    ).toEqual({ error: null, confirmRegistrationIds: [1n], paidBoothIds: [10n] });
  });

  test('pending booths are not confirmed when the line already has booths', () => {
    expect(
      planEventBoothUpdate(
        [
          {
            serviceTracking: 'event_booth',
            pendingBooths: [otherAvailableBooth],
            confirmedBoothIds: [10n],
            registrationIds: [1n],
          },
        ],
        true,
      ),
    ).toEqual({ error: null, confirmRegistrationIds: [], paidBoothIds: [10n] });
  });
});

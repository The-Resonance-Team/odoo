import { describe, expect, test } from 'bun:test';

import {
  checkServiceAmountInverse,
  checkServiceUnlink,
  computeServiceAmount,
  computeServiceVehicleId,
  SERVICE_AMOUNT_LINKED_MESSAGE,
  SERVICE_DELETE_LINKED_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/
// fleet_vehicle_log_services.py (pinned 67611077d3ee). Odoo cases:
// addons/account_fleet/tests/test_fleet_vehicle_log_services.py
// test_service_bill_change_vehicle (clearing the line vehicle deletes the
// service), test_service_log_deletion (a bill-linked service cannot be
// deleted, an unlinked one can) and test_service_bill_right_amount.

describe('computeServiceVehicleId (_compute_vehicle_id, :17-23)', () => {
  test('a bill line vehicle is copied', () => {
    expect(computeServiceVehicleId(7n, null)).toBe(7n);
    expect(computeServiceVehicleId(7n, 8n)).toBe(7n);
  });

  test('an empty bill line vehicle keeps the current one', () => {
    expect(computeServiceVehicleId(null, 8n)).toBe(8n);
    expect(computeServiceVehicleId(null, null)).toBeNull();
  });
});

describe('checkServiceAmountInverse (_inverse_amount, :25-27)', () => {
  test('a linked service cannot change its amount', () => {
    expect(checkServiceAmountInverse([7n])).toBe(SERVICE_AMOUNT_LINKED_MESSAGE);
    expect(checkServiceAmountInverse([null, 7n])).toBe(SERVICE_AMOUNT_LINKED_MESSAGE);
  });

  test('unlinked services change freely', () => {
    expect(checkServiceAmountInverse([])).toBeNull();
    expect(checkServiceAmountInverse([null])).toBeNull();
  });
});

describe('computeServiceAmount (_compute_amount, :29-32)', () => {
  test('the amount is the linked line debit', () => {
    expect(computeServiceAmount(50)).toBe(50);
    expect(computeServiceAmount(0)).toBe(0);
  });

  test('without a link the amount is 0 (False read as float)', () => {
    // test_fleet_log_services_amount: the amount follows the debit, not the subtotal
    expect(computeServiceAmount(null)).toBe(0);
  });
});

describe('checkServiceUnlink (_unlink_if_no_linked_bill, :74-79)', () => {
  test('a bill-linked service cannot be deleted', () => {
    expect(checkServiceUnlink([7n], false)).toBe(SERVICE_DELETE_LINKED_MESSAGE);
  });

  test('the ignore context allows the deletion', () => {
    expect(checkServiceUnlink([7n], true)).toBeNull();
  });

  test('an unlinked service is deleted', () => {
    expect(checkServiceUnlink([], false)).toBeNull();
    expect(checkServiceUnlink([null], false)).toBeNull();
  });
});

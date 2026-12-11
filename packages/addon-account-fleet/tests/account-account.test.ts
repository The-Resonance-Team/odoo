import { describe, expect, test } from 'bun:test';

import { computeIsVehicleAccountOnTypeChange, VEHICLE_ACCOUNT_TYPES } from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/account_account.py
// (pinned 67611077d3ee), _onchange_account_type :12-17. No Odoo unit test
// covers the onchange; the expected values are transcribed from the source
// and from the view's invisible expression (views/account_account_views.xml).

describe('computeIsVehicleAccountOnTypeChange (_onchange_account_type, :12-17)', () => {
  test('the flag is kept on the five allowed account types', () => {
    for (const accountType of VEHICLE_ACCOUNT_TYPES) {
      expect(computeIsVehicleAccountOnTypeChange(true, accountType)).toBe(true);
    }
  });

  test('the flag is kept when the account does not require a vehicle', () => {
    expect(computeIsVehicleAccountOnTypeChange(false, 'asset_receivable')).toBe(false);
    expect(computeIsVehicleAccountOnTypeChange(false, 'expense')).toBe(false);
  });

  test('the flag is cleared on any other account type', () => {
    expect(computeIsVehicleAccountOnTypeChange(true, 'asset_receivable')).toBe(false);
    expect(computeIsVehicleAccountOnTypeChange(true, 'liability_payable')).toBe(false);
    expect(computeIsVehicleAccountOnTypeChange(true, 'income')).toBe(false);
  });

  test('an unset type clears the flag: False is not in the allowed list', () => {
    expect(computeIsVehicleAccountOnTypeChange(true, null)).toBe(false);
  });

  test('an unset flag stays unset', () => {
    expect(computeIsVehicleAccountOnTypeChange(null, 'expense')).toBe(false);
    expect(computeIsVehicleAccountOnTypeChange(null, 'income')).toBe(false);
  });
});

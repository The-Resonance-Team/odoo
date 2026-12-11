import { describe, expect, test } from 'bun:test';

import {
  computeBaseLineFieldVehicleId,
  prepareBaseLineGroupingKeyVehicle,
  prepareBaseLineVehicleId,
  prepareTaxLineRepartitionGroupingKeyVehicle,
  prepareTaxLineVehicleId,
  prepareTaxRepartitionGroupingKeyVehicle,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/account_tax.py
// (pinned 67611077d3ee). Odoo cases: addons/account_fleet/tests/
// test_account_fleet_tax_report.py: test_tax_report_with_vehicle_split_repartition
// (a tax line per vehicle when both base lines carry one) and
// test_tax_report_with_mixed_vehicle_lines (a closing repartition line drops
// the vehicle so one tax line is shared).

describe('computeBaseLineFieldVehicleId (_get_base_line_field_value_from_record, account_tax.py:1563-1585)', () => {
  test('an extra value wins', () => {
    expect(computeBaseLineFieldVehicleId({ vehicleId: 7n }, { vehicleId: 8n })).toBe(8n);
  });

  test('an explicit empty extra value falls back to the fallback, not the record', () => {
    // extra_values[field] or fallback: an empty recordset is False
    expect(computeBaseLineFieldVehicleId({ vehicleId: 7n }, { vehicleId: null })).toBeNull();
  });

  test('without an extra value the record field is read', () => {
    expect(computeBaseLineFieldVehicleId({ vehicleId: 7n }, {})).toBe(7n);
  });

  test('a dict record without the field falls back', () => {
    expect(computeBaseLineFieldVehicleId({}, {})).toBeNull();
    expect(computeBaseLineFieldVehicleId(null, {})).toBeNull();
  });
});

describe('prepareBaseLineVehicleId (_prepare_base_line_for_taxes_computation, :7-11)', () => {
  test('the vehicle is added to the super values', () => {
    expect(prepareBaseLineVehicleId({ priceUnit: 10 }, { vehicleId: 7n })).toEqual({
      priceUnit: 10,
      vehicleId: 7n,
    });
  });

  test('an unset vehicle is null', () => {
    expect(prepareBaseLineVehicleId({}, null)).toEqual({ vehicleId: null });
  });
});

describe('prepareTaxLineVehicleId (_prepare_tax_line_for_taxes_computation, :13-17)', () => {
  test('the same vehicle read applies to tax lines', () => {
    expect(prepareTaxLineVehicleId({ balance: 1 }, { vehicleId: 7n }, {})).toEqual({
      balance: 1,
      vehicleId: 7n,
    });
    expect(prepareTaxLineVehicleId({ balance: 1 }, null, { vehicleId: 9n })).toEqual({
      balance: 1,
      vehicleId: 9n,
    });
  });
});

describe('prepareBaseLineGroupingKeyVehicle (_prepare_base_line_grouping_key, :19-23)', () => {
  test('the vehicle id joins the key', () => {
    expect(prepareBaseLineGroupingKeyVehicle({ accountId: 1n }, 7n)).toEqual({
      accountId: 1n,
      vehicleId: 7n,
    });
  });

  test('an unset vehicle is False (null)', () => {
    expect(prepareBaseLineGroupingKeyVehicle({}, null)).toEqual({ vehicleId: null });
  });
});

describe('prepareTaxRepartitionGroupingKeyVehicle (_prepare_base_line_tax_repartition_grouping_key, :25-29)', () => {
  test('a normal repartition line keeps the base line vehicle', () => {
    expect(prepareTaxRepartitionGroupingKeyVehicle({}, 7n, false)).toEqual({ vehicleId: 7n });
  });

  test('a line used in tax closing drops the vehicle', () => {
    // test_tax_report_with_mixed_vehicle_lines: the merged tax line has vehicle NULL
    expect(prepareTaxRepartitionGroupingKeyVehicle({}, 7n, true)).toEqual({ vehicleId: null });
  });

  test('an unset base vehicle stays null', () => {
    expect(prepareTaxRepartitionGroupingKeyVehicle({}, null, false)).toEqual({ vehicleId: null });
  });
});

describe('prepareTaxLineRepartitionGroupingKeyVehicle (_prepare_tax_line_repartition_grouping_key, :31-35)', () => {
  test('the tax line vehicle joins the key', () => {
    expect(prepareTaxLineRepartitionGroupingKeyVehicle({}, 7n)).toEqual({ vehicleId: 7n });
    expect(prepareTaxLineRepartitionGroupingKeyVehicle({}, null)).toEqual({ vehicleId: null });
  });
});

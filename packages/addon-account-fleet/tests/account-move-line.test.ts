import { describe, expect, test } from 'bun:test';

import {
  computeNeedVehicle,
  getQueryTaxDetailsAmlFields,
  matchesBaseTaxLineVehicle,
  selectServicesToUnlinkOnUnlink,
  selectServicesToUnlinkOnWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/account_move.py
// (pinned 67611077d3ee), AccountMoveLine. Odoo cases: addons/account_fleet/
// tests/test_account_fleet_tax_report.py (mixed vehicle lines share one
// tax line with vehicle_id NULL) and test_fleet_vehicle_log_services.py
// (test_service_bill_change_vehicle clears the vehicle and deletes the service).

describe('computeNeedVehicle (_compute_need_vehicle, :91-94)', () => {
  test('a vehicle-requiring account needs a vehicle', () => {
    expect(computeNeedVehicle(true)).toBe(true);
  });

  test('any other account, or none, does not', () => {
    expect(computeNeedVehicle(false)).toBe(false);
    expect(computeNeedVehicle(null)).toBe(false);
  });
});

describe('matchesBaseTaxLineVehicle (_get_extra_query_base_tax_line_mapping, :96-105)', () => {
  test('a tax line without a vehicle matches every base line', () => {
    expect(matchesBaseTaxLineVehicle(7n, null)).toBe(true);
    expect(matchesBaseTaxLineVehicle(null, null)).toBe(true);
  });

  test('both sides set must have the same vehicle', () => {
    expect(matchesBaseTaxLineVehicle(7n, 7n)).toBe(true);
    expect(matchesBaseTaxLineVehicle(7n, 8n)).toBe(false);
  });

  test('a NULL base vehicle never equals a set tax vehicle (SQL semantics)', () => {
    expect(matchesBaseTaxLineVehicle(null, 7n)).toBe(false);
  });
});

describe('getQueryTaxDetailsAmlFields (_get_query_tax_details_aml_fields, :107-109)', () => {
  test('vehicle_id is appended to the super fields', () => {
    expect(getQueryTaxDetailsAmlFields(['id', 'move_id'])).toEqual(['id', 'move_id', 'vehicle_id']);
  });

  test('the input is not mutated', () => {
    const fields = ['id'];
    getQueryTaxDetailsAmlFields(fields);
    expect(fields).toEqual(['id']);
  });
});

describe('selectServicesToUnlinkOnWrite (write, :121-124)', () => {
  test('clearing the vehicle selects the linked services', () => {
    expect(selectServicesToUnlinkOnWrite({ vehicle_id: null }, [1n, 2n])).toEqual([1n, 2n]);
  });

  test('a falsy vehicle value (0) is clearing too', () => {
    expect(selectServicesToUnlinkOnWrite({ vehicle_id: 0n }, [1n])).toEqual([1n]);
  });

  test('another value, or another key, unlinks nothing', () => {
    expect(selectServicesToUnlinkOnWrite({ vehicle_id: 7n }, [1n])).toEqual([]);
    expect(selectServicesToUnlinkOnWrite({ name: 'x' }, [1n])).toEqual([]);
  });
});

describe('selectServicesToUnlinkOnUnlink (unlink, :126-128)', () => {
  test('every linked service is unlinked with the line', () => {
    expect(selectServicesToUnlinkOnUnlink([1n, 2n])).toEqual([1n, 2n]);
    expect(selectServicesToUnlinkOnUnlink([])).toEqual([]);
  });
});

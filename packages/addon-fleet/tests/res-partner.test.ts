import { describe, expect, test } from 'bun:test';
import { computePartnerCarsCount, PARTNER_CARS_COUNT_FIELD } from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/res_partner.py:14-20
// (_compute_partner_cars_count, pinned 67611077d3ee). The _read_group stays
// in the caller; Odoo has no unit test for the compute.

describe('computePartnerCarsCount', () => {
  test('the read-group count of the driver is used', () => {
    const counts = new Map<bigint, number>([
      [1n, 3],
      [2n, 1],
    ]);
    expect(computePartnerCarsCount(1n, counts)).toBe(3);
    expect(computePartnerCarsCount(2n, counts)).toBe(1);
  });

  test('a partner without a row counts 0', () => {
    expect(computePartnerCarsCount(9n, new Map())).toBe(0);
  });

  test('the field name is the one the partner view reads', () => {
    expect(PARTNER_CARS_COUNT_FIELD).toBe('partner_cars_count');
  });
});

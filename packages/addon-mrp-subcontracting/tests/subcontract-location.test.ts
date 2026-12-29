import { describe, expect, test } from 'bun:test';

import {
  checkSubcontractingLocation,
  isSubcontractLocation,
  shouldCheckPutawayWithSudo,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_location.py.

describe('subcontracting location', () => {
  // _check_subcontracting_location, stock_location.py:17-22.
  test("the company's subcontracting location cannot be altered", () => {
    expect(
      checkSubcontractingLocation({
        isCompanySubcontractingLocation: true,
        isSubcontract: true,
        usage: 'internal',
      }),
    ).toBe('company-location');
    expect(
      checkSubcontractingLocation({
        isCompanySubcontractingLocation: false,
        isSubcontract: true,
        usage: 'supplier',
      }),
    ).toBe('not-internal');
    expect(
      checkSubcontractingLocation({
        isCompanySubcontractingLocation: false,
        isSubcontract: true,
        usage: 'internal',
      }),
    ).toBeNull();
    expect(
      checkSubcontractingLocation({
        isCompanySubcontractingLocation: false,
        isSubcontract: false,
        usage: 'supplier',
      }),
    ).toBeNull();
  });

  // is_subcontract, stock_location.py:31-33.
  test('a location is subcontract when it is below the subcontracting location', () => {
    const parents = new Map<bigint, bigint | null>([
      [1n, null],
      [2n, 1n],
      [3n, 2n],
      [4n, null],
    ]);
    expect(isSubcontractLocation(1n, 3n, parents)).toBe(true);
    expect(isSubcontractLocation(1n, 1n, parents)).toBe(true);
    expect(isSubcontractLocation(1n, 4n, parents)).toBe(false);
    expect(isSubcontractLocation(null, 3n, parents)).toBe(false);
  });

  // _check_access_putaway, stock_location.py:24-29.
  test('a subcontractor runs the putaway check in sudo mode', () => {
    expect(shouldCheckPutawayWithSudo(true)).toBe(true);
    expect(shouldCheckPutawayWithSudo(false)).toBe(false);
  });
});

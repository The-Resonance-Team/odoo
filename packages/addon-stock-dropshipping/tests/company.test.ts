import { describe, expect, test } from 'bun:test';

import {
  dropshipPickingTypeValues,
  dropshipRuleValues,
  dropshipSequenceValues,
  missingCompanyIds,
  selectDropshipPickingType,
} from '../index';
import type { PickingTypeCandidate } from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/res_company.py.

describe('dropshipSequenceValues (_create_dropship_sequence, :13-25)', () => {
  test('a company sequence is named after the company', () => {
    expect(dropshipSequenceValues({ id: 3n, name: 'My Co' })).toEqual({
      name: 'Dropship (My Co)',
      code: 'stock.dropshipping',
      companyId: 3n,
      prefix: 'DS/',
      padding: 5,
    });
  });
});

describe('missingCompanyIds (create_missing_*, :27-31, :61-65, :104-110)', () => {
  test('companies without the record are the set difference', () => {
    // company_ids - company_has_record.
    expect(missingCompanyIds([1n, 2n, 3n], [2n])).toEqual([1n, 3n]);
  });

  test('the left order is kept', () => {
    expect(missingCompanyIds([3n, 1n, 2n], [])).toEqual([3n, 1n, 2n]);
  });

  test('every company with the record leaves none', () => {
    expect(missingCompanyIds([1n, 2n], [2n, 1n])).toEqual([]);
  });
});

describe('dropshipPickingTypeValues (_create_dropship_picking_type, :40-59)', () => {
  test('the type is warehouse-less and supplier to customer', () => {
    expect(dropshipPickingTypeValues(3n, 9n, 11n, 12n)).toEqual({
      name: 'Dropship',
      companyId: 3n,
      warehouseId: null,
      sequenceId: 9n,
      code: 'dropship',
      defaultLocationSrcId: 11n,
      defaultLocationDestId: 12n,
      useExistingLots: false,
    });
  });
});

describe('selectDropshipPickingType (:81-88, sale.py:65-70)', () => {
  const candidate = (overrides: Partial<PickingTypeCandidate> = {}): PickingTypeCandidate => ({
    id: 1n,
    companyId: 1n,
    sourceUsage: 'supplier',
    destinationUsage: 'customer',
    sequence: 10,
    ...overrides,
  });

  test('the supplier to customer type of the company is chosen', () => {
    expect(selectDropshipPickingType(1n, [candidate()])).toBe(1n);
  });

  test('the lowest sequence wins', () => {
    // limit=1, order='sequence'.
    expect(
      selectDropshipPickingType(1n, [
        candidate({ id: 1n, sequence: 10 }),
        candidate({ id: 2n, sequence: 5 }),
      ]),
    ).toBe(2n);
  });

  test('a tie keeps the input order', () => {
    expect(
      selectDropshipPickingType(1n, [
        candidate({ id: 5n, sequence: 5 }),
        candidate({ id: 6n, sequence: 5 }),
      ]),
    ).toBe(5n);
  });

  test('other companies are ignored', () => {
    expect(selectDropshipPickingType(1n, [candidate({ id: 1n, companyId: 2n })])).toBeNull();
  });

  test('other location usages are ignored', () => {
    expect(
      selectDropshipPickingType(1n, [
        candidate({ id: 1n, sourceUsage: 'internal' }),
        candidate({ id: 2n, destinationUsage: 'internal' }),
        candidate({ id: 3n, sourceUsage: null }),
      ]),
    ).toBeNull();
  });
});

describe('dropshipRuleValues (_create_dropship_rule, :90-102)', () => {
  test('the buy rule goes from supplier to customer', () => {
    expect(
      dropshipRuleValues({
        companyId: 3n,
        pickingTypeId: 9n,
        routeId: 7n,
        supplierLocation: { id: 11n, name: 'Vendors' },
        customerLocation: { id: 12n, name: 'Customers' },
      }),
    ).toEqual({
      name: 'Vendors → Customers',
      action: 'buy',
      locationDestId: 12n,
      locationSrcId: 11n,
      procureMethod: 'make_to_stock',
      routeId: 7n,
      pickingTypeId: 9n,
      companyId: 3n,
    });
  });
});

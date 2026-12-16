// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order.py
// (:355-415). The cases are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  computeMoveSequences,
  getDestinationLocation,
  selectFinalLocation,
  selectPickingType,
} from '../index';

const date = (iso: string): Date => new Date(iso);

describe('getDestinationLocation (_get_destination_location, purchase_order.py:355-359)', () => {
  test('a dropship order with an address delivers to the customer location', () => {
    expect(
      getDestinationLocation({
        destAddressId: 3n,
        pickingTypeCode: 'dropship',
        customerLocationId: 9n,
        defaultDestLocationId: 4n,
      }),
    ).toBe(9n);
  });

  test('without address or dropship the operation type destination is used', () => {
    expect(
      getDestinationLocation({
        destAddressId: null,
        pickingTypeCode: 'dropship',
        customerLocationId: 9n,
        defaultDestLocationId: 4n,
      }),
    ).toBe(4n);
    expect(
      getDestinationLocation({
        destAddressId: 3n,
        pickingTypeCode: 'incoming',
        customerLocationId: 9n,
        defaultDestLocationId: 4n,
      }),
    ).toBe(4n);
  });
});

describe('selectFinalLocation (_get_final_location_record, purchase_order.py:361-372)', () => {
  const parents = new Map<bigint, bigint | null>([
    [11n, 10n],
    [10n, 1n],
    [20n, 2n],
  ]);

  test('a dropship order uses the address customer location or the type destination', () => {
    expect(
      selectFinalLocation({
        pickingTypeCode: 'dropship',
        destAddressId: 3n,
        customerLocationId: 9n,
        defaultDestLocationId: 4n,
        warehouseStockLocationId: 10n,
        locationParentById: parents,
      }),
    ).toBe(9n);
    expect(
      selectFinalLocation({
        pickingTypeCode: 'dropship',
        destAddressId: null,
        customerLocationId: 9n,
        defaultDestLocationId: 4n,
        warehouseStockLocationId: 10n,
        locationParentById: parents,
      }),
    ).toBe(4n);
  });

  test('a destination inside the warehouse stock location is kept', () => {
    expect(
      selectFinalLocation({
        pickingTypeCode: 'incoming',
        destAddressId: null,
        customerLocationId: null,
        defaultDestLocationId: 11n,
        warehouseStockLocationId: 10n,
        locationParentById: parents,
      }),
    ).toBe(11n);
  });

  test('a destination outside the warehouse falls back to the stock location', () => {
    expect(
      selectFinalLocation({
        pickingTypeCode: 'incoming',
        destAddressId: null,
        customerLocationId: null,
        defaultDestLocationId: 20n,
        warehouseStockLocationId: 10n,
        locationParentById: parents,
      }),
    ).toBe(10n);
  });

  test('without warehouse stock location the destination is kept', () => {
    expect(
      selectFinalLocation({
        pickingTypeCode: 'incoming',
        destAddressId: null,
        customerLocationId: null,
        defaultDestLocationId: 20n,
        warehouseStockLocationId: null,
        locationParentById: parents,
      }),
    ).toBe(20n);
  });
});

describe('selectPickingType (_get_picking_type, purchase_order.py:378-384)', () => {
  const candidate = (
    id: bigint,
    overrides: Partial<{
      code: string;
      warehouseId: bigint | null;
      warehouseCompanyId: bigint | null;
      active: boolean;
    }> = {},
  ) => ({
    id,
    code: 'incoming',
    warehouseId: 1n,
    warehouseCompanyId: 1n,
    active: true,
    ...overrides,
  });

  test('the company operation type comes first', () => {
    expect(selectPickingType([candidate(2n, { warehouseCompanyId: 2n }), candidate(1n)], 1n)).toBe(
      1n,
    );
  });

  test('else the shared operation type, even when archived', () => {
    expect(
      selectPickingType(
        [
          candidate(2n, { warehouseCompanyId: 2n }),
          candidate(3n, { warehouseId: null, warehouseCompanyId: null }),
        ],
        1n,
      ),
    ).toBe(3n);
    expect(
      selectPickingType(
        [candidate(3n, { warehouseId: null, warehouseCompanyId: null, active: false })],
        1n,
      ),
    ).toBe(3n);
  });

  test('no incoming type is null', () => {
    expect(selectPickingType([candidate(1n, { code: 'outgoing' })], 1n)).toBeNull();
  });
});

describe('computeMoveSequences (_create_picking, purchase_order.py:392-415)', () => {
  test('moves are sequenced by date from 5 by steps of 5', () => {
    expect(
      computeMoveSequences([
        date('2026-01-03T00:00:00Z'),
        date('2026-01-01T00:00:00Z'),
        date('2026-01-02T00:00:00Z'),
      ]),
    ).toEqual([15, 5, 10]);
  });

  test('equal dates keep their original order', () => {
    const same = date('2026-01-01T00:00:00Z');
    expect(computeMoveSequences([same, same])).toEqual([5, 10]);
  });
});

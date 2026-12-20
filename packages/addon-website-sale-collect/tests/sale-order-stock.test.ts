import { describe, expect, test } from 'bun:test';

import {
  canBeDeliveredWith,
  filterFulfillableDeliveryMethods,
  formatGeneral,
  getInsufficientStockData,
  getShopWarningStock,
  isInStock,
  type InsufficientStockInput,
  type InsufficientStockLine,
  type InsufficientStockProduct,
} from '@odoo/addon-website-sale-collect';

import { PACK_OF_6, UNIT } from './uom-fixture';

describe('formatGeneral: Python %g', () => {
  test('transcribed values', () => {
    expect(formatGeneral(0)).toBe('0');
    expect(formatGeneral(4)).toBe('4');
    expect(formatGeneral(10)).toBe('10');
    expect(formatGeneral(12)).toBe('12');
    expect(formatGeneral(1.5)).toBe('1.5');
    expect(formatGeneral(0.0001)).toBe('0.0001');
    expect(formatGeneral(0.00001)).toBe('1e-05');
    expect(formatGeneral(100000)).toBe('100000');
    expect(formatGeneral(1000000)).toBe('1e+06');
    expect(formatGeneral(1234567)).toBe('1.23457e+06');
    expect(formatGeneral(0.0000999999)).toBe('9.99999e-05');
    expect(formatGeneral(999999.5)).toBe('1e+06');
    expect(formatGeneral(-2.25)).toBe('-2.25');
    expect(formatGeneral(-0.00001)).toBe('-1e-05');
  });
});

describe('_get_shop_warning_stock (sale_order_line.py:9-17)', () => {
  test('an in-store method names the available and desired quantities', () => {
    expect(getShopWarningStock('in_store', 5, 4, () => 'super')).toBe(
      '4/5 available at this location.',
    );
  });

  test('another delivery type keeps the super warning', () => {
    expect(getShopWarningStock('fixed', 5, 4, () => 'super warning')).toBe('super warning');
  });
});

const digits = 2;
const product = (overrides: Partial<InsufficientStockProduct> = {}): InsufficientStockProduct => ({
  id: 1,
  isStorable: true,
  allowOutOfStockOrder: false,
  uom: UNIT,
  freeQty: () => 10,
  ...overrides,
});

const line = (id: number, qty: number, uom = UNIT, productId = 1): InsufficientStockLine => ({
  id,
  productId,
  productUom: uom,
  productUomQty: qty,
});

const input = (
  orderLines: readonly InsufficientStockLine[],
  overrides: Partial<InsufficientStockInput> = {},
): InsufficientStockInput => ({
  orderLines,
  products: new Map([[1, product()]]),
  warehouseId: 5,
  digits,
  ...overrides,
});

describe('_get_insufficient_stock_data (sale_order.py:136-167)', () => {
  test('the Odoo test: a product with enough stock is available', () => {
    expect(getInsufficientStockData(input([line(1, 5)])).size).toBe(0);
  });

  test('the Odoo test: an insufficient line maps to the available quantity', () => {
    expect(getInsufficientStockData(input([line(1, 15)]))).toEqual(new Map([[1, 10]]));
  });

  test('the Odoo test: out-of-stock products are reported', () => {
    const result = getInsufficientStockData(
      input([line(1, 5)], { products: new Map([[1, product({ freeQty: () => 0 })]]) }),
    );
    expect(result.has(1)).toBe(true);
    expect(result.get(1)).toBe(0);
  });

  test('the Odoo test: continue selling skips the check', () => {
    const result = getInsufficientStockData(
      input([line(1, 5)], {
        products: new Map([[1, product({ allowOutOfStockOrder: true, freeQty: () => 0 })]]),
      }),
    );
    expect(result.size).toBe(0);
  });

  test('a non-storable product is skipped', () => {
    const result = getInsufficientStockData(
      input([line(1, 5)], {
        products: new Map([[1, product({ isStorable: false, freeQty: () => 0 })]]),
      }),
    );
    expect(result.size).toBe(0);
  });

  test('the Odoo test: mixed UoMs, 1 pack of 6 + 5 units for 10 units', () => {
    const result = getInsufficientStockData(input([line(11, 1, PACK_OF_6), line(12, 5, UNIT)]));
    expect(result).toEqual(new Map([[12, 4]]));
  });

  test('the Odoo test: mixed UoMs with enough stock are available', () => {
    expect(getInsufficientStockData(input([line(21, 4, UNIT), line(22, 1, PACK_OF_6)]))).toEqual(
      new Map(),
    );
  });

  test('several lines of one product consume the stock in order', () => {
    expect(getInsufficientStockData(input([line(31, 6), line(32, 6)]))).toEqual(new Map([[32, 4]]));
  });

  test('the free quantity is read once per product group', () => {
    let calls = 0;
    getInsufficientStockData(
      input([line(41, 1), line(42, 1)], {
        products: new Map([
          [
            1,
            product({
              freeQty: () => {
                calls += 1;
                return 10;
              },
            }),
          ],
        ]),
      }),
    );
    expect(calls).toBe(1);
  });

  test('alerts carry the warning of each short line', () => {
    const warnings: [number, string][] = [];
    getInsufficientStockData(
      input([line(51, 15)], {
        addAlerts: true,
        warningFor: (desired, available) => `${available}/${desired}`,
        addWarning: (id, message) => warnings.push([id, message]),
      }),
    );
    expect(warnings).toEqual([[51, '10/15']]);
  });

  test('alerts need a warning and a sink', () => {
    expect(() => getInsufficientStockData(input([line(52, 15)], { addAlerts: true }))).toThrow(
      'addAlerts requires warningFor and addWarning',
    );
  });

  test('_is_in_stock is the empty check', () => {
    expect(isInStock(input([line(1, 5)]))).toBe(true);
    expect(isInStock(input([line(1, 15)]))).toBe(false);
  });
});

describe('_can_be_delivered_with (sale_order.py:185-197)', () => {
  test('an in-store method checks each of its warehouses', () => {
    const method = { deliveryType: 'in_store', warehouseIds: [1, 2] };
    expect(canBeDeliveredWith(method, 3, (id) => id === 2)).toBe(true);
    expect(canBeDeliveredWith(method, 3, (id) => id === 3)).toBe(false);
  });

  test('another method checks the shop warehouse', () => {
    const method = { deliveryType: 'fixed', warehouseIds: [1, 2] };
    expect(canBeDeliveredWith(method, 3, (id) => id === 3)).toBe(true);
    expect(canBeDeliveredWith(method, null, () => true)).toBe(false);
  });
});

describe('_get_preferred_delivery_method (sale_order.py:56-60)', () => {
  test('only fulfillable methods are kept', () => {
    expect(filterFulfillableDeliveryMethods([1, 2, 3], (id) => id !== 2)).toEqual([1, 3]);
  });
});

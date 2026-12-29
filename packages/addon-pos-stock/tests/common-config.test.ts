import { describe, expect, test } from 'bun:test';

import {
  appendFields,
  applyUtcOffset,
  compareProductTemplateLoadPriority,
  computeUpdateStockAtClosing,
  computeWarehouseId,
  dateToUtcMs,
  DEFAULT_PICKING_POLICY,
  DEFAULT_UPDATE_STOCK_QUANTITIES,
  floatCompare,
  formatUtcDateTime,
  isZero,
  PICKING_POLICY_SELECTION,
  pickingTypeDomain,
  POS_PACK_OPERATION_LOT_DEPENDENCIES,
  POS_PACK_OPERATION_LOT_FIELDS,
  POS_PACK_OPERATION_LOT_MODEL,
  posPackOperationLotDomain,
  POS_ORDER_LINE_EXTRA_FIELDS,
  POS_PICKING_TYPE_FIELDS,
  POS_SESSION_EXTRA_FIELDS,
  PRODUCT_CATEGORY_EXTRA_FIELDS,
  PRODUCT_REMOVAL_FIELDS,
  PRODUCT_TEMPLATE_EXTRA_FIELDS,
  posPickingTypeLoadDomain,
  POS_SESSION_EXTRA_MODELS,
  roundTo,
  sortWarehousesForConfig,
  UPDATE_STOCK_QUANTITIES_SELECTION,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/{pos_config,res_company,
// product_template,pos_session,pos_pack_operation_lot}.py and
// odoo-old/odoo/tools/float_utils.py.

describe('float helpers (odoo/tools/float_utils.py)', () => {
  test('roundTo rounds half away from zero', () => {
    expect(roundTo(2.5, 1)).toBe(3);
    expect(roundTo(-2.5, 1)).toBe(-3);
    expect(roundTo(1.234, 0.01)).toBe(1.23);
    expect(roundTo(7, 0)).toBe(7);
  });

  test('isZero ignores values below the rounding', () => {
    expect(isZero(0.004, 0.01)).toBe(true);
    expect(isZero(-0.004, 0.01)).toBe(true);
    expect(isZero(0.01, 0.01)).toBe(false);
  });

  test('floatCompare orders after rounding', () => {
    expect(floatCompare(0, -5, 0.01)).toBe(1);
    expect(floatCompare(0, 5, 0.01)).toBe(-1);
    expect(floatCompare(0, 0.004, 0.01)).toBe(0);
  });
});

describe('plain date arithmetic', () => {
  test('a date is midnight UTC', () => {
    expect(dateToUtcMs('2026-12-17')).toBe(Date.UTC(2026, 11, 17));
    expect(formatUtcDateTime(dateToUtcMs('2026-12-17'))).toBe('2026-12-17 00:00:00');
  });

  test('a timezone offset is removed to reach UTC', () => {
    // UTC+2 local midnight is 22:00 the day before in UTC.
    expect(formatUtcDateTime(applyUtcOffset(dateToUtcMs('2026-12-17'), 120))).toBe(
      '2026-12-16 22:00:00',
    );
    expect(formatUtcDateTime(applyUtcOffset(dateToUtcMs('2026-12-17'), -300))).toBe(
      '2026-12-17 05:00:00',
    );
  });
});

describe('POS data lists (pos_stock/models)', () => {
  test('the pack lot model and its fields', () => {
    expect(POS_PACK_OPERATION_LOT_MODEL).toBe('pos.pack.operation.lot');
    expect([...POS_PACK_OPERATION_LOT_FIELDS]).toEqual([
      'lot_name',
      'pos_order_line_id',
      'write_date',
    ]);
    expect([...POS_PACK_OPERATION_LOT_DEPENDENCIES]).toEqual(['pos.order.line']);
  });

  test('the session loads three extra models', () => {
    expect([...POS_SESSION_EXTRA_MODELS]).toEqual([
      'stock.picking.type',
      'pos.pack.operation.lot',
      'product.removal',
    ]);
  });

  test('every extended field list is the Odoo one', () => {
    expect([...POS_ORDER_LINE_EXTRA_FIELDS]).toEqual(['pack_lot_ids']);
    expect([...POS_SESSION_EXTRA_FIELDS]).toEqual(['update_stock_at_closing']);
    expect([...POS_PICKING_TYPE_FIELDS]).toEqual([
      'id',
      'use_create_lots',
      'use_existing_lots',
      'has_stock_reports_to_print',
    ]);
    expect([...PRODUCT_REMOVAL_FIELDS]).toEqual(['method']);
    expect([...PRODUCT_CATEGORY_EXTRA_FIELDS]).toEqual(['removal_strategy_id']);
    expect([...PRODUCT_TEMPLATE_EXTRA_FIELDS]).toEqual(['tracking']);
  });

  test('_load_pos_data_fields extensions append to the base list', () => {
    expect(appendFields(['id'], ['pack_lot_ids'])).toEqual(['id', 'pack_lot_ids']);
    expect(appendFields([], ['tracking'])).toEqual(['tracking']);
  });

  test('domains select the loaded lines and the config operation type', () => {
    expect(posPackOperationLotDomain([1, 2])).toEqual([['pos_order_line_id', 'in', [1, 2]]]);
    expect(posPickingTypeLoadDomain(9)).toEqual([['id', '=', 9]]);
  });
});

describe('pos.config (pos_config.py:16-47)', () => {
  test('the operation type warehouse wins over the default one', () => {
    expect(computeWarehouseId({ pickingTypeWarehouseId: 2, defaultWarehouseId: 1 })).toBe(2);
    expect(computeWarehouseId({ pickingTypeWarehouseId: null, defaultWarehouseId: 1 })).toBe(1);
    expect(
      computeWarehouseId({ pickingTypeWarehouseId: null, defaultWarehouseId: null }),
    ).toBeNull();
  });

  test('the picking type domain is outgoing types of the company', () => {
    expect(pickingTypeDomain(3)).toEqual([
      ['code', '=', 'outgoing'],
      ['warehouse_id.company_id', '=', 3],
    ]);
  });

  test('the picking policy selection and default', () => {
    expect(PICKING_POLICY_SELECTION.map((entry) => entry.value)).toEqual(['direct', 'one']);
    expect(DEFAULT_PICKING_POLICY).toBe('direct');
  });
});

describe('res.company (res_company.py:7-14)', () => {
  test('the update-quantities selection and its real-time default', () => {
    expect(UPDATE_STOCK_QUANTITIES_SELECTION.map((entry) => entry.value)).toEqual([
      'closing',
      'real',
    ]);
    expect(DEFAULT_UPDATE_STOCK_QUANTITIES).toBe('real');
  });

  test('a closing setting updates stock at closing', () => {
    expect(computeUpdateStockAtClosing('closing')).toBe(true);
    expect(computeUpdateStockAtClosing('real')).toBe(false);
  });
});

describe('product.template (product_template.py:14-40)', () => {
  test('the config warehouse is sorted first and the rest keeps its order', () => {
    const warehouses = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(sortWarehousesForConfig(warehouses, 2).map((w) => w.id)).toEqual([2, 1, 3]);
    expect(sortWarehousesForConfig(warehouses, null).map((w) => w.id)).toEqual([1, 2, 3]);
  });

  test('the limited-product loading priority matches the SQL ORDER BY', () => {
    // Transcribed from test_pos_stock_basic_config.test_limited_products_loading_priority:
    // favorite, then service type, then latest stock move, then write date.
    const candidate = (
      isFavorite: boolean,
      type: string,
      lastStockMoveDate: string | null,
      writeDate: string,
    ) => ({ isFavorite, type, lastStockMoveDate, writeDate });
    const products = [
      candidate(true, 'service', null, '2026-01-01 00:00:00'), // product1
      candidate(true, 'consu', '2026-01-03 00:00:00', '2026-01-01 00:01:00'), // product0
      candidate(true, 'consu', null, '2026-01-01 00:02:00'), // product2
      candidate(true, 'consu', null, '2026-01-01 00:03:00'), // product4
      candidate(false, 'service', '2026-01-03 00:00:00', '2026-01-01 00:04:00'), // product3
    ];
    const sorted = [...products].sort(compareProductTemplateLoadPriority);
    expect(sorted.map((product) => products.indexOf(product))).toEqual([0, 1, 3, 2, 4]);
  });

  test('a null stock move date sorts last and a null write date first (DESC defaults)', () => {
    const withMove = {
      isFavorite: true,
      type: 'consu',
      lastStockMoveDate: '2026-01-01 00:00:00',
      writeDate: '2026-01-01 00:00:00',
    };
    const withoutMove = {
      isFavorite: true,
      type: 'consu',
      lastStockMoveDate: null,
      writeDate: '2026-06-01 00:00:00',
    };
    const withoutWrite = {
      isFavorite: true,
      type: 'consu',
      lastStockMoveDate: null,
      writeDate: null,
    };
    const sorted = [withMove, withoutWrite, withoutMove].sort(compareProductTemplateLoadPriority);
    expect(sorted).toEqual([withMove, withoutWrite, withoutMove]);
  });
});

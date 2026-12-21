// Odoo 20 source: odoo-old/addons/pos_sale/models/sale_order.py:15-140,
// pos_session.py:12-17, product_template.py:7-11, res_partner.py:7-10 and
// static/src/app/models/data_service_options.js.
import { describe, expect, test } from 'bun:test';

import {
  SALE_ORDER_LINE_POS_LOAD_FIELDS,
  SALE_ORDER_POS_LOAD_FIELDS,
  assembleSaleOrderPosLoadData,
  keepPosSaleOrder,
  keepPosSaleOrderLine,
  partnerPosLoadFields,
  posLineRecordIds,
  posSessionLoadModels,
  productTemplatePosLoadFields,
  saleOrderLinePosLoadDependencies,
  saleOrderLinePosLoadDomain,
  saleOrderLinePosLoadFields,
  saleOrderPosLoadDomain,
  saleOrderPosLoadFields,
} from '../index';

describe('sale.order load hooks (sale_order.py:15-22)', () => {
  test('only draft POS order lines keep the sale order loadable', () => {
    expect(saleOrderPosLoadDomain()).toEqual([['pos_order_line_ids.order_id.state', '=', 'draft']]);
  });

  test('the exposed fields are Odoo list', () => {
    expect(saleOrderPosLoadFields()).toEqual([...SALE_ORDER_POS_LOAD_FIELDS]);
    expect(SALE_ORDER_POS_LOAD_FIELDS[0]).toBe('name');
    expect(SALE_ORDER_POS_LOAD_FIELDS.at(-1)).toBe('amount_paid');
    expect(SALE_ORDER_POS_LOAD_FIELDS).toHaveLength(15);
  });
});

describe('sale.order.line load hooks (sale_order.py:127-140)', () => {
  test('the domain restricts to the loaded sale orders', () => {
    expect(saleOrderLinePosLoadDomain([1, 2])).toEqual([['order_id', 'in', [1, 2]]]);
  });

  test('the dependency is the sale order', () => {
    expect(saleOrderLinePosLoadDependencies()).toEqual(['sale.order']);
  });

  test('the exposed fields are Odoo list', () => {
    expect(saleOrderLinePosLoadFields()).toEqual([...SALE_ORDER_LINE_POS_LOAD_FIELDS]);
    expect(SALE_ORDER_LINE_POS_LOAD_FIELDS).toContain('is_downpayment');
    expect(SALE_ORDER_LINE_POS_LOAD_FIELDS).toHaveLength(18);
  });
});

describe('other load hooks', () => {
  test('product.template appends three fields (product_template.py:7-11)', () => {
    expect(productTemplatePosLoadFields(['name'])).toEqual([
      'name',
      'invoice_policy',
      'type',
      'sale_line_warn_msg',
    ]);
  });

  test('res.partner appends the sale warning (res_partner.py:7-10)', () => {
    expect(partnerPosLoadFields(['name'])).toEqual(['name', 'sale_warn_msg']);
  });

  test('pos.session loads sale orders and their lines (pos_session.py:12-17)', () => {
    expect(posSessionLoadModels(['pos.order'])).toEqual([
      'pos.order',
      'sale.order',
      'sale.order.line',
    ]);
  });
});

describe('assembleSaleOrderPosLoadData (load_sale_order_from_pos, sale_order.py:24-44)', () => {
  test('the read dictionaries are keyed by model name', () => {
    expect(
      assembleSaleOrderPosLoadData({
        saleOrders: [{ id: 1 }],
        saleOrderLines: [{ id: 2 }],
        fiscalPositions: [],
        partners: [{ id: 3 }],
        productData: { 'product.template': [{ id: 4 }] },
      }),
    ).toEqual({
      'sale.order': [{ id: 1 }],
      'sale.order.line': [{ id: 2 }],
      'account.fiscal.position': [],
      'res.partner': [{ id: 3 }],
      'product.template': [{ id: 4 }],
    });
  });

  test('the product data is spread last and can override a key', () => {
    expect(
      assembleSaleOrderPosLoadData({
        saleOrders: [{ id: 1 }],
        saleOrderLines: [],
        fiscalPositions: [],
        partners: [],
        productData: { 'sale.order': [{ id: 9 }] },
      })['sale.order'],
    ).toEqual([{ id: 9 }]);
  });
});

describe('data service conditions (data_service_options.js)', () => {
  test('a sale order is kept while a POS line points at it', () => {
    expect(keepPosSaleOrder(5, [4, 5])).toBe(true);
    expect(keepPosSaleOrder(5, [4])).toBe(false);
  });

  test('a sale order line is kept while a POS line points at it', () => {
    expect(keepPosSaleOrderLine(5, [5])).toBe(true);
    expect(keepPosSaleOrderLine(5, [])).toBe(false);
  });

  test('the origin ids are deduplicated in order', () => {
    expect(posLineRecordIds([1, null, 2, 1, undefined])).toEqual([1, 2]);
  });
});

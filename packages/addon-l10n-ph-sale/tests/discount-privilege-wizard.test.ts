import { describe, expect, test } from 'bun:test';

import {
  autopopulateWizardLineIds,
  checkCanModify,
  documentFields,
  extendAvailableFilters,
  lineSource,
} from '@odoo/addon-l10n-ph-sale';

/**
 * Mirrors l10n_ph_sale/tests/test_discount_privilege_wizard.py
 * (test_wizard_wiring_on_sale_order, test_create_with_both_document_fields_raises_error,
 * test_state_guards_and_button_visibility) and
 * wizard/l10n_ph_discount_privilege_wizard.py.
 */

const orderLine = (id: number, overrides: Partial<Record<string, boolean | string>> = {}) => ({
  id,
  displayType: '',
  isDelivery: false,
  isDownpayment: false,
  isDiscountLine: false,
  ...overrides,
});

describe('documentFields (wizard:13-15)', () => {
  test('appends order_id to the inherited document fields', () => {
    expect(documentFields(['move_id'])).toEqual(['move_id', 'order_id']);
  });

  test('does not mutate the inherited list', () => {
    const base = ['move_id'];
    documentFields(base);
    expect(base).toEqual(['move_id']);
  });

  test('a lone sale field list still gains order_id', () => {
    expect(documentFields([])).toEqual(['order_id']);
  });
});

describe('autopopulateWizardLineIds (wizard:17-34)', () => {
  test('one wizard line per product line, in order, excluding other lines', () => {
    // test_wizard_wiring_on_sale_order: a section, a product line, a note and
    // a global-discount line; only the product line gets a wizard line.
    expect(
      autopopulateWizardLineIds({
        hasLineIds: false,
        orderId: 9,
        orderLines: [
          orderLine(1, { displayType: 'line_section' }),
          orderLine(2),
          orderLine(3, { displayType: 'line_note' }),
          orderLine(4, { isDiscountLine: true }),
          orderLine(5, { isDelivery: true }),
          orderLine(6, { isDownpayment: true }),
          orderLine(7),
        ],
      }),
    ).toEqual([
      [0, 0, { sale_order_line_id: 2 }],
      [0, 0, { sale_order_line_id: 7 }],
    ]);
  });

  test('explicit line_ids are left alone', () => {
    expect(
      autopopulateWizardLineIds({ hasLineIds: true, orderId: 9, orderLines: [orderLine(2)] }),
    ).toBeNull();
  });

  test('no order means no autopopulation', () => {
    for (const orderId of [null, false, 0] as const) {
      expect(
        autopopulateWizardLineIds({ hasLineIds: false, orderId, orderLines: [orderLine(2)] }),
      ).toBeNull();
    }
  });

  test('an order with no product line yields an empty list, not null', () => {
    expect(
      autopopulateWizardLineIds({
        hasLineIds: false,
        orderId: 9,
        orderLines: [orderLine(1, { displayType: 'line_section' })],
      }),
    ).toEqual([]);
  });
});

describe('checkCanModify (wizard:36-43)', () => {
  const message = 'Discount privileges can only be modified on draft and sent quotations.';

  test('draft and sent quotations can be modified', () => {
    for (const orderState of ['draft', 'sent']) {
      expect(checkCanModify({ baseError: null, hasOrder: true, orderState })).toBeNull();
    }
  });

  test('confirmed and cancelled orders are rejected', () => {
    for (const orderState of ['sale', 'done', 'cancel']) {
      expect(checkCanModify({ baseError: null, hasOrder: true, orderState })).toBe(message);
    }
  });

  test('no order on the wizard skips the sale check', () => {
    expect(checkCanModify({ baseError: null, hasOrder: false, orderState: 'sale' })).toBeNull();
  });

  test('the inherited check runs first and wins', () => {
    const baseError = 'Discount privileges can only be modified on draft customer invoices.';
    expect(checkCanModify({ baseError, hasOrder: true, orderState: 'sale' })).toBe(baseError);
    expect(checkCanModify({ baseError, hasOrder: true, orderState: 'draft' })).toBe(baseError);
  });
});

describe('extendAvailableFilters (wizard:45-56)', () => {
  test('unions the sale line products and categories after the base ones', () => {
    expect(
      extendAvailableFilters({ productIds: [1], categoryIds: [10] }, [
        { saleOrderLineProductId: 2, saleOrderLineCategoryId: 20 },
        { saleOrderLineProductId: 1, saleOrderLineCategoryId: 10 },
        { saleOrderLineProductId: 2, saleOrderLineCategoryId: 20 },
      ]),
    ).toEqual({ productIds: [1, 2], categoryIds: [10, 20] });
  });

  test('empty sale lines keep the base filters', () => {
    expect(extendAvailableFilters({ productIds: [1], categoryIds: [10] }, [])).toEqual({
      productIds: [1],
      categoryIds: [10],
    });
  });

  test('null and false values are skipped', () => {
    expect(
      extendAvailableFilters({ productIds: [], categoryIds: [] }, [
        { saleOrderLineProductId: null, saleOrderLineCategoryId: false },
      ]),
    ).toEqual({ productIds: [], categoryIds: [] });
  });

  test('the base lists are not mutated', () => {
    const base = { productIds: [1], categoryIds: [10] };
    extendAvailableFilters(base, [{ saleOrderLineProductId: 2, saleOrderLineCategoryId: 20 }]);
    expect(base).toEqual({ productIds: [1], categoryIds: [10] });
  });
});

describe('lineSource (wizard:71-73)', () => {
  test('the invoice line wins when both are set', () => {
    expect(lineSource({ invoiceLineId: 3, saleOrderLineId: 4 })).toEqual({
      model: 'account.move.line',
      id: 3,
    });
  });

  test('the sale order line is the fallback', () => {
    expect(lineSource({ invoiceLineId: false, saleOrderLineId: 4 })).toEqual({
      model: 'sale.order.line',
      id: 4,
    });
  });

  test('no source yields null', () => {
    expect(lineSource({ invoiceLineId: false, saleOrderLineId: null })).toBeNull();
  });
});

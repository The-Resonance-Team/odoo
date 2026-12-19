// Odoo 20 source: odoo-old/addons/pos_sale/models/pos_order.py:15-70 and
// :121-130, plus tests/test_pos_sale_flow.py cases cited per test.
import { describe, expect, test } from 'bun:test';

import {
  actionViewSaleOrder,
  computeCurrencyRate,
  countLinkedSaleOrders,
  prepareInvoiceVals,
  resolveCrmTeamId,
  saleOrdersToConfirmOnPaid,
  selectSaleOrdersToConfirm,
} from '../index';

import { rateRow } from './helpers';

describe('computeCurrencyRate (_compute_currency_rate, :25-29)', () => {
  const rows = [rateRow({ currency: 1n, rate: 1 }), rateRow({ currency: 2n, rate: 0.5 })];

  test('the rate is the unrounded conversion of one company unit', () => {
    expect(
      computeCurrencyRate({
        fromCurrency: 1n,
        toCurrency: 2n,
        rows,
        rootCompany: 1n,
        day: '2026-02-01',
      }),
    ).toBe(0.5);
  });

  test('the reverse direction is the inverse', () => {
    expect(
      computeCurrencyRate({
        fromCurrency: 2n,
        toCurrency: 1n,
        rows,
        rootCompany: 1n,
        day: '2026-02-01',
      }),
    ).toBe(2);
  });

  test('the same currency is one', () => {
    expect(
      computeCurrencyRate({
        fromCurrency: 1n,
        toCurrency: 1n,
        rows,
        rootCompany: 1n,
        day: '2026-02-01',
      }),
    ).toBe(1);
  });

  test('no rate row falls back to one', () => {
    expect(
      computeCurrencyRate({
        fromCurrency: 1n,
        toCurrency: 2n,
        rows: [],
        rootCompany: 1n,
        day: '2026-02-01',
      }),
    ).toBe(1);
  });
});

describe('resolveCrmTeamId (_complete_values_from_session, :19-23; write, :165-169)', () => {
  test('an unset team falls back to the session team', () => {
    expect(resolveCrmTeamId(null, 4)).toBe(4);
    expect(resolveCrmTeamId(undefined, 4)).toBe(4);
  });

  test('a given team wins', () => {
    expect(resolveCrmTeamId(7, 4)).toBe(7);
  });

  test('Odoo truthiness keeps a zero id falling back', () => {
    expect(resolveCrmTeamId(0, 4)).toBe(4);
  });
});

describe('countLinkedSaleOrders (_count_sale_order, :15-17)', () => {
  test('a sale order linked by several POS lines counts once', () => {
    expect(countLinkedSaleOrders([1, 2, 1, 3])).toBe(3);
  });
});

describe('actionViewSaleOrder (action_view_sale_order, :121-130)', () => {
  test('the window action targets the linked sale orders', () => {
    expect(actionViewSaleOrder([3, 4])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Linked Sale Orders',
      res_model: 'sale.order',
      view_mode: 'list,form',
      domain: [['id', 'in', [3, 4]]],
    });
  });
});

const firstSaleOrder = {
  partnerId: 1,
  partnerInvoiceId: 2,
  partnerShippingId: 3,
  paymentTermId: 4,
  paymentTermEarlyDiscount: false,
  clientOrderRef: 'REF',
  name: 'S1',
} as const;

const secondSaleOrder = {
  partnerId: 5,
  partnerInvoiceId: 5,
  partnerShippingId: 5,
  paymentTermId: null,
  paymentTermEarlyDiscount: false,
  name: 'S2',
} as const;

describe('prepareInvoiceVals (_prepare_invoice_vals, :31-62)', () => {
  test('without a linked sale order only the team is set', () => {
    expect(
      prepareInvoiceVals({
        base: { move_type: 'out_invoice' },
        crmTeamId: 3,
        saleOrders: [],
        deliveryAddressId: 99,
        orders: [],
      }),
    ).toEqual({ move_type: 'out_invoice', team_id: 3 });
  });

  test('the first sale order drives shipping, payment term, partner and ref', () => {
    const vals = prepareInvoiceVals({
      base: {},
      crmTeamId: 3,
      saleOrders: [firstSaleOrder, secondSaleOrder],
      deliveryAddressId: 99,
      orders: [
        { posReference: 'POS/1', name: 'P1', saleOrderNames: ['S1'] },
        { posReference: null, name: 'P2', saleOrderNames: [] },
        { posReference: null, name: null, saleOrderNames: [] },
      ],
    });
    expect(vals).toEqual({
      team_id: 3,
      partner_shipping_id: 3,
      invoice_payment_term_id: 4,
      partner_id: 2,
      ref: 'REF, S2',
      invoice_origin: 'S1, P2',
    });
  });

  test('same invoice and shipping partner uses the delivery address', () => {
    expect(
      prepareInvoiceVals({
        base: {},
        crmTeamId: null,
        saleOrders: [secondSaleOrder],
        deliveryAddressId: 99,
        orders: [],
      }).partner_shipping_id,
    ).toBe(99);
  });

  test('an early discount payment term is dropped (test_payment_terms_with_early_discount)', () => {
    expect(
      prepareInvoiceVals({
        base: {},
        crmTeamId: null,
        saleOrders: [{ ...firstSaleOrder, paymentTermEarlyDiscount: true }],
        deliveryAddressId: 99,
        orders: [],
      }).invoice_payment_term_id,
    ).toBeNull();
  });

  test('a reversed entry keeps the base ref', () => {
    expect(
      prepareInvoiceVals({
        base: { reversed_entry_id: 7, ref: 'original' },
        crmTeamId: null,
        saleOrders: [firstSaleOrder],
        deliveryAddressId: 99,
        orders: [],
      }).ref,
    ).toBe('original');
  });

  test('the ref is unique and truncated to 2000 characters', () => {
    const longRef = 'x'.repeat(1500);
    const ref = prepareInvoiceVals({
      base: {},
      crmTeamId: null,
      saleOrders: [
        { ...firstSaleOrder, clientOrderRef: longRef },
        { ...secondSaleOrder, name: longRef },
      ],
      deliveryAddressId: 99,
      orders: [],
    }).ref;
    expect(ref).toBe(longRef);
  });
});

describe('saleOrdersToConfirmOnPaid (action_pos_order_paid, :64-70)', () => {
  test('no online payment confirms nothing', () => {
    expect(
      saleOrdersToConfirmOnPaid({
        paymentMethodTypes: ['cash'],
        saleOrders: [{ id: 1, state: 'draft' }],
      }),
    ).toEqual([]);
  });

  test('an online payment confirms draft and sent orders only', () => {
    expect(
      saleOrdersToConfirmOnPaid({
        paymentMethodTypes: ['cash', 'online'],
        saleOrders: [
          { id: 1, state: 'draft' },
          { id: 2, state: 'sent' },
          { id: 3, state: 'sale' },
          { id: 4, state: 'cancel' },
        ],
      }),
    ).toEqual([1, 2]);
  });

  test('a repeated sale order is returned once', () => {
    expect(
      saleOrdersToConfirmOnPaid({
        paymentMethodTypes: ['online'],
        saleOrders: [
          { id: 1, state: 'draft' },
          { id: 1, state: 'draft' },
        ],
      }),
    ).toEqual([1]);
  });
});

describe('selectSaleOrdersToConfirm (sync_from_ui, :108-117)', () => {
  test('a draft POS order confirms nothing', () => {
    expect(
      selectSaleOrdersToConfirm({
        posOrderState: 'draft',
        saleLineOrders: [{ saleOrderId: 5 }],
        groupedSaleOrderIds: [5],
        saleOrderStates: new Map([[5, 'draft']]),
      }),
    ).toEqual([]);
  });

  test('down payment groups and sale line orders are unioned then filtered', () => {
    expect(
      selectSaleOrdersToConfirm({
        posOrderState: 'paid',
        saleLineOrders: [{ saleOrderId: 6 }, { saleOrderId: null }],
        groupedSaleOrderIds: [5, null, 5],
        saleOrderStates: new Map([
          [5, 'draft'],
          [6, 'sent'],
          [7, 'sale'],
        ]),
      }),
    ).toEqual([5, 6]);
  });

  test('an already confirmed order is not returned', () => {
    expect(
      selectSaleOrdersToConfirm({
        posOrderState: 'paid',
        saleLineOrders: [],
        groupedSaleOrderIds: [7],
        saleOrderStates: new Map([[7, 'sale']]),
      }),
    ).toEqual([]);
  });
});

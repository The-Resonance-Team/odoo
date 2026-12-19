// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_session.py
// (_compute_closing_difference :143-145, delete_opening_control_session
// :306-317, _compute_is_in_company_currency :345-348,
// _compute_total_payments_amount :350-354, get_order_count_by_preset :425-437,
// get_cash_in_out_list :554-574, _check_if_no_draft_orders :759-768,
// _get_closed_orders :831-832, _handle_cash_statement_entries :909-951,
// _get_invoiced_and_non_invoiced_orders :1148-1155,
// _check_invoiced_orders_are_posted :1156-1164).
import { describe, expect, test } from 'bun:test';

import {
  checkDeleteSession,
  checkInvoicedOrdersPosted,
  checkNoDraftOrders,
  computeCashStatementDifference,
  computeClosingDifference,
  computeIsInCompanyCurrency,
  getCapturedPaymentsDomain,
  getCashInOutList,
  getClosingHourWindowDomain,
  getClosedOrders,
  getPaidOrdersConfigDomain,
  getSearchOrderStateDomain,
  getOrderCountByPreset,
  splitInvoicedOrders,
  sumCapturedPayments,
} from '../index';

describe('session balances (pos_session.py:143-145,345-348,909-951)', () => {
  test('the closing difference is the counted balance minus the opening one', () => {
    expect(computeClosingDifference({ closingBalance: 120, openingBalance: 100 })).toBe(20);
  });

  test('the company currency is the same currency record', () => {
    expect(computeIsInCompanyCurrency({ currencyId: 1, companyCurrencyId: 1 })).toBe(true);
    expect(computeIsInCompanyCurrency({ currencyId: 1, companyCurrencyId: 2 })).toBe(false);
  });

  test('the cash statement difference uses the opening balance or the statement end', () => {
    expect(
      computeCashStatementDifference({ counted: 90, hasStatement: true, balanceEnd: 100 }),
    ).toBe(-10);
    expect(
      computeCashStatementDifference({ counted: 90, hasStatement: false, openingBalance: 80 }),
    ).toBe(10);
  });
});

describe('session state and orders (pos_session.py:306-317,759-768,831-832,1148-1164)', () => {
  test('only an empty opening-control session can be deleted', () => {
    expect(checkDeleteSession({ state: 'opening_control', orderCount: 0 })).toEqual({ ok: true });
    expect(checkDeleteSession({ state: 'opened', orderCount: 0 })).toEqual({
      ok: false,
      reason: 'not-opening-control',
    });
    expect(checkDeleteSession({ state: 'opening_control', orderCount: 1 })).toEqual({
      ok: false,
      reason: 'has-orders',
    });
  });

  test('closed orders are neither draft nor cancelled', () => {
    const orders = [{ state: 'draft' }, { state: 'cancel' }, { state: 'paid' }, { state: 'done' }];
    expect(getClosedOrders(orders)).toEqual([{ state: 'paid' }, { state: 'done' }]);
  });

  test('draft orders block the session closing', () => {
    const draft = { state: 'draft', name: 'A' };
    expect(checkNoDraftOrders([draft, { state: 'paid', name: 'B' }])).toEqual({
      ok: false,
      draftOrders: [draft],
    });
    expect(checkNoDraftOrders([{ state: 'paid', name: 'B' }])).toEqual({
      ok: true,
      draftOrders: [],
    });
  });

  test('invoiced orders are split out of the closing', () => {
    const singly = { isSinglyInvoiced: true, isGloballyInvoiced: false };
    const globally = { isSinglyInvoiced: false, isGloballyInvoiced: true };
    const none = { isSinglyInvoiced: false, isGloballyInvoiced: false };
    expect(splitInvoicedOrders([singly, globally, none])).toEqual({
      nonInvoicedOrders: [none],
      invoicedOrders: [singly, globally],
    });
  });

  test('the invoiced moves must be posted', () => {
    expect(checkInvoicedOrdersPosted([{ name: 'INV/1', state: 'posted' }])).toEqual({
      ok: true,
      unpostedMoves: [],
    });
    const unposted = { name: 'INV/2', state: 'draft' };
    expect(checkInvoicedOrdersPosted([{ name: 'INV/1', state: 'posted' }, unposted])).toEqual({
      ok: false,
      unpostedMoves: [unposted],
    });
  });
});

describe('session payments and cash moves (pos_session.py:350-354,554-574)', () => {
  test('only captured payments are summed', () => {
    expect(
      sumCapturedPayments([
        { amount: 10, orderState: 'paid' },
        { amount: 5, orderState: 'done' },
        { amount: 3, orderState: 'draft' },
        { amount: 2, orderState: 'cancel' },
      ]),
    ).toBe(15);
  });

  test('cash moves are numbered per direction and sorted by date', () => {
    expect(
      getCashInOutList([
        { id: 2, amount: -3, createDate: '2026-01-02', cashierName: 'Bob' },
        { id: 1, amount: 5, paymentRef: 'Deposit', createDate: '2026-01-01', cashierName: 'Ann' },
        { id: 3, amount: -1, createDate: '2026-01-03', cashierName: 'Bob' },
      ]),
    ).toEqual([
      { name: 'Deposit', amount: 5, id: 1, date: '2026-01-01', cashierName: 'Ann' },
      { name: 'Cash out 1', amount: -3, id: 2, date: '2026-01-02', cashierName: 'Bob' },
      { name: 'Cash out 2', amount: -1, id: 3, date: '2026-01-03', cashierName: 'Bob' },
    ]);
  });

  test('the payment domain is the session and its captured orders', () => {
    expect(getCapturedPaymentsDomain([1, 2])).toEqual({
      op: 'and',
      operands: [
        { op: 'condition', field: 'session_id', operator: 'in', value: [1, 2] },
        {
          op: 'condition',
          field: 'pos_order_id.state',
          operator: 'in',
          value: ['paid', 'invoiced', 'done'],
        },
      ],
    });
  });

  test('the config domain is the config and its trusted ones (pos_config.py:288-291)', () => {
    expect(getPaidOrdersConfigDomain(3, [4, 5])).toEqual({
      op: 'condition',
      field: 'config_id',
      operator: 'in',
      value: [3, 4, 5],
    });
  });

  test('the order state domain of the paid and cancelled views (pos_order.py:1208-1224)', () => {
    expect(getSearchOrderStateDomain('cancelled')).toEqual({
      op: 'condition',
      field: 'state',
      operator: '=',
      value: 'cancel',
    });
    expect(getSearchOrderStateDomain('paid')).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'state', operator: 'not in', value: ['cancel', 'draft'] },
        {
          op: 'and',
          operands: [
            { op: 'condition', field: 'state', operator: '!=', value: 'draft' },
            { op: 'condition', field: 'is_refund', operator: '=', value: true },
          ],
        },
      ],
    });
  });

  test('the closing hour window wraps midnight (pos_session.py:459-487)', () => {
    expect(getClosingHourWindowDomain(14.33, 14.5)).toEqual({
      op: 'and',
      operands: [
        {
          op: 'condition',
          field: 'config_id.session_closing_daily_hour',
          operator: '>',
          value: 14.33,
        },
        {
          op: 'condition',
          field: 'config_id.session_closing_daily_hour',
          operator: '<=',
          value: 14.5,
        },
      ],
    });
    expect(getClosingHourWindowDomain(23.83, 0)).toEqual({
      op: 'or',
      operands: [
        {
          op: 'condition',
          field: 'config_id.session_closing_daily_hour',
          operator: '>',
          value: 23.83,
        },
        {
          op: 'condition',
          field: 'config_id.session_closing_daily_hour',
          operator: '<=',
          value: 0,
        },
      ],
    });
  });

  test('future preset orders are counted per preset', () => {
    const now = new Date('2026-01-01T12:00:00Z');
    expect(
      getOrderCountByPreset(
        [
          { state: 'paid', presetId: 1, presetName: 'Lunch', presetTime: '2026-01-01T13:00:00Z' },
          { state: 'paid', presetId: 1, presetName: 'Lunch', presetTime: '2026-01-01T14:00:00Z' },
          { state: 'cancel', presetId: 1, presetName: 'Lunch', presetTime: '2026-01-01T15:00:00Z' },
          { state: 'paid', presetId: 2, presetName: 'Dinner', presetTime: '2026-01-01T11:00:00Z' },
          { state: 'paid', presetId: null, presetTime: '2026-01-01T15:00:00Z' },
        ],
        now,
      ),
    ).toEqual([{ id: 1, name: 'Lunch', count: 2 }]);
  });
});

// Odoo 20 source: odoo-old/addons/pos_sale/models/sale_order.py:46-253 and
// the pos_sale flow tests (tests/test_pos_sale_flow.py) cited per case.
import { describe, expect, test } from 'bun:test';

import {
  actionViewPosOrder,
  computeAmountInvoiced,
  computeAmountToInvoice,
  computeAmountUnpaid,
  computeDownpaymentPriceUnit,
  computeUntaxedAmountInvoiced,
  countLinkedPosOrders,
  planCancelledDownpaymentNames,
  planSaleLineUnlink,
  prepareDownPaymentLineValues,
  prepareInvoiceLineAccountId,
} from '../index';

describe('countLinkedPosOrders (_count_pos_order, :46-49)', () => {
  test('a POS order linked by several lines counts once', () => {
    expect(countLinkedPosOrders([1, 2, 1, 3, 2])).toBe(3);
  });

  test('no linked order is zero', () => {
    expect(countLinkedPosOrders([])).toBe(0);
  });
});

describe('computeAmountUnpaid (_compute_amount_unpaid, :63-72)', () => {
  test('a fully paid order has nothing unpaid (test_order_does_not_remain_in_list)', () => {
    expect(computeAmountUnpaid(100, [{ id: 1, priceSubtotalIncl: 100 }])).toBe(0);
  });

  test('a refund line increases the unpaid amount (test_amount_unpaid_with_refund_pos_order)', () => {
    expect(computeAmountUnpaid(0, [{ id: 1, priceSubtotalIncl: 100, isRefund: true }])).toBe(100);
  });

  test('a partial payment leaves the remainder', () => {
    expect(computeAmountUnpaid(500, [{ id: 1, priceSubtotalIncl: 200 }])).toBe(300);
  });

  test('the result never goes negative', () => {
    expect(computeAmountUnpaid(100, [{ id: 1, priceSubtotalIncl: 150 }])).toBe(0);
  });

  test('paid and refunded lines are added with their sign', () => {
    expect(
      computeAmountUnpaid(100, [
        { id: 1, priceSubtotalIncl: 30 },
        { id: 2, priceSubtotalIncl: 20, isRefund: true },
      ]),
    ).toBe(90);
  });
});

describe('computeAmountToInvoice (_compute_amount_to_invoice, :75-85)', () => {
  test('a POS payment lowers the amount to invoice (test_downpayment_amount_to_invoice)', () => {
    expect(computeAmountToInvoice(100, [{ id: 1, priceSubtotalIncl: 20 }])).toBe(80);
  });

  test('an already invoiced down payment line is not subtracted again', () => {
    expect(
      computeAmountToInvoice(80, [
        {
          id: 1,
          priceSubtotalIncl: 20,
          saleOrderLineIsDownpayment: true,
          saleOrderLineHasPostedInvoice: true,
        },
      ]),
    ).toBe(80);
  });

  test('a down payment line without posted invoice still counts', () => {
    expect(
      computeAmountToInvoice(80, [
        {
          id: 1,
          priceSubtotalIncl: 20,
          saleOrderLineIsDownpayment: true,
          saleOrderLineHasPostedInvoice: false,
        },
      ]),
    ).toBe(60);
  });

  test('a posted invoice on a non-down payment line does not exclude it', () => {
    expect(
      computeAmountToInvoice(100, [
        {
          id: 1,
          priceSubtotalIncl: 20,
          saleOrderLineIsDownpayment: false,
          saleOrderLineHasPostedInvoice: true,
        },
      ]),
    ).toBe(80);
  });
});

describe('computeAmountInvoiced (_compute_amount_invoiced, :88-99)', () => {
  test('a paid down payment POS line adds its total', () => {
    expect(
      computeAmountInvoiced({
        baseAmountInvoiced: 0,
        invoiceStatus: 'no',
        downpaymentLines: [{ id: 1, priceSubtotalIncl: 20, qty: 1, orderState: 'paid' }],
      }),
    ).toBe(20);
  });

  test('an invoiced order keeps the super amount', () => {
    expect(
      computeAmountInvoiced({
        baseAmountInvoiced: 10,
        invoiceStatus: 'invoiced',
        downpaymentLines: [{ id: 1, priceSubtotalIncl: 20, qty: 1, orderState: 'paid' }],
      }),
    ).toBe(10);
  });

  test('a refund line cancels the down payment (test_downpayment_refund)', () => {
    expect(
      computeAmountInvoiced({
        baseAmountInvoiced: 0,
        invoiceStatus: 'no',
        downpaymentLines: [{ id: 1, priceSubtotalIncl: 10, qty: 1, orderState: 'paid' }],
        refundLines: [{ id: 2, priceSubtotalIncl: 10, qty: -1, orderState: 'paid' }],
      }),
    ).toBe(0);
  });

  test('a line of an unpaid order is ignored', () => {
    expect(
      computeAmountInvoiced({
        baseAmountInvoiced: 0,
        invoiceStatus: 'no',
        downpaymentLines: [{ id: 1, priceSubtotalIncl: 10, qty: 1, orderState: 'draft' }],
      }),
    ).toBe(0);
  });

  test('the refund union removes a duplicate line', () => {
    expect(
      computeAmountInvoiced({
        baseAmountInvoiced: 0,
        invoiceStatus: 'no',
        downpaymentLines: [{ id: 1, priceSubtotalIncl: 10, qty: 1, orderState: 'paid' }],
        refundLines: [{ id: 1, priceSubtotalIncl: 10, qty: 1, orderState: 'paid' }],
      }),
    ).toBe(10);
  });
});

describe('computeUntaxedAmountInvoiced (_compute_untaxed_amount_invoiced, :226-229)', () => {
  test('every POS line subtotal is added (test_untaxed_invoiced_amount)', () => {
    expect(computeUntaxedAmountInvoiced(0, [{ priceSubtotal: 10 }, { priceSubtotal: 0 }])).toBe(10);
  });

  test('the super amount is the base', () => {
    expect(computeUntaxedAmountInvoiced(5, [{ priceSubtotal: 10 }])).toBe(15);
  });
});

describe('computeDownpaymentPriceUnit (_get_downpayment_line_price_unit, :231-234)', () => {
  test('the POS price units add to the super value', () => {
    expect(computeDownpaymentPriceUnit(5, [{ priceUnit: 20 }])).toBe(25);
  });
});

describe('prepareDownPaymentLineValues (_prepare_down_payment_line_values_from_base_line, :101-118)', () => {
  test('the name carries the POS reference and the formatted date', () => {
    expect(
      prepareDownPaymentLineValues({
        productId: 7,
        posOrderLineName: 'DP/001',
        posOrderLineIds: [3, 4],
        orderDate: '2026-01-02',
        formatDate: (date) => String(date),
      }),
    ).toEqual({
      product_id: 7,
      name: 'Down payment (ref: DP/001 on \n 2026-01-02)',
      pos_order_line_ids: [3, 4],
    });
  });
});

describe('actionViewPosOrder (action_view_pos_order, :51-59)', () => {
  test('the window action targets the linked POS orders', () => {
    expect(actionViewPosOrder([3, 4])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Linked POS Orders',
      res_model: 'pos.order',
      view_mode: 'list,form',
      domain: [['id', 'in', [3, 4]]],
    });
  });
});

describe('planCancelledDownpaymentNames (_compute_name, :237-244)', () => {
  test('a refunded down payment sale line is renamed once', () => {
    expect(
      planCancelledDownpaymentNames([
        { id: 1, name: 'Product', refundedSaleOrderLineIds: [5, 5] },
        { id: 5, name: 'Down payment', refundedSaleOrderLineIds: [] },
      ]),
    ).toEqual([{ lineId: 5, name: 'Down payment (Cancelled)' }]);
  });

  test('two source lines refunding the same target write it once', () => {
    expect(
      planCancelledDownpaymentNames([
        { id: 1, name: 'A', refundedSaleOrderLineIds: [5] },
        { id: 2, name: 'B', refundedSaleOrderLineIds: [5] },
        { id: 5, name: 'Down payment', refundedSaleOrderLineIds: [] },
      ]),
    ).toEqual([{ lineId: 5, name: 'Down payment (Cancelled)' }]);
  });
});

describe('planSaleLineUnlink (unlink, :220-223)', () => {
  test('only a down payment with POS lines is protected', () => {
    expect(
      planSaleLineUnlink([
        { id: 1, isDownpayment: true, hasPosOrderLines: true },
        { id: 2, isDownpayment: true, hasPosOrderLines: false },
        { id: 3, isDownpayment: false, hasPosOrderLines: true },
      ]),
    ).toEqual({ protectedIds: [1], unlinkIds: [2, 3] });
  });
});

describe('prepareInvoiceLineAccountId (_prepare_invoice_line, :246-253)', () => {
  test('a non-down payment line keeps its account', () => {
    expect(
      prepareInvoiceLineAccountId({
        isDownpayment: false,
        currentAccountId: 1,
        downpaymentInvoiceLines: [{ accountId: 9 }],
      }),
    ).toBe(1);
  });

  test('a down payment line takes the first down payment invoice account', () => {
    expect(
      prepareInvoiceLineAccountId({
        isDownpayment: true,
        currentAccountId: 1,
        downpaymentInvoiceLines: [{ accountId: 9 }, { accountId: 8 }],
      }),
    ).toBe(9);
  });

  test('a down payment without invoice lines keeps its account', () => {
    expect(
      prepareInvoiceLineAccountId({
        isDownpayment: true,
        currentAccountId: 1,
        downpaymentInvoiceLines: [],
      }),
    ).toBe(1);
  });
});

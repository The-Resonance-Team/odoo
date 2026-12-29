import { describe, expect, test } from 'bun:test';

import {
  computePosSaleReportPrices,
  isLinkedToPosOrderLine,
  isPosEventSaleLine,
  POS_EVENT_SALE_REPORT_FIELDS,
  POS_EVENT_SALE_REPORT_SOURCES,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_event_sale/report/event_sale_report.py
//   _query :10-24, _where_pos :26-27, _select_pos :29-72, _from_pos :74-83.
// Odoo case: addons/pos_event_sale/tests/test_sale_report.py
//   test_sale_event_report :11-72.

describe('computePosSaleReportPrices (_select_pos, :55-64)', () => {
  test('a quantity of one keeps the line totals', () => {
    // test_sale_event_report asserts sale_price 100 and sale_price_untaxed 100
    // for a line with qty 1 and both subtotals at 100.
    expect(
      computePosSaleReportPrices({ qty: 1, priceSubtotal: 100, priceSubtotalIncl: 100 }),
    ).toEqual({ salePrice: 100, salePriceUntaxed: 100 });
  });

  test('the prices are per unit', () => {
    // :58 and :63 divide by qty.
    expect(
      computePosSaleReportPrices({ qty: 4, priceSubtotal: 90, priceSubtotalIncl: 100 }),
    ).toEqual({ salePrice: 25, salePriceUntaxed: 22.5 });
  });

  test('a zero quantity yields zero instead of dividing', () => {
    // :56-57 and :61-62 guard the division.
    expect(
      computePosSaleReportPrices({ qty: 0, priceSubtotal: 90, priceSubtotalIncl: 100 }),
    ).toEqual({ salePrice: 0, salePriceUntaxed: 0 });
  });

  test('a negative quantity keeps the sign of the unit price', () => {
    // A refund line has negative quantity and totals.
    expect(
      computePosSaleReportPrices({ qty: -2, priceSubtotal: -90, priceSubtotalIncl: -100 }),
    ).toEqual({ salePrice: 50, salePriceUntaxed: 45 });
  });
});

describe('isPosEventSaleLine (_where_pos, :26-27)', () => {
  test('a POS line with an event ticket enters the report', () => {
    expect(isPosEventSaleLine({ eventTicketId: 7n })).toBe(true);
  });

  test('a POS line without an event ticket is excluded', () => {
    // :27 pos_order_line.event_ticket_id is not NULL
    expect(isPosEventSaleLine({ eventTicketId: null })).toBe(false);
  });
});

describe('isLinkedToPosOrderLine (_query, :10-12)', () => {
  test('a registration linked to a POS line is left to the POS branch', () => {
    // :11-12 the regular query keeps pos_order_line_id IS NULL.
    expect(isLinkedToPosOrderLine({ posOrderLineId: 3n })).toBe(true);
  });

  test('an unlinked registration stays in the regular report', () => {
    expect(isLinkedToPosOrderLine({ posOrderLineId: null })).toBe(false);
  });
});

describe('report column and source lists', () => {
  test('the columns keep the SELECT order', () => {
    // :32-64.
    expect(POS_EVENT_SALE_REPORT_FIELDS[0]).toBe('id');
    expect(POS_EVENT_SALE_REPORT_FIELDS).toContain('event_registration_name');
    expect(POS_EVENT_SALE_REPORT_FIELDS.at(-1)).toBe('sale_price_untaxed');
    expect(POS_EVENT_SALE_REPORT_FIELDS).toHaveLength(25);
  });

  test('the sources keep the join order', () => {
    // :77-81.
    expect(POS_EVENT_SALE_REPORT_SOURCES).toEqual([
      'event_registration',
      'pos_order_line',
      'pos_order',
      'event_event',
      'event_event_ticket',
    ]);
  });
});

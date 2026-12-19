// Odoo 20 source: odoo-old/addons/pos_sale/report/sale_report.py:9-109, the
// sale.report _case_value_or_one (addons/sale/report/sale_report.py:206-207)
// and addons/pos_sale/tests/test_pos_sale_report.py.
import { describe, expect, test } from 'bun:test';

import {
  caseValueOrOne,
  computePosReportRow,
  getDoneStates,
  posOrderLineDomain,
  posReportGroupByColumns,
  resolveOrderReference,
} from '../index';

import type { PosReportLine, PosReportRowInput } from '../index';

describe('getDoneStates (_get_done_states, :12-16)', () => {
  test('the POS states extend the base list without mutating it', () => {
    const base = ['sale'];
    expect(getDoneStates(base)).toEqual(['sale', 'paid', 'invoiced', 'done']);
    expect(base).toEqual(['sale']);
  });
});

describe('posOrderLineDomain (_pos_order_line_domain, :39-40)', () => {
  test('only POS lines without a sale order line are reported', () => {
    expect(posOrderLineDomain()).toEqual(['sale_order_line_id', '=', false]);
  });
});

describe('caseValueOrOne (_case_value_or_one, sale_report.py:206-207)', () => {
  test('null and zero become one', () => {
    expect(caseValueOrOne(null)).toBe(1);
    expect(caseValueOrOne(undefined)).toBe(1);
    expect(caseValueOrOne(0)).toBe(1);
  });

  test('any other number is kept', () => {
    expect(caseValueOrOne(2)).toBe(2);
    expect(caseValueOrOne(-3)).toBe(-3);
  });
});

const lines: PosReportLine[] = [
  {
    id: 1,
    qty: 3,
    qtyDelivered: 3,
    priceUnit: 10,
    priceSubtotal: 30,
    priceSubtotalIncl: 30,
    discount: 0,
    productWeight: 3,
    productVolume: 4,
  },
  {
    id: 2,
    qty: 3,
    qtyDelivered: 3,
    priceUnit: 10,
    priceSubtotal: 30,
    priceSubtotalIncl: 30,
    discount: 0,
    productWeight: 3,
    productVolume: 4,
  },
];

const rowInput = (overrides: Partial<PosReportRowInput> = {}): PosReportRowInput => ({
  lines,
  order: {
    id: 7,
    name: 'POS/1',
    dateOrder: '2026-01-01 10:00:00',
    state: 'paid',
    partnerId: 1,
    userId: 2,
    companyId: 3,
    pricelistId: null,
    crmTeamId: 4,
    accountMoveId: null,
    currencyRate: null,
  },
  product: { id: 8, uomId: 9, categId: 10, productTmplId: 11 },
  partner: {
    commercialPartnerId: 1,
    countryId: 12,
    industryId: null,
    stateId: 13,
    zip: '12345',
  },
  companyCurrencyId: 1,
  consolidationRate: 1,
  ...overrides,
});

describe('computePosReportRow (_select_pos_dict, :42-82)', () => {
  test('weight and volume are SUM(product.value) * grouped qty (test_weight_and_volume)', () => {
    const row = computePosReportRow(rowInput());
    expect(row.weight).toBe(18);
    expect(row.volume).toBe(24);
    expect(row.nbr).toBe(2);
    expect(row.id).toBe(-1);
    expect(row.product_uom_qty).toBe(6);
    expect(row.qty_delivered).toBe(6);
    expect(row.qty_to_deliver).toBe(0);
    expect(row.price_unit).toBe(10);
    expect(row.price_total).toBe(60);
    expect(row.price_subtotal).toBe(60);
    expect(row.amount_to_invoice).toBe(60);
    expect(row.amount_invoiced).toBe(0);
    expect(row.untaxed_delivered_amount).toBe(0);
    expect(row.order_reference).toBe('pos.order,7');
    expect(row.partner_zip).toBe('12345');
  });

  test('an invoiced order moves the amounts to the invoiced side', () => {
    const row = computePosReportRow(
      rowInput({
        order: { ...rowInput().order, accountMoveId: 5 },
      }),
    );
    expect(row.qty_invoiced).toBe(6);
    expect(row.qty_to_invoice).toBe(0);
    expect(row.amount_to_invoice).toBe(0);
    expect(row.amount_invoiced).toBe(60);
    expect(row.untaxed_delivered_amount).toBe(60);
  });

  test('the rate is consolidation_rate / case_value_or_one(currency_rate)', () => {
    const row = computePosReportRow(
      rowInput({
        order: { ...rowInput().order, currencyRate: 2 },
        consolidationRate: 2,
      }),
    );
    expect(row.price_unit).toBe(10);
    expect(row.price_total).toBe(60);
  });

  test('a missing currency rate counts as one', () => {
    const row = computePosReportRow(
      rowInput({ order: { ...rowInput().order, currencyRate: null }, consolidationRate: 0.5 }),
    );
    expect(row.price_unit).toBe(5);
  });

  test('a refund line keeps its negative sign (test_refund_line_report_prices_sign)', () => {
    const row = computePosReportRow(
      rowInput({
        lines: [
          {
            id: 3,
            qty: -2,
            qtyDelivered: 0,
            priceUnit: 10,
            priceSubtotal: -20,
            priceSubtotalIncl: -20,
            discount: 0,
            productWeight: 1,
            productVolume: 1,
          },
        ],
      }),
    );
    expect(row.product_uom_qty).toBe(-2);
    expect(row.price_subtotal).toBe(-20);
    expect(row.price_total).toBe(-20);
  });

  test('the average price unit is multiplied by the rate', () => {
    const row = computePosReportRow(
      rowInput({
        lines: [
          { ...lines[0]!, priceUnit: 10 },
          { ...lines[1]!, priceUnit: 20 },
        ],
      }),
    );
    expect(row.price_unit).toBe(15);
  });

  test('the discount amount is rate scaled', () => {
    const row = computePosReportRow(
      rowInput({
        lines: [
          { ...lines[0]!, discount: 10 },
          { ...lines[1]!, discount: 10 },
        ],
      }),
    );
    expect(row.discount_amount).toBe(6);
    expect(row.discount).toBe(10);
  });
});

describe('resolveOrderReference (_get_order_reference, :104-109)', () => {
  test('a negative POS row id resolves the POS line order', () => {
    expect(
      resolveOrderReference({ reportId: -5, posLineOrderId: 9, superOrderReference: 'sale' }),
    ).toBe(9);
  });

  test('a positive row id is the super reference', () => {
    expect(resolveOrderReference({ reportId: 5, superOrderReference: 'sale' })).toBe('sale');
  });
});

describe('posReportGroupByColumns (_groupby_pos_list, :84-102)', () => {
  test('the consolidation rate is grouped only when it is not one', () => {
    expect(posReportGroupByColumns(true)).not.toContain('consolidation_rate');
    expect(posReportGroupByColumns(false)).toContain('consolidation_rate');
    expect(posReportGroupByColumns(true)).toHaveLength(13);
  });
});

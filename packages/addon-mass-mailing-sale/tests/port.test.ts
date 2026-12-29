import { describe, expect, test } from 'bun:test';

import * as M from '../index';

describe('mass_mailing_sale port', () => {
  test('exports core helpers', () => {
    expect(typeof M.utmReference).toBe('function');
    expect(M.SALE_ORDER_MAILING_ENABLED).toBe(true);
    expect(M.getSaleOrderMailingDefaultDomain()).toEqual([['state', '!=', 'cancel']]);
  });

  test('utm reference format', () => {
    expect(M.utmReference('mailing.mailing', 5)).toBe('mailing.mailing,5');
  });

  test('quotation count', () => {
    const orders = [
      { utmReference: 'mailing.mailing,1', state: 'sale' },
      { utmReference: 'mailing.mailing,1', state: 'cancel' },
      { utmReference: 'mailing.mailing,2', state: 'draft' },
    ];
    expect(
      M.computeSaleQuotationCount({ mailingModel: 'mailing.mailing', mailingId: 1, orders }),
    ).toBe(1);
    expect(M.countSaleQuotations(orders, 'mailing.mailing,2')).toBe(1);
  });

  test('invoiced amount', () => {
    const moves = [
      {
        utmReference: 'mailing.mailing,1',
        moveType: 'out_invoice',
        state: 'posted',
        amountTotalSigned: 100,
      },
      {
        utmReference: 'mailing.mailing,1',
        moveType: 'out_invoice',
        state: 'draft',
        amountTotalSigned: 50,
      },
      {
        utmReference: 'mailing.mailing,2',
        moveType: 'out_invoice',
        state: 'posted',
        amountTotalSigned: 10,
      },
    ];
    expect(
      M.computeSaleInvoicedAmountForMailing({
        mailingModel: 'mailing.mailing',
        mailingId: 1,
        moves,
      }),
    ).toBe(100);
  });

  test('invoiced amount with rate', () => {
    const moves = [
      {
        utmReference: 'mailing.mailing,1',
        moveType: 'out_invoice',
        state: 'posted',
        amountTotalSigned: 100,
        effectiveRate: 1.5,
      },
    ];
    expect(
      M.computeSaleInvoicedAmountForMailing({
        mailingModel: 'mailing.mailing',
        mailingId: 1,
        moves,
      }),
    ).toBe(150);
  });

  test('quotations action', () => {
    const action = M.planQuotationsAction(['mailing.mailing,1']);
    expect(action.res_model).toBe('sale.report');
    expect(action.domain).toEqual([['utm_reference', 'in', ['mailing.mailing,1']]]);
  });

  test('invoiced action', () => {
    const action = M.planInvoicedAction({ mailingKeys: ['mailing.mailing,1'], moveIds: [7, 8] });
    expect(action.res_model).toBe('account.invoice.report');
    expect(action.domain).toEqual([['move_id', 'in', [7, 8]]]);
  });

  test('statistics email values', () => {
    const base = { kpi_data: [null, {}] } as Record<string, unknown>;
    const values = M.prepareStatisticsEmailValues({
      baseValues: base,
      userId: 1,
      saleQuotationCount: 3,
      saleInvoicedAmount: 123456.789,
      currency: { symbol: '$', position: 'before' },
    }) as { kpi_data: any[] };
    expect(values.kpi_data[1].kpi_col2).toEqual({ value: 3, col_subtitle: 'QUOTATIONS' });
    expect(values.kpi_data[1].kpi_name).toBe('sale');
  });

  test('currency id', () => {
    expect(M.computeCurrencyId(42)).toBe(42);
  });

  test('selection add', () => {
    expect(M.AB_TESTING_WINNER_SELECTION.some(([v]) => v === 'sale_quotation_count')).toBe(true);
    expect(M.MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION_ADD).toEqual([
      ['sale_quotation_count', 'Quotations'],
      ['sale_invoiced_amount', 'Revenues'],
    ]);
  });

  test('product snapshot snippet name', () => {
    expect(M.getSnippetName('columns')).toBe(
      'mass_mailing_sale.s_product_snapshot_columns_fragment',
    );
    expect(M.PRODUCT_SNAPSHOT_FIELDS).toContain('list_price');
  });

  test('format decimalized', () => {
    expect(M.formatDecimalizedNumber(123456.789)).toBe('123.5k');
    expect(M.formatDecimalizedAmount(123456.789, { symbol: '$', position: 'before' })).toBe(
      '$123.5k',
    );
  });

  test('no user returns base unchanged', () => {
    const base = { kpi_data: [null, {}] };
    const values = M.prepareStatisticsEmailValues({
      baseValues: base,
      userId: null,
      saleQuotationCount: 3,
      saleInvoicedAmount: 10,
      currency: null,
    });
    expect((values as any).kpi_data[1].kpi_col2).toBeUndefined();
  });
});

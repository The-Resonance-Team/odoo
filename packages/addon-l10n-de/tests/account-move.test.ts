import { describe, expect, test } from 'bun:test';

import {
  accountingDateSource,
  deliveryDateOnPost,
  invoiceCurrencyRateDate,
  isSaleDocument,
  showDeliveryDate,
  showTaxableSupplyDate,
  type DeMoveDates,
} from '@odoo/addon-l10n-de';

const move = (overrides: Partial<DeMoveDates> = {}): DeMoveDates => ({
  countryCode: 'DE',
  moveType: 'out_invoice',
  state: 'draft',
  taxableSupplyDate: null,
  deliveryDate: null,
  invoiceDate: '2025-01-10',
  date: '2025-01-15',
  today: '2025-02-01',
  ...overrides,
});

describe('isSaleDocument (account_move.py:7397-7401)', () => {
  test('is out_invoice and out_refund without receipts', () => {
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_refund')).toBe(true);
    expect(isSaleDocument('out_receipt')).toBe(false);
    expect(isSaleDocument('in_invoice')).toBe(false);
    expect(isSaleDocument('entry')).toBe(false);
  });
});

describe('showDeliveryDate (l10n_de account_move.py:12-16)', () => {
  test('Germany shows it for every sale document', () => {
    expect(showDeliveryDate(move())).toBe(true);
    expect(showDeliveryDate(move({ moveType: 'in_invoice' }))).toBe(false);
  });

  test('other countries keep the base delivery_date and sale rule', () => {
    expect(showDeliveryDate(move({ countryCode: 'AT', deliveryDate: '2025-01-05' }))).toBe(true);
    expect(showDeliveryDate(move({ countryCode: 'AT' }))).toBe(false);
  });
});

describe('showTaxableSupplyDate (l10n_de account_move.py:18-25)', () => {
  test('Germany shows it on draft non-entry moves', () => {
    expect(showTaxableSupplyDate(move())).toBe(true);
    expect(showTaxableSupplyDate(move({ moveType: 'entry' }))).toBe(false);
  });

  test('a posted move needs a taxable supply date', () => {
    expect(showTaxableSupplyDate(move({ state: 'posted' }))).toBe(false);
    expect(showTaxableSupplyDate(move({ state: 'posted', taxableSupplyDate: '2025-01-09' }))).toBe(
      true,
    );
  });

  test('other countries stay false', () => {
    expect(showTaxableSupplyDate(move({ countryCode: 'AT' }))).toBe(false);
  });
});

describe('deliveryDateOnPost (l10n_de account_move.py:27-31)', () => {
  test('fills a German sale document from the invoice date, else today', () => {
    expect(deliveryDateOnPost(move())).toBe('2025-01-10');
    expect(deliveryDateOnPost(move({ invoiceDate: null }))).toBe('2025-02-01');
  });

  test('keeps an existing delivery date', () => {
    expect(deliveryDateOnPost(move({ deliveryDate: '2025-01-05' }))).toBeNull();
  });

  test('only for German sale documents', () => {
    expect(deliveryDateOnPost(move({ countryCode: 'AT' }))).toBeNull();
    expect(deliveryDateOnPost(move({ moveType: 'in_invoice' }))).toBeNull();
  });
});

describe('accountingDateSource (l10n_de account_move.py:33-34)', () => {
  test('the taxable supply date wins for Germany', () => {
    expect(accountingDateSource(move({ taxableSupplyDate: '2025-01-09' }))).toBe('2025-01-09');
  });

  test('otherwise invoice_date or date', () => {
    expect(accountingDateSource(move())).toBe('2025-01-10');
    expect(accountingDateSource(move({ invoiceDate: null }))).toBe('2025-01-15');
    expect(accountingDateSource(move({ invoiceDate: null, date: null }))).toBeNull();
  });

  test('a taxable supply date outside Germany does not win', () => {
    expect(accountingDateSource(move({ countryCode: 'AT', taxableSupplyDate: '2025-01-09' }))).toBe(
      '2025-01-10',
    );
  });
});

describe('invoiceCurrencyRateDate (l10n_de account_move.py:36-37)', () => {
  test('the taxable supply date wins for Germany', () => {
    expect(invoiceCurrencyRateDate(move({ taxableSupplyDate: '2025-01-09' }))).toBe('2025-01-09');
  });

  test('otherwise invoice_date or today', () => {
    expect(invoiceCurrencyRateDate(move())).toBe('2025-01-10');
    expect(invoiceCurrencyRateDate(move({ invoiceDate: null }))).toBe('2025-02-01');
  });

  test('a taxable supply date outside Germany does not win', () => {
    expect(
      invoiceCurrencyRateDate(move({ countryCode: 'AT', taxableSupplyDate: '2025-01-09' })),
    ).toBe('2025-01-10');
  });
});

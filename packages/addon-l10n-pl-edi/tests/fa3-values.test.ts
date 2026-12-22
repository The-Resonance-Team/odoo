import { describe, expect, test } from 'bun:test';

import {
  advanceExchangeRate,
  buildCorrectionInfo,
  buildInvoiceLineValues,
  buildKsefXmlValues,
  buyerIdentification,
  deliveryDateTag,
  type Fa3InvoiceInput,
  type Fa3InvoiceLineInput,
} from '@odoo/addon-l10n-pl-edi';

// account_move.py:224-297 and fa3_template.xml.

function line(overrides: Partial<Fa3InvoiceLineInput> = {}): Fa3InvoiceLineInput {
  return {
    id: 1,
    label: 'Line',
    uomName: 'szt.',
    quantity: 1,
    priceUnit: 100,
    priceSubtotal: 100,
    currencyRounding: 0.01,
    tagNames: ['K_19'],
    taxIds: [],
    amountCurrency: 0,
    balance: 0,
    ...overrides,
  };
}

function invoice(overrides: Partial<Fa3InvoiceInput> = {}): Fa3InvoiceInput {
  return {
    id: 1,
    moveType: 'out_invoice',
    ref: null,
    invoiceDate: '2026-01-23',
    invoiceLines: [],
    moveLines: [],
    taxGroupsBySubtotal: {},
    ...overrides,
  };
}

describe('invoice_lines_vals (account_move.py:224-247)', () => {
  test('only tagged lines are emitted, numbered by their original index', () => {
    const values = buildInvoiceLineValues(
      [
        line({ id: 10, label: 'A', tagNames: ['K_19'] }),
        line({ id: 11, label: 'B', tagNames: [] }),
        line({ id: 12, label: 'C', uomName: null, tagNames: ['+K_17'] }),
      ],
      'VAT',
    );
    expect(values).toEqual([
      {
        NrWierszaFa: 1,
        UU_ID: 'odoo-line-10',
        P_7: 'A',
        P_8A: 'szt.',
        P_8B: 1,
        P_9A: '100.00000000',
        P_11: '100.00',
        P_12: '23',
      },
      {
        NrWierszaFa: 3,
        UU_ID: 'odoo-line-12',
        P_7: 'C',
        P_8A: 'szt.',
        P_8B: 1,
        P_9A: '100.00000000',
        P_11: '100.00',
        P_12: '8',
      },
    ]);
  });

  test('corrections negate quantity and net amount but not the unit price', () => {
    const [value] = buildInvoiceLineValues(
      [line({ quantity: 10, priceUnit: 100, priceSubtotal: 1000 })],
      'KOR',
    );
    expect(value.P_8B).toBe(-10);
    expect(value.P_11).toBe('-1000.00');
    expect(value.P_9A).toBe('100.00000000');
  });
});

describe('correction_info (account_move.py:260-274)', () => {
  const origin = { name: 'FV/1', invoiceDate: '2026-01-01', ksefNumber: 'KSEF-1' };

  test('non-corrections have none', () => {
    expect(
      buildCorrectionInfo({ invoiceType: 'VAT', ref: null, invoiceDate: '2026-01-23' }),
    ).toBeNull();
    expect(
      buildCorrectionInfo({ invoiceType: 'ZAL', ref: null, invoiceDate: '2026-01-23' }),
    ).toBeNull();
  });

  test('a correction of a known invoice', () => {
    expect(
      buildCorrectionInfo({ invoiceType: 'KOR', ref: 'Fix', invoiceDate: '2026-01-23', origin }),
    ).toEqual({
      PrzyczynaKorekty: 'Fix',
      TypKorekty: '1',
      NrFaKorygowanej: 'FV/1',
      DataWystFaKorygowanej: '2026-01-01',
      NrKSeFFaKorygowanej: 'KSEF-1',
    });
  });

  test('a correction without origin falls back to BRAK and the current date', () => {
    expect(
      buildCorrectionInfo({ invoiceType: 'KOR_ZAL', ref: null, invoiceDate: '2026-01-23' }),
    ).toEqual({
      PrzyczynaKorekty: 'Korekta',
      TypKorekty: '1',
      NrFaKorygowanej: 'BRAK',
      DataWystFaKorygowanej: '2026-01-23',
      NrKSeFFaKorygowanej: null,
    });
  });
});

describe('buildKsefXmlValues (account_move.py:224-297)', () => {
  test('a standard invoice has no special flags', () => {
    const values = buildKsefXmlValues(
      invoice({
        invoiceLines: [line()],
        taxGroupsBySubtotal: {
          a: [{ taxGroupAmountType: 'percent', taxGroupAmount: 23, taxGroupBaseAmount: 100 }],
        },
      }),
    );
    expect(values.invoice_type).toBe('VAT');
    expect(values.special_transactions).toEqual([]);
    expect(values.triangular_transaction).toBe('2');
    expect(values.prefiks_podatnika).toBe(false);
    expect(values.reverse_charge).toBe(false);
    expect(values.tax_summary_vals).toEqual({ '23': { net: '100.00', tax: '23.00' } });
    expect(values.related_invoices).toEqual([]);
    expect(values.correction_info).toEqual({});
  });

  test('EU supply, triangular sale and OSS set the transaction flags', () => {
    const eu = buildKsefXmlValues(invoice({ invoiceLines: [line({ tagNames: ['K_21'] })] }));
    expect(eu.special_transactions).toEqual(['K_21']);
    expect(eu.prefiks_podatnika).toBe(true);

    const triangular = buildKsefXmlValues(
      invoice({ invoiceLines: [line({ tagNames: ['Triangular Sale'] })] }),
    );
    expect(triangular.special_transactions).toEqual(['Triangular Sale']);
    expect(triangular.triangular_transaction).toBe('1');
    expect(triangular.prefiks_podatnika).toBe(true);

    const oss = buildKsefXmlValues(invoice({ invoiceLines: [line({ tagNames: ['OSS_Base'] })] }));
    expect(oss.special_transactions).toEqual(['OSS_Base']);
  });

  test('np II and oo lines switch the reverse charge on', () => {
    expect(
      buildKsefXmlValues(invoice({ invoiceLines: [line({ tagNames: ['K_12'] })] })).reverse_charge,
    ).toBe(true);
    expect(
      buildKsefXmlValues(invoice({ invoiceLines: [line({ tagNames: ['K_31'] })] })).reverse_charge,
    ).toBe(true);
  });

  test('a correction carries its correction info and related advance numbers', () => {
    const values = buildKsefXmlValues(
      invoice({
        moveType: 'out_refund',
        reversedEntryType: 'ZAL',
        reversedEntry: { name: 'FV/1', invoiceDate: '2026-01-01', ksefNumber: null },
        relatedInvoices: ['ZAL/1'],
      }),
    );
    expect(values.invoice_type).toBe('KOR_ZAL');
    expect(values.correction_info).toMatchObject({ NrFaKorygowanej: 'FV/1' });
    expect(values.related_invoices).toEqual(['ZAL/1']);
  });
});

describe('buyer identification (fa3_template.xml:68-85)', () => {
  test('Polish VAT is a NIP', () => {
    expect(
      buyerIdentification({ vat: 'PL1111111111', countryCode: 'PL', specialTransactions: false }),
    ).toEqual({ kind: 'nip', nip: '1111111111' });
  });

  test('a foreign VAT is KodUE only for special transactions, else KodKraju', () => {
    expect(
      buyerIdentification({ vat: 'DE286808614', countryCode: 'DE', specialTransactions: true }),
    ).toEqual({ kind: 'kodUe', kodUe: 'DE', nrVatUe: '286808614' });
    expect(
      buyerIdentification({ vat: 'DE286808614', countryCode: 'DE', specialTransactions: false }),
    ).toEqual({ kind: 'kodKraju', kodKraju: 'DE', nrId: '286808614' });
  });

  test('the country falls back to the partner country and no VAT is BrakID', () => {
    expect(
      buyerIdentification({ vat: '286808614', countryCode: 'DE', specialTransactions: false }),
    ).toEqual({ kind: 'kodKraju', kodKraju: 'DE', nrId: '286808614' });
    expect(
      buyerIdentification({ vat: null, countryCode: 'PL', specialTransactions: false }),
    ).toEqual({
      kind: 'brakId',
    });
  });
});

describe('template values', () => {
  test('KursWalutyZ only for ZAL/KOR_ZAL in a foreign currency (test_l10n_pl_edi.py:585-620)', () => {
    expect(
      advanceExchangeRate({ currencyName: 'EUR', invoiceType: 'ZAL', invoiceCurrencyRate: 2 }),
    ).toBe('0.50000');
    expect(
      advanceExchangeRate({ currencyName: 'EUR', invoiceType: 'KOR_ZAL', invoiceCurrencyRate: 2 }),
    ).toBe('0.50000');
    expect(
      advanceExchangeRate({ currencyName: 'PLN', invoiceType: 'ZAL', invoiceCurrencyRate: 2 }),
    ).toBeNull();
    expect(
      advanceExchangeRate({ currencyName: 'EUR', invoiceType: 'VAT', invoiceCurrencyRate: 2 }),
    ).toBeNull();
    expect(
      advanceExchangeRate({ currencyName: 'EUR', invoiceType: 'ZAL', invoiceCurrencyRate: null }),
    ).toBe('1.00000');
  });

  test('P_6 only when the delivery date differs from the issue date', () => {
    expect(deliveryDateTag('2026-05-04', '2025-05-27')).toBe('2026-05-04');
    expect(deliveryDateTag('2026-05-04', '2026-05-04')).toBeNull();
    expect(deliveryDateTag(null, '2026-05-04')).toBeNull();
  });
});

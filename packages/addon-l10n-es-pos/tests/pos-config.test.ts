import { describe, expect, test } from 'bun:test';

import { isSpanishPos, limitedPartnerRows, posDataFields } from '@odoo/addon-l10n-es-pos';

const JOURNAL = 7n;

describe('isSpanishPos (pos_config.py:19-22)', () => {
  test('a Spanish company with a simplified invoice journal is Spanish', () => {
    expect(isSpanishPos({ companyCountryCode: 'ES', simplifiedInvoiceJournalId: JOURNAL })).toBe(
      true,
    );
  });

  test('without the simplified invoice journal the POS is not Spanish', () => {
    expect(isSpanishPos({ companyCountryCode: 'ES', simplifiedInvoiceJournalId: null })).toBe(
      false,
    );
  });

  test('a non-Spanish company is not Spanish even with the journal', () => {
    expect(isSpanishPos({ companyCountryCode: 'FR', simplifiedInvoiceJournalId: JOURNAL })).toBe(
      false,
    );
    expect(isSpanishPos({ companyCountryCode: null, simplifiedInvoiceJournalId: JOURNAL })).toBe(
      false,
    );
  });
});

describe('limitedPartnerRows (pos_config.py:28-34)', () => {
  test('appends the simplified partner when the loaded rows lack it', () => {
    expect(limitedPartnerRows([[1n], [2n]], 42n)).toEqual([[1n], [2n], [42n]]);
  });

  test('keeps the rows when the single-column tuple is already loaded', () => {
    expect(limitedPartnerRows([[1n], [42n]], 42n)).toEqual([[1n], [42n]]);
  });

  test('a wider row holding the id is not the tuple Odoo compares', () => {
    expect(limitedPartnerRows([[42n, 1n]], 42n)).toEqual([[42n, 1n], [42n]]);
  });

  test('empty rows only get the simplified partner', () => {
    expect(limitedPartnerRows([], 42n)).toEqual([[42n]]);
  });

  test('does not mutate the input rows', () => {
    const rows = [[1n]];
    limitedPartnerRows(rows, 42n);
    expect(rows).toEqual([[1n]]);
  });
});

describe('posDataFields (res_company.py:7-12)', () => {
  test('a Spanish company also loads the address and the simplified limit', () => {
    expect(posDataFields(['name', 'vat'], 'ES')).toEqual([
      'name',
      'vat',
      'street',
      'city',
      'zip',
      'l10n_es_simplified_invoice_limit',
    ]);
  });

  test('any other country keeps the fields unchanged', () => {
    expect(posDataFields(['name', 'vat'], 'FR')).toEqual(['name', 'vat']);
    expect(posDataFields(['name'], null)).toEqual(['name']);
  });

  test('does not mutate the input fields', () => {
    const fields = ['name'];
    posDataFields(fields, 'ES');
    expect(fields).toEqual(['name']);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  FEC_HEADER,
  fecBalanceAmounts,
  fecBaseDomain,
  fecCompanyLegalData,
  fecCurrencyAmount,
  fecDate,
  fecEcritureLib,
  fecExportTypeAfterTestToggle,
  fecFilename,
  fecHeaderRow,
  fecInitialAccountLine,
  fecInitialBalanceMerge,
  fecInitialPartnerLine,
  fecLineAmounts,
  fecLockDatePlan,
  fecMoveLine,
  formatFecAmount,
  formatFecRow,
  removeTrailingNewline,
  sanitizeFecAccountLabel,
  sanitizeFecField,
  sanitizeFecPartnerName,
  type FecMoveLineInput,
} from '@odoo/addon-l10n-fr';

describe('PostgreSQL to_char amount emulation', () => {
  test('vectors captured from PostgreSQL', () => {
    expect(formatFecAmount(3000)).toBe(' 000000000003000,00');
    expect(formatFecAmount(0)).toBe(' 000000000000000,00');
    expect(formatFecAmount(-1000)).toBe('-000000000001000,00');
    expect(formatFecAmount(50.5)).toBe(' 000000000000050,50');
    expect(formatFecAmount(123456789012345.67)).toBe(' 123456789012345,67');
    expect(formatFecAmount(0.005)).toBe(' 000000000000000,01');
    expect(formatFecAmount(0.004)).toBe(' 000000000000000,00');
    expect(formatFecAmount(1234567890123456)).toBe('###############,##');
  });

  test('balance and line Debit/Credit pairs', () => {
    expect(fecBalanceAmounts(3000)).toEqual({
      debit: ' 000000000003000,00',
      credit: '0,00',
    });
    expect(fecBalanceAmounts(-3000)).toEqual({
      debit: '0,00',
      credit: ' 000000000003000,00',
    });
    expect(fecBalanceAmounts(0)).toEqual({ debit: '0,00', credit: '0,00' });
    expect(fecLineAmounts(0, 1000)).toEqual({
      debit: '0,00',
      credit: ' 000000000001000,00',
    });
  });

  test('Montantdevise is empty for null and zero', () => {
    expect(fecCurrencyAmount(null)).toBe('');
    expect(fecCurrencyAmount(0)).toBe('');
    expect(fecCurrencyAmount(-1000)).toBe('-000000000001000,00');
  });
});

describe('CSV rows', () => {
  test('the 18-column header, CRLF-terminated', () => {
    expect(FEC_HEADER).toHaveLength(18);
    expect(fecHeaderRow()).toBe(`${FEC_HEADER.join('|')}\r\n`);
  });

  test('QUOTE_MINIMAL quoting with a pipe delimiter', () => {
    expect(formatFecRow(['INV', 'Sales'])).toBe('INV|Sales\r\n');
    expect(formatFecRow(['a|b'])).toBe('"a|b"\r\n');
    expect(formatFecRow(['a"b'])).toBe('"a""b"\r\n');
    expect(formatFecRow(['a\nb'])).toBe('"a\nb"\r\n');
    expect(formatFecRow([null, undefined, 1])).toBe('||1\r\n');
  });

  test('the last row loses its CRLF only', () => {
    expect(removeTrailingNewline([])).toEqual([]);
    expect(removeTrailingNewline(['a\r\n'])).toEqual(['a']);
    expect(removeTrailingNewline(['a\r\n', 'b\r\n'])).toEqual(['a\r\n', 'b']);
  });

  test('sanitizers keep each SQL expression distinct', () => {
    expect(sanitizeFecField('a|b\tc\nd\re')).toBe('a/b c d e');
    expect(sanitizeFecAccountLabel('a|b\tc\nd')).toBe('a/bc\nd');
    expect(sanitizeFecPartnerName('a|b\tc')).toBe('a/b\tc');
  });

  test('dates are YYYYMMDD', () => {
    expect(fecDate('2020-01-02')).toBe('20200102');
  });
});

describe('export decisions', () => {
  test('the base domain', () => {
    expect(
      fecBaseDomain({ companyIds: [1, 2], exportType: 'official', excludedJournalIds: [3] }),
    ).toEqual([
      ['company_id', 'in', [1, 2]],
      ['balance', '!=', 0],
      ['parent_state', '=', 'posted'],
      ['journal_id', 'not in', [3]],
    ]);
    expect(
      fecBaseDomain({ companyIds: [1], exportType: 'nonofficial', excludedJournalIds: [] }),
    ).toEqual([
      ['company_id', 'in', [1]],
      ['balance', '!=', 0],
    ]);
  });

  test('unchecking the test file resets the export type', () => {
    expect(fecExportTypeAfterTestToggle('nonofficial', true)).toBe('nonofficial');
    expect(fecExportTypeAfterTestToggle('nonofficial', false)).toBe('official');
    expect(fecExportTypeAfterTestToggle('official', true)).toBe('official');
  });

  test('company legal data', () => {
    const fr = { hasVat: true, isDomTom: false, countryCode: 'FR', vat: 'FR23334175221' };
    expect(fecCompanyLegalData(fr)).toBe('334175221');
    expect(fecCompanyLegalData({ ...fr, hasVat: false })).toBe('');
    expect(fecCompanyLegalData({ ...fr, isDomTom: true })).toBe('');
    expect(fecCompanyLegalData({ ...fr, vat: 'FR99123456789' })).toBe('FR99123456789');
    expect(fecCompanyLegalData({ ...fr, countryCode: 'BE' })).toBe('FR23334175221');
    expect(fecCompanyLegalData({ ...fr, vat: null })).toBe('');
  });

  test('filename and lock date', () => {
    expect(
      fecFilename({ companyLegalData: '334175221', dateTo: '2020-12-31', exportType: 'official' }),
    ).toBe('334175221FEC20201231.txt');
    expect(
      fecFilename({ companyLegalData: '', dateTo: '2020-06-30', exportType: 'nonofficial' }),
    ).toBe('FEC20200630-NONOFFICIAL.txt');
    expect(
      fecLockDatePlan({ testFile: true, currentLockDate: null, dateTo: '2020-12-31' }),
    ).toBeNull();
    expect(fecLockDatePlan({ testFile: false, currentLockDate: null, dateTo: '2020-12-31' })).toBe(
      '2020-12-31',
    );
    expect(
      fecLockDatePlan({ testFile: false, currentLockDate: '2020-06-30', dateTo: '2020-12-31' }),
    ).toBe('2020-12-31');
    expect(
      fecLockDatePlan({ testFile: false, currentLockDate: '2020-12-31', dateTo: '2020-12-31' }),
    ).toBeNull();
  });

  test('unaffected earnings merge skips a zero net', () => {
    expect(
      fecInitialBalanceMerge({ accountAmount: 100, unaffectedEarningsAmount: -100 }),
    ).toBeNull();
    expect(fecInitialBalanceMerge({ accountAmount: 100, unaffectedEarningsAmount: 200 })).toEqual({
      debit: ' 000000000000300,00',
      credit: '0,00',
    });
    expect(fecInitialBalanceMerge({ accountAmount: -100, unaffectedEarningsAmount: -200 })).toEqual(
      {
        debit: '0,00',
        credit: ' 000000000000300,00',
      },
    );
  });
});

describe('row builders', () => {
  test('initial balance line for an ordinary account', () => {
    const row = fecInitialAccountLine({
      dateFrom: '2020-01-01',
      accountCode: '999999',
      accountName: 'Profit or Loss Appropriation',
      balance: -3000,
    });
    expect(formatFecRow(row)).toBe(
      'OUV|Balance initiale|OUVERTURE/2020|20200101|999999|Profit or Loss Appropriation|||-|20200101|Balance initiale|0,00| 000000000003000,00|||20200101||\r\n',
    );
  });

  test('initial balance line for a receivable/payable account', () => {
    const row = fecInitialPartnerLine({
      dateFrom: '2020-01-01',
      accountCode: '121000',
      accountName: 'Accounts Receivable',
      balance: -3000,
      partnerId: 7,
      partnerRef: null,
      partnerName: 'partner_a',
    });
    expect(formatFecRow(row)).toBe(
      'OUV|Balance initiale|OUVERTURE/2020|20200101|121000|Accounts Receivable|7|partner_a|-|20200101|Balance initiale|0,00| 000000000003000,00|||20200101||\r\n',
    );
  });

  const moveLine = (overrides: Partial<FecMoveLineInput>): FecMoveLineInput => ({
    journalCode: 'INV',
    journalName: 'Sales',
    moveName: 'INV/2020/00001',
    moveDate: '2020-01-01',
    accountCode: '400000',
    accountName: 'Product Sales',
    accountType: 'income',
    partnerId: null,
    partnerRef: null,
    partnerName: null,
    moveRef: null,
    invoiceDate: null,
    lineName: 'test line',
    debit: 0,
    credit: 1000,
    fullReconcileId: null,
    fullReconcileCreateDate: null,
    amountCurrency: -1000,
    currencyName: 'USD',
    ...overrides,
  });

  test('the Odoo sale line vector', () => {
    expect(formatFecRow(fecMoveLine(moveLine({})))).toBe(
      'INV|Sales|INV/2020/00001|20200101|400000|Product Sales|||-|20200101|test line|0,00| 000000000001000,00|||20200101|-000000000001000,00|USD\r\n',
    );
  });

  test('the Odoo receivable line vector with the label fallback', () => {
    const row = fecMoveLine(
      moveLine({
        accountCode: '121000',
        accountName: 'Accounts Receivable',
        accountType: 'asset_receivable',
        partnerId: 7,
        partnerName: 'partner_a',
        lineName: '',
        debit: 3000,
        credit: 0,
        amountCurrency: 3000,
      }),
    );
    expect(formatFecRow(row)).toBe(
      'INV|Sales|INV/2020/00001|20200101|121000|Accounts Receivable|7|partner_a|-|20200101|partner_a - INV/2020/00001| 000000000003000,00|0,00|||20200101| 000000000003000,00|USD\r\n',
    );
  });

  test('EcritureLib branches', () => {
    expect(
      fecEcritureLib({
        lineName: ' note ',
        accountType: 'income',
        partnerName: null,
        moveRef: null,
        moveName: 'M',
      }),
      // The SQL branch checks the trimmed name but writes the untrimmed one.
    ).toBe(' note ');
    expect(
      fecEcritureLib({
        lineName: '  ',
        accountType: 'asset_receivable',
        partnerName: 'P',
        moveRef: 'R',
        moveName: 'M',
      }),
    ).toBe('P - R');
    expect(
      fecEcritureLib({
        lineName: null,
        accountType: 'asset_receivable',
        partnerName: '',
        moveRef: '',
        moveName: 'M',
      }),
    ).toBe('M');
    expect(
      fecEcritureLib({
        lineName: null,
        accountType: 'income',
        partnerName: null,
        moveRef: 'R',
        moveName: 'M',
      }),
    ).toBe('R');
  });
});

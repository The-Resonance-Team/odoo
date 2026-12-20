import { describe, expect, test } from 'bun:test';

import {
  bgAccountingDateSource,
  bgDefaultCurrencyRateDate,
  bgInvoiceCurrencyRateDate,
  bgTaxableSupplyDatePlaceholder,
  computeBgMoveDate,
  computeBgPostingDate,
  showBgTaxableSupplyDate,
} from '@odoo/addon-l10n-bg';

const BG = 'BG';

describe('BG taxable supply date (l10n_bg/models/account_move.py)', () => {
  test('show_taxable_supply_date follows the BG filter', () => {
    const base = {
      countryCode: BG,
      moveType: 'out_invoice',
      state: 'draft',
      taxableSupplyDate: null,
    };
    expect(showBgTaxableSupplyDate(base)).toBe(true);
    expect(showBgTaxableSupplyDate({ ...base, moveType: 'entry' })).toBe(false);
    expect(showBgTaxableSupplyDate({ ...base, state: 'posted' })).toBe(false);
    expect(
      showBgTaxableSupplyDate({ ...base, state: 'posted', taxableSupplyDate: '2025-05-15' }),
    ).toBe(true);
    expect(showBgTaxableSupplyDate({ ...base, countryCode: 'VN' })).toBe(false);
    expect(showBgTaxableSupplyDate({ ...base, moveType: 'in_invoice' })).toBe(true);
  });

  test('the placeholder is Invoice Date only for BG', () => {
    expect(bgTaxableSupplyDatePlaceholder(BG)).toBe('Invoice Date');
    expect(bgTaxableSupplyDatePlaceholder('VN')).toBe('');
    expect(bgTaxableSupplyDatePlaceholder(null)).toBe('');
  });

  test('the accounting date source prefers the BG taxable supply date', () => {
    expect(
      bgAccountingDateSource({
        countryCode: BG,
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
      }),
    ).toBe('2025-03-20');
    expect(
      bgAccountingDateSource({
        countryCode: 'VN',
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
      }),
    ).toBe('2025-05-05');
    expect(
      bgAccountingDateSource({
        countryCode: BG,
        taxableSupplyDate: null,
        invoiceDate: null,
        date: '2025-01-31',
      }),
    ).toBe('2025-01-31');
    expect(
      bgAccountingDateSource({
        countryCode: BG,
        taxableSupplyDate: null,
        invoiceDate: null,
        date: null,
      }),
    ).toBeNull();
  });

  test('the currency rate dates prefer the BG taxable supply date', () => {
    const context = { countryCode: BG, taxableSupplyDate: '2026-06-01' };
    expect(bgInvoiceCurrencyRateDate({ ...context, invoiceDate: null, today: '2026-06-02' })).toBe(
      '2026-06-01',
    );
    expect(
      bgInvoiceCurrencyRateDate({
        countryCode: BG,
        taxableSupplyDate: null,
        invoiceDate: '2026-06-02',
        today: '2026-06-03',
      }),
    ).toBe('2026-06-02');
    expect(
      bgInvoiceCurrencyRateDate({
        countryCode: BG,
        taxableSupplyDate: null,
        invoiceDate: null,
        today: '2026-06-03',
      }),
    ).toBe('2026-06-03');
    expect(
      bgDefaultCurrencyRateDate({ ...context, invoiceDate: null, createDate: '2026-06-02' }),
    ).toBe('2026-06-01');
    expect(
      bgDefaultCurrencyRateDate({
        countryCode: BG,
        taxableSupplyDate: null,
        invoiceDate: null,
        createDate: '2026-06-02',
      }),
    ).toBe('2026-06-02');
  });

  // Mirrors l10n_bg/tests/test_taxable_supply_date_with_lock_dates.py:
  // today frozen at 2025-06-23, purchase lock 2025-04-30, tax lock 2025-03-31,
  // two posted 2025 invoices in setUp give the sequence a yearly reset.
  const lockDates = { taxLockDate: '2025-03-31', purchaseLockDate: '2025-04-30' };
  const today = '2025-06-23';
  const highestName = 'INV/2025/00001';
  const cases = [
    {
      invoiceDate: '2025-05-05',
      taxableSupplyDate: '2025-03-20',
      expectedDate: '2025-03-20',
      expectedPostedDate: '2025-06-23',
      expectedBanner: true,
    },
    {
      invoiceDate: '2025-03-03',
      taxableSupplyDate: '2025-03-20',
      expectedDate: '2025-03-20',
      expectedPostedDate: '2025-06-23',
      expectedBanner: true,
    },
    {
      invoiceDate: '2025-05-05',
      taxableSupplyDate: '2025-05-15',
      expectedDate: '2025-05-15',
      expectedPostedDate: '2025-05-15',
      expectedBanner: false,
    },
    {
      invoiceDate: '2025-03-03',
      taxableSupplyDate: '2025-05-15',
      expectedDate: '2025-05-15',
      expectedPostedDate: '2025-05-15',
      expectedBanner: false,
    },
  ] as const;

  for (const moveType of ['out_invoice', 'out_refund']) {
    for (const scenario of cases) {
      test(`${moveType} invoice ${scenario.invoiceDate} taxable ${scenario.taxableSupplyDate}`, () => {
        const input = {
          countryCode: BG,
          taxableSupplyDate: scenario.taxableSupplyDate,
          invoiceDate: scenario.invoiceDate,
          date: null,
          moveType,
          state: 'draft',
          hasTax: true,
          today,
          journalType: 'sale',
          highestName,
          lockDates,
        };
        const date = computeBgMoveDate(input);
        expect(date).toBe(scenario.expectedDate);
        const posted = computeBgPostingDate({ ...input, currentDate: date });
        expect(posted.date).toBe(scenario.expectedPostedDate);
        expect(posted.lockDateMessage).toBe(scenario.expectedBanner);
        // After posting the new date no longer violates a lock: banner gone.
        expect(computeBgPostingDate({ ...input, currentDate: posted.date }).lockDateMessage).toBe(
          false,
        );
      });
    }
  }
});

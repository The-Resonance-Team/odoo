import { describe, expect, test } from 'bun:test';

import { companyLatePaymentPenaltiesRates } from '@odoo/addon-l10n-fr-pdp-penalty-rate';

describe('companyLatePaymentPenaltiesRates', () => {
  // Transcribed from res_company.py:38-43.
  test('uses the manual rate for every period when automatic is off', () => {
    const rates = companyLatePaymentPenaltiesRates({
      automatic: false,
      ediMode: 'test',
      manualRate: 12.4,
      periodStarts: ['2026-01-01', '2026-07-01'],
      getRates: () => {
        throw new Error('must not query the cache');
      },
    });
    expect(rates).toEqual({ '2026-01-01': 12.4, '2026-07-01': 12.4 });
  });

  test('uses the manual rate in demo EDI mode', () => {
    const rates = companyLatePaymentPenaltiesRates({
      automatic: true,
      ediMode: 'demo',
      manualRate: 10,
      periodStarts: ['2026-07-01'],
      getRates: () => {
        throw new Error('must not query the cache');
      },
    });
    expect(rates).toEqual({ '2026-07-01': 10 });
  });

  test('queries the cache when automatic updates are enabled', () => {
    const requested: string[][] = [];
    const rates = companyLatePaymentPenaltiesRates({
      automatic: true,
      ediMode: 'test',
      manualRate: 10,
      periodStarts: new Set(['2026-07-01']),
      getRates: (periodStarts) => {
        requested.push([...periodStarts]);
        return { '2026-07-01': 12.4 };
      },
    });
    expect(requested).toEqual([['2026-07-01']]);
    expect(rates).toEqual({ '2026-07-01': 12.4 });
  });
});

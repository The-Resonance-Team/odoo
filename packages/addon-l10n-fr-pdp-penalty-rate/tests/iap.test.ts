import { describe, expect, test } from 'bun:test';

import {
  LatePaymentPenaltyRatesError,
  buildRatesRequestParams,
  fetchRates,
  latePaymentPenaltyRatesUrl,
  missingPeriods,
  parseRatesResponse,
  resolveRates,
} from '@odoo/addon-l10n-fr-pdp-penalty-rate';

const SERVER_URL = 'https://pdp.test.odoo.com';

describe('latePaymentPenaltyRatesUrl', () => {
  // Transcribed from the mocked IAP URL in
  // tests/test_late_payment_penalties.py:153-156.
  test('appends the PDP rates path', () => {
    expect(latePaymentPenaltyRatesUrl(SERVER_URL)).toBe(
      'https://pdp.test.odoo.com/api/pdp/1/late_payment_penalty_rates',
    );
  });
});

describe('buildRatesRequestParams', () => {
  test('serializes period starts as ISO dates', () => {
    expect(buildRatesRequestParams(['2026-01-01', '2026-07-01'])).toEqual({
      period_starts: ['2026-01-01', '2026-07-01'],
    });
  });
});

describe('parseRatesResponse', () => {
  test('converts period strings and rates', () => {
    expect(
      parseRatesResponse(
        [{ period_start: '2026-07-01', late_payment_penalty_rate: '12.4' }],
        ['2026-07-01'],
      ),
    ).toEqual({ '2026-07-01': 12.4 });
  });

  test('duplicate periods keep the last value', () => {
    expect(
      parseRatesResponse(
        [
          { period_start: '2026-07-01', late_payment_penalty_rate: 12.4 },
          { period_start: '2026-07-01', late_payment_penalty_rate: 13 },
        ],
        ['2026-07-01'],
      ),
    ).toEqual({ '2026-07-01': 13 });
  });

  test('rejects a response that does not match the requested periods', () => {
    // Transcribed from test_invalid_iap_response_is_ignored
    // (tests/test_late_payment_penalties.py:320-335) and
    // late_payment_penalty_rate.py:76-77.
    expect(() => parseRatesResponse([], ['2026-07-01'])).toThrow(
      'The IAP response does not match the requested periods.',
    );
    expect(() =>
      parseRatesResponse(
        [{ period_start: '2026-07-01', late_payment_penalty_rate: 12.4 }],
        ['2026-01-01'],
      ),
    ).toThrow(LatePaymentPenaltyRatesError);
    expect(() =>
      parseRatesResponse(
        [
          { period_start: '2026-07-01', late_payment_penalty_rate: 12.4 },
          { period_start: '2026-01-01', late_payment_penalty_rate: 12.15 },
        ],
        ['2026-07-01'],
      ),
    ).toThrow(LatePaymentPenaltyRatesError);
  });

  test('rejects an invalid period or rate', () => {
    expect(() =>
      parseRatesResponse(
        [{ period_start: 'nope', late_payment_penalty_rate: 12.4 }],
        ['2026-07-01'],
      ),
    ).toThrow();
    expect(() =>
      parseRatesResponse(
        [{ period_start: '2026-07-01', late_payment_penalty_rate: '' }],
        ['2026-07-01'],
      ),
    ).toThrow();
  });
});

describe('missingPeriods', () => {
  test('returns the sorted requested periods absent from the cache', () => {
    expect(
      missingPeriods(['2026-07-01', '2026-01-01', '2026-07-01'], {
        '2026-07-01': 12.4,
      }),
    ).toEqual(['2026-01-01']);
  });

  test('returns nothing when every period is cached', () => {
    expect(missingPeriods(['2026-07-01'], { '2026-07-01': 12.4 })).toEqual([]);
  });
});

describe('resolveRates', () => {
  test('does not fetch when the cache is complete', () => {
    let calls = 0;
    const rates = resolveRates(['2026-07-01'], { '2026-07-01': 12.4 }, () => {
      calls += 1;
      return {};
    });
    expect(rates).toEqual({ '2026-07-01': 12.4 });
    expect(calls).toBe(0);
  });

  test('fetches the missing periods once and merges a non-empty answer', () => {
    const requested: string[][] = [];
    const rates = resolveRates(['2026-07-01', '2026-01-01'], { '2026-07-01': 12.4 }, (missing) => {
      requested.push([...missing]);
      return { '2026-01-01': 12.15 };
    });
    expect(requested).toEqual([['2026-01-01']]);
    expect(rates).toEqual({ '2026-01-01': 12.15, '2026-07-01': 12.4 });
  });

  test('an empty fetch result leaves the cache untouched', () => {
    const rates = resolveRates(['2026-07-01'], {}, () => ({}));
    expect(rates).toEqual({});
  });
});

describe('fetchRates', () => {
  test('calls the PDP endpoint with the period parameters', () => {
    const calls: unknown[] = [];
    const rates = fetchRates({
      serverUrl: SERVER_URL,
      periodStarts: ['2026-07-01'],
      rpc: (url, params) => {
        calls.push([url, params]);
        return [{ period_start: '2026-07-01', late_payment_penalty_rate: 12.4 }];
      },
    });
    expect(calls).toEqual([
      [
        'https://pdp.test.odoo.com/api/pdp/1/late_payment_penalty_rates',
        { period_starts: ['2026-07-01'] },
      ],
    ]);
    expect(rates).toEqual({ '2026-07-01': 12.4 });
  });

  test('swallows transport errors and reports them', () => {
    // Transcribed from test_iap_failure_keeps_rate_and_retries_on_next_invoice
    // (tests/test_late_payment_penalties.py:269-318).
    const error = new Error('IAP unavailable');
    const reported: unknown[] = [];
    const rates = fetchRates({
      serverUrl: SERVER_URL,
      periodStarts: ['2026-07-01'],
      rpc: () => {
        throw error;
      },
      onError: (caught) => reported.push(caught),
    });
    expect(rates).toEqual({});
    expect(reported).toEqual([error]);
  });

  test('an invalid response is ignored', () => {
    const reported: unknown[] = [];
    const rates = fetchRates({
      serverUrl: SERVER_URL,
      periodStarts: ['2026-07-01'],
      rpc: () => [],
      onError: (caught) => reported.push(caught),
    });
    expect(rates).toEqual({});
    expect(reported).toHaveLength(1);
  });
});

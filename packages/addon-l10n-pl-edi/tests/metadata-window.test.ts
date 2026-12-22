import { describe, expect, test } from 'bun:test';

import {
  KSEF_METADATA_START,
  addDays,
  addMonths,
  collectInvoiceMetadata,
  downloadRetryDecision,
  formatOdooDatetime,
  metadataQuery,
  newBillNumbers,
  type MetadataPage,
} from '@odoo/addon-l10n-pl-edi';

// account_move.py:782-863; expected values from test_l10n_pl_edi.py:1090-1230.

describe('datetime helpers', () => {
  test('Odoo datetime format is naive ISO without milliseconds', () => {
    expect(formatOdooDatetime(new Date('2026-01-23T10:11:12.345Z'))).toBe('2026-01-23T10:11:12');
    expect(formatOdooDatetime(new Date('2025-10-02T00:00:00Z'))).toBe('2025-10-02T00:00:00');
  });

  test('relativedelta arithmetic keeps the time and clamps the day', () => {
    expect(addDays(new Date('2026-01-23T00:00:00Z'), 1).toISOString()).toBe(
      '2026-01-24T00:00:00.000Z',
    );
    expect(addMonths(new Date('2025-08-23T00:00:00Z'), 2).toISOString()).toBe(
      '2025-10-23T00:00:00.000Z',
    );
    expect(addMonths(new Date('2026-01-31T05:00:00Z'), 1).toISOString()).toBe(
      '2026-02-28T05:00:00.000Z',
    );
    expect(addMonths(new Date('2026-03-31T00:00:00Z'), -1).toISOString()).toBe(
      '2026-02-28T00:00:00.000Z',
    );
    expect(addMonths(new Date('2026-11-30T00:00:00Z'), 3).toISOString()).toBe(
      '2027-02-28T00:00:00.000Z',
    );
  });

  test('the query criteria shape (account_move.py:812-820)', () => {
    expect(
      metadataQuery(new Date('2026-02-02T00:00:00Z'), new Date('2026-04-02T00:00:00Z')),
    ).toEqual({
      subjectType: 'Subject2',
      dateRange: { from: '2026-02-02T00:00:00', to: '2026-04-02T00:00:00', dateType: 'Invoicing' },
    });
  });
});

describe('KSeF error decisions (account_move.py:782-788)', () => {
  test('without a retry delay the message is raised', () => {
    expect(downloadRetryDecision({ message: 'Too Many Requests' })).toEqual({
      kind: 'raise',
      message: 'Too Many Requests',
    });
  });

  test('with a retry delay the run is rescheduled', () => {
    expect(downloadRetryDecision({ retry_after: 120, message: 'Too Many Requests' })).toEqual({
      kind: 'reschedule',
      retryAfter: 120,
      message: 'Too Many Requests',
    });
  });
});

interface QueryCall {
  from: string;
  to: string;
  offset: number;
}

function walk(
  lastProcessed: string | null,
  now: string,
  pages: {
    dateFrom: string;
    dateTo: string;
    offset: number;
    hasMore: boolean;
    numbers: string[];
  }[],
): { calls: QueryCall[]; numbers: string[] } {
  const expected = [...pages];
  const calls: QueryCall[] = [];
  const result = collectInvoiceMetadata({
    lastProcessedInvoiceDate: lastProcessed ? new Date(lastProcessed) : null,
    now: new Date(now),
    query: (query, _pageSize, offset) => {
      calls.push({ from: query.dateRange.from, to: query.dateRange.to, offset });
      const page = expected.shift();
      if (!page) {
        throw new Error('unexpected query');
      }
      if (
        page.dateFrom !== query.dateRange.from ||
        page.dateTo !== query.dateRange.to ||
        page.offset !== offset
      ) {
        throw new Error(`unexpected query ${JSON.stringify({ query, offset })}`);
      }
      const response: MetadataPage = {
        hasMore: page.hasMore,
        invoices: page.numbers.map((number) => ({ ksefNumber: number })),
      };
      return response;
    },
  });
  expect(expected).toHaveLength(0);
  return { calls, numbers: [...result.invoiceNumbers] };
}

describe('_fetch_bills_metadata (account_move.py:790-855)', () => {
  test('a bill far in the past slides the two-month window (test:1090-1145)', () => {
    // last bill 2025-08-23, today 2026-01-23: three windows up to tomorrow.
    const { calls } = walk('2025-08-23T00:00:00Z', '2026-01-23T00:00:00Z', [
      {
        dateFrom: '2025-08-23T00:00:00',
        dateTo: '2025-10-23T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
      {
        dateFrom: '2025-10-23T00:00:00',
        dateTo: '2025-12-23T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
      {
        dateFrom: '2025-12-23T00:00:00',
        dateTo: '2026-01-24T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: ['KSEF-NEW-BILL-001'],
      },
    ]);
    expect(calls).toHaveLength(3);
  });

  test('all windows and pages are fetched, deduplicated, even after an imported bill (test:1175-1230)', () => {
    const { calls, numbers } = walk('2025-10-02T00:00:00Z', '2026-09-03T00:00:00Z', [
      {
        dateFrom: '2025-10-02T00:00:00',
        dateTo: '2025-12-02T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
      {
        dateFrom: '2025-12-02T00:00:00',
        dateTo: '2026-02-02T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
      {
        dateFrom: '2026-02-02T00:00:00',
        dateTo: '2026-04-02T00:00:00',
        offset: 0,
        hasMore: true,
        numbers: ['KSEF-OLD-BILL'],
      },
      {
        dateFrom: '2026-02-02T00:00:00',
        dateTo: '2026-04-02T00:00:00',
        offset: 1,
        hasMore: false,
        numbers: ['KSEF-BOUNDARY-BILL'],
      },
      {
        dateFrom: '2026-04-02T00:00:00',
        dateTo: '2026-06-02T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: ['KSEF-BOUNDARY-BILL', 'KSEF-SPRING-BILL'],
      },
      {
        dateFrom: '2026-06-02T00:00:00',
        dateTo: '2026-08-02T00:00:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
      {
        dateFrom: '2026-08-02T00:00:00',
        dateTo: '2026-09-04T00:00:00',
        offset: 0,
        hasMore: true,
        numbers: ['KSEF-SUMMER-BILL'],
      },
      {
        dateFrom: '2026-08-02T00:00:00',
        dateTo: '2026-09-04T00:00:00',
        offset: 1,
        hasMore: false,
        numbers: ['KSEF-NEWEST-BILL'],
      },
    ]);
    expect(calls).toHaveLength(8);
    expect(numbers).toEqual([
      'KSEF-OLD-BILL',
      'KSEF-BOUNDARY-BILL',
      'KSEF-SPRING-BILL',
      'KSEF-SUMMER-BILL',
      'KSEF-NEWEST-BILL',
    ]);
    expect(newBillNumbers(numbers, ['KSEF-OLD-BILL'])).toEqual([
      'KSEF-BOUNDARY-BILL',
      'KSEF-SPRING-BILL',
      'KSEF-SUMMER-BILL',
      'KSEF-NEWEST-BILL',
    ]);
  });

  test('without any bill the walk starts at the KSeF obligation date', () => {
    expect(KSEF_METADATA_START.toISOString()).toBe('2026-01-31T00:00:00.000Z');
    const { calls } = walk(null, '2026-03-05T12:30:00Z', [
      {
        dateFrom: '2026-01-31T00:00:00',
        dateTo: '2026-03-06T12:30:00',
        offset: 0,
        hasMore: false,
        numbers: [],
      },
    ]);
    // one window, from the start date to tomorrow (the window end is clamped)
    expect(calls).toEqual([{ from: '2026-01-31T00:00:00', to: '2026-03-06T12:30:00', offset: 0 }]);
  });

  test('a rate limit keeps the progress and is returned', () => {
    const result = collectInvoiceMetadata({
      lastProcessedInvoiceDate: null,
      now: new Date('2026-03-01T00:00:00Z'),
      query: () => ({
        hasMore: false,
        invoices: [],
        error: { retry_after: 120, message: 'Too Many Requests' },
      }),
    });
    expect(result.blockingError).toEqual({
      kind: 'reschedule',
      retryAfter: 120,
      message: 'Too Many Requests',
    });
    expect(result.invoiceNumbers).toEqual([]);
  });

  test('an error without a delay throws the KSeF message', () => {
    expect(() =>
      collectInvoiceMetadata({
        lastProcessedInvoiceDate: null,
        now: new Date('2026-03-01T00:00:00Z'),
        query: () => ({ hasMore: false, invoices: [], error: { message: 'Unauthorized' } }),
      }),
    ).toThrow('Unauthorized');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  batchDateExpiry,
  batchError,
  batchIsExpired,
  batchKind,
  batchPackage,
  shouldGcBatch,
  stateByCode,
  stateFromContent,
} from '../index';
import { part, utc } from './helpers';

describe('batchError (_compute_error)', () => {
  test('is empty while KSeF is working', () => {
    expect(batchError(null)).toBeNull();
    expect(batchError({ status: { code: 100 } })).toBeNull();
    expect(
      batchError({
        status: { code: 200, description: 'Eksport zakonczony' },
        package: { invoiceCount: 3 },
      }),
    ).toBeNull();
  });

  test('joins the code, description and details of an error', () => {
    expect(
      batchError({
        status: { code: 415, description: 'Blad odszyfrowania', details: ['Bad key'] },
      }),
    ).toBe('415: Blad odszyfrowania\nBad key');
    expect(batchError({ status: { code: 415 } })).toBe('415');
  });
});

describe('batchKind (_get_kind)', () => {
  const now = utc('2026-11-10T12:00:00Z');

  test('a window ending the day before creation is historic', () => {
    expect(batchKind(utc('2026-11-08T12:00:00Z'), now)).toBe('historic');
  });

  test('a window ending at creation time is today', () => {
    expect(batchKind(now, now)).toBe('today');
    expect(batchKind(null, now)).toBe('today');
  });

  test('exactly 24 hours before creation is already historic', () => {
    expect(batchKind(utc('2026-11-09T12:00:00Z'), now)).toBe('historic');
  });
});

describe('batchPackage', () => {
  test('reads the package, or an empty object', () => {
    expect(batchPackage(null)).toEqual({});
    expect(batchPackage({ package: { invoiceCount: 2 } })).toEqual({ invoiceCount: 2 });
  });
});

describe('stateFromContent (_compute_state)', () => {
  const ready = { status: { code: 200 }, packageExpirationDate: '2026-11-12T12:00:00+00:00' };
  const expired = { status: { code: 200 }, packageExpirationDate: '2026-11-09T12:00:00+00:00' };
  const now = utc('2026-11-10T12:00:00Z');
  const isExpired = (content: typeof ready, retryCount = 0): boolean =>
    batchIsExpired(batchDateExpiry(content), retryCount, now);

  test('matches the Odoo test_state_field matrix', () => {
    const cases: [string, Parameters<typeof stateFromContent>[0], string][] = [
      ['requested', { content: null, retryCount: 0, parts: [], isExpired: false }, 'requested'],
      [
        'rejected',
        { content: { status: { code: 415 } }, retryCount: 0, parts: [], isExpired: false },
        'failed',
      ],
      [
        'odoo error',
        { content: { status: { code: 999 } }, retryCount: 0, parts: [], isExpired: false },
        'failed',
      ],
      [
        'too many retries',
        { content: null, retryCount: 10, parts: [], isExpired: false },
        'failed',
      ],
      [
        'expired missing part',
        { content: expired, retryCount: 0, parts: [part()], isExpired: isExpired(expired) },
        'failed',
      ],
      [
        'downloading',
        {
          content: ready,
          retryCount: 0,
          parts: [part(), part({ partNumber: 2 })],
          isExpired: isExpired(ready),
        },
        'downloading',
      ],
      [
        'downloaded',
        {
          content: ready,
          retryCount: 0,
          parts: [part({ decrypted: true })],
          isExpired: isExpired(ready),
        },
        'downloaded',
      ],
      [
        'expired but downloaded',
        {
          content: expired,
          retryCount: 0,
          parts: [part({ decrypted: true })],
          isExpired: isExpired(expired),
        },
        'downloaded',
      ],
      [
        'done without parts',
        { content: ready, retryCount: 0, parts: [], isExpired: false },
        'done',
      ],
      [
        'empty export',
        {
          content: { status: { code: 200 }, package: { invoiceCount: 0 } },
          retryCount: 0,
          parts: [],
          isExpired: false,
        },
        'done',
      ],
    ];
    for (const [label, input, expected] of cases) {
      expect(stateFromContent(input), label).toBe(expected as never);
    }
  });

  test('420 after the high water mark is done, whatever the parts', () => {
    expect(stateByCode({ code: 420, retryCount: 0, parts: [part()], isExpired: true })).toBe(
      'done',
    );
  });

  test('a missing code reads as 100', () => {
    expect(
      stateFromContent({ content: { status: {} }, retryCount: 0, parts: [], isExpired: false }),
    ).toBe('requested');
  });
});

describe('batchDateExpiry and batchIsExpired', () => {
  const now = utc('2026-11-10T12:00:00Z');

  test('parses the package expiration in UTC', () => {
    expect(batchDateExpiry({ packageExpirationDate: '2026-11-12T14:00:00+01:00' })).toEqual(
      utc('2026-11-12T13:00:00Z'),
    );
    expect(batchDateExpiry(null)).toBeNull();
  });

  test('expires on the package date or after the last retry', () => {
    expect(batchIsExpired(utc('2026-11-12T13:00:00Z'), 0, now)).toBe(false);
    expect(batchIsExpired(utc('2026-11-09T12:00:00Z'), 0, now)).toBe(true);
    expect(batchIsExpired(null, 9, now)).toBe(false);
    expect(batchIsExpired(null, 10, now)).toBe(true);
  });
});

describe('shouldGcBatch (_gc_batch_downloads)', () => {
  const now = utc('2026-11-10T12:00:00Z');

  test('deletes done or failed batches older than 30 days', () => {
    expect(shouldGcBatch(new Date(now.getTime() - 31 * 86_400_000), 'done', now)).toBe(true);
    expect(shouldGcBatch(new Date(now.getTime() - 31 * 86_400_000), 'failed', now)).toBe(true);
  });

  test('keeps recent ones and unfinished ones', () => {
    expect(shouldGcBatch(new Date(now.getTime() - 29 * 86_400_000), 'done', now)).toBe(false);
    expect(shouldGcBatch(new Date(now.getTime() - 31 * 86_400_000), 'requested', now)).toBe(false);
    expect(shouldGcBatch(new Date(now.getTime() - 30 * 86_400_000), 'done', now)).toBe(false);
  });
});

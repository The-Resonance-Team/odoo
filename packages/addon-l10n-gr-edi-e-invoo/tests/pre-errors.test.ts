import { describe, expect, test } from 'bun:test';

import {
  getPreErrorString,
  greeceToday,
  invalidIssueDateError,
  planTrySend,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

describe('greeceToday', () => {
  test('uses the Athens date at the UTC day boundary', () => {
    // 21:59 UTC is still January 1 in Athens (UTC+2 in winter).
    expect(greeceToday(new Date('2024-01-01T21:59:00Z'))).toBe('2024-01-01');
    // 22:01 UTC is January 2 in Athens.
    expect(greeceToday(new Date('2024-01-01T22:01:00Z'))).toBe('2024-01-02');
  });

  test('follows summer time', () => {
    // UTC+3 in July: 21:30 UTC is already the next day.
    expect(greeceToday(new Date('2024-07-01T21:30:00Z'))).toBe('2024-07-02');
    expect(greeceToday(new Date('2024-07-01T20:30:00Z'))).toBe('2024-07-01');
  });
});

describe('invalidIssueDateError', () => {
  const base = {
    isSale: true,
    state: false as const,
    date: '2024-01-01',
    greeceToday: '2024-01-02',
  };

  test('reports a sale invoice dated before Greece today', () => {
    expect(invalidIssueDateError(base)).toEqual({
      key: 'l10n_gr_edi_invalid_issue_date',
      entry: {
        message:
          'The accounting date must be 2024-01-02, the current date in Greece, to issue this invoice electronically.',
      },
    });
  });

  test('accepts the current date, pending documents and purchases', () => {
    expect(invalidIssueDateError({ ...base, date: '2024-01-02' })).toBeNull();
    expect(invalidIssueDateError({ ...base, state: 'invoice_pending' })).toBeNull();
    expect(invalidIssueDateError({ ...base, isSale: false })).toBeNull();
  });
});

describe('getPreErrorString', () => {
  test('joins messages in insertion order', () => {
    expect(getPreErrorString({ first: { message: 'one' }, second: { message: 'two' } })).toBe(
      'one\ntwo',
    );
  });
});

describe('planTrySend', () => {
  test('splits enabled moves into error documents and sends', () => {
    expect(
      planTrySend([
        { enabled: true, preErrors: { e: { message: 'bad' } } },
        { enabled: false, preErrors: {} },
        { enabled: true, preErrors: {} },
        { enabled: true, preErrors: { a: { message: 'm1' }, b: { message: 'm2' } } },
      ]),
    ).toEqual({
      errorDocuments: [
        { index: 0, message: 'bad' },
        { index: 3, message: 'm1\nm2' },
      ],
      validIndexes: [2],
    });
  });
});

import { describe, expect, test } from 'bun:test';

import {
  isSaCompany,
  MISSING_COUNTRY_ERROR,
  openUiCountryError,
  zatcaRefundReasons,
} from '@odoo/addon-l10n-sa-pos';

describe('open_ui country guard (pos_config.py:11-15)', () => {
  test('a country lets the register open', () => {
    expect(openUiCountryError('SA')).toBeNull();
    expect(openUiCountryError('AE')).toBeNull();
  });

  test("no country raises Odoo's UserError message", () => {
    expect(openUiCountryError(undefined)).toBe(MISSING_COUNTRY_ERROR);
    expect(openUiCountryError(false)).toBe(MISSING_COUNTRY_ERROR);
    expect(openUiCountryError('')).toBe(MISSING_COUNTRY_ERROR);
    expect(MISSING_COUNTRY_ERROR).toBe('You have to set a country in your company setting.');
  });
});

describe('_load_pos_data_read refund reasons (pos_config.py:17-28)', () => {
  const selection = [
    { value: 'BR-KSA-17-reason-1', name: 'Cancellation' },
    { value: 'BR-KSA-17-reason-4', name: 'Refund' },
  ];

  test('a SA company gets value/name pairs', () => {
    expect(zatcaRefundReasons('SA', selection)).toEqual([
      { value: 'BR-KSA-17-reason-1', name: 'Cancellation' },
      { value: 'BR-KSA-17-reason-4', name: 'Refund' },
    ]);
  });

  test('a SA company with no selection gets an empty list', () => {
    expect(zatcaRefundReasons('SA', [])).toEqual([]);
  });

  test('another company gets no key at all', () => {
    expect(zatcaRefundReasons('AE', selection)).toBeUndefined();
    expect(zatcaRefundReasons(undefined, selection)).toBeUndefined();
  });
});

describe('isSACompany (pos_order.js:6-8)', () => {
  test('only the SA country code is Saudi', () => {
    expect(isSaCompany('SA')).toBe(true);
    expect(isSaCompany('AE')).toBe(false);
    expect(isSaCompany(undefined)).toBe(false);
    expect(isSaCompany(false)).toBe(false);
  });
});

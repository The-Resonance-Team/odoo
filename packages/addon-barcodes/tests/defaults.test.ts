import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_MAX_TIME_BETWEEN_KEYS_IN_MS,
  DEFAULT_NOMENCLATURE_XML_ID,
  barcodeSessionInfo,
} from '../index';

// Odoo 20 source: odoo-old/addons/barcodes/models
//   res_company.py _get_default_nomenclature :9-16
//   ir_http.py     session_info              :10-14

describe('DEFAULT_NOMENCLATURE_XML_ID', () => {
  test('is the xml id res.company resolves', () => {
    expect(DEFAULT_NOMENCLATURE_XML_ID).toBe('barcodes.default_barcode_nomenclature');
  });
});

describe('barcodeSessionInfo', () => {
  test('a non-internal user gets no barcode key timeout', () => {
    expect(barcodeSessionInfo(false, 500)).toBeNull();
  });

  test('an internal user gets the configured timeout', () => {
    expect(barcodeSessionInfo(true, 500)).toEqual({ max_time_between_keys_in_ms: 500 });
  });

  test('a missing config falls back to 150 ms', () => {
    expect(barcodeSessionInfo(true, null)).toEqual({ max_time_between_keys_in_ms: 150 });
    expect(DEFAULT_MAX_TIME_BETWEEN_KEYS_IN_MS).toBe(150);
  });

  test('a zero config falls back to 150 ms', () => {
    // Python's `get_int(...) or 150` treats zero as missing.
    expect(barcodeSessionInfo(true, 0)).toEqual({ max_time_between_keys_in_ms: 150 });
  });
});

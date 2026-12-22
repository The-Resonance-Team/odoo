import { describe, expect, test } from 'bun:test';

import {
  computeKodeTransaksi,
  isEfakturAvailable,
  isNegativeLine,
} from '@odoo/addon-l10n-id-efaktur-coretax';

describe('move decisions', () => {
  test('kode transaksi copies the commercial partner value', () => {
    expect(computeKodeTransaksi('04')).toBe('04');
    expect(computeKodeTransaksi('07')).toBe('07');
    expect(computeKodeTransaksi(null)).toBeNull();
  });

  test('efaktur is available only for an Indonesian customer invoice with taxes', () => {
    expect(
      isEfakturAvailable({ countryCode: 'ID', moveType: 'out_invoice', hasLineTaxes: true }),
    ).toBe(true);
    expect(
      isEfakturAvailable({ countryCode: 'VN', moveType: 'out_invoice', hasLineTaxes: true }),
    ).toBe(false);
    expect(
      isEfakturAvailable({ countryCode: 'ID', moveType: 'in_invoice', hasLineTaxes: true }),
    ).toBe(false);
    expect(
      isEfakturAvailable({ countryCode: 'ID', moveType: 'out_invoice', hasLineTaxes: false }),
    ).toBe(false);
    expect(
      isEfakturAvailable({ countryCode: null, moveType: 'out_invoice', hasLineTaxes: true }),
    ).toBe(false);
  });

  test('a line is negative at the currency rounding', () => {
    expect(isNegativeLine(-0.01, 0.01)).toBe(true);
    expect(isNegativeLine(-100, 0.01)).toBe(true);
    expect(isNegativeLine(0, 0.01)).toBe(false);
    expect(isNegativeLine(0.01, 0.01)).toBe(false);
    // -0.001 rounds to zero at 0.01, so it is not negative.
    expect(isNegativeLine(-0.001, 0.01)).toBe(false);
    // At a rounding of 1, -0.4 rounds to 0 and is not negative.
    expect(isNegativeLine(-0.4, 1)).toBe(false);
    expect(isNegativeLine(-1, 1)).toBe(true);
  });
});

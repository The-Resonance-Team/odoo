import { describe, expect, test } from 'bun:test';

import {
  PdpValidationTax,
  PdpValidationMove,
  PdpValidationInput,
  getPdpValidationErrors,
  getFirstPdpValidationError,
} from '../index';

const shipping = (overrides: Partial<PdpValidationMove['partnerShipping']> = {}) => ({
  street: 'Rue 1',
  city: 'Paris',
  zip: '75001',
  hasCountry: true,
  countryCode: 'FR',
  ...overrides,
});

const move = (overrides: Partial<PdpValidationMove> = {}): PdpValidationMove => ({
  name: 'INV/2025/001',
  moveType: 'out_invoice',
  isSelf: true,
  partnerCountryCode: 'FR',
  partnerShipping: shipping(),
  taxes: [],
  usesForeignVat: false,
  ...overrides,
});

const tax = (overrides: Partial<PdpValidationTax> = {}): PdpValidationTax => ({
  amountType: 'percent',
  amount: 20,
  priceInclude: false,
  isOss: false,
  displayName: 'Tax 20%',
  ...overrides,
});

const input = (overrides: Partial<PdpValidationInput> = {}): PdpValidationInput => ({
  state: 'posted',
  reportType: 'transaction',
  companySiren: '968515759',
  transactionType: 'b2bi',
  partner: {
    flow10Identifier: '123456789',
    countryInEurope: true,
    vat: 'FR23334175221',
    vatValid: true,
    displayName: 'PARTNER',
  },
  companyPartnerVat: 'FR23334175221',
  companyPartnerDisplayName: 'MY COMPANY',
  moves: [move()],
  ...overrides,
});

describe('Flow 10 validation errors (account_move.py:604-682)', () => {
  test('nothing is checked on drafts or payment flows', () => {
    expect(getPdpValidationErrors(input({ state: 'draft' }))).toEqual([]);
    expect(getPdpValidationErrors(input({ reportType: 'payment' }))).toEqual([]);
  });

  test('a valid B2BI move has no error', () => {
    expect(getPdpValidationErrors(input())).toEqual([]);
  });

  test('the company SIREN is required', () => {
    expect(getPdpValidationErrors(input({ companySiren: null }))).toEqual([
      'The company SIREN is missing or invalid.',
    ]);
  });

  test('the partner identifier is required for B2BI', () => {
    const europe = input({ partner: { ...input().partner, flow10Identifier: null } });
    expect(getPdpValidationErrors(europe)).toEqual([
      'The partner VAT number is required for EU e-reporting.',
    ]);
    const other = input({
      partner: { ...input().partner, flow10Identifier: null, countryInEurope: false },
    });
    expect(getPdpValidationErrors(other)).toEqual([
      'The partner identifier required for Flow 10 is missing.',
    ]);
  });

  test('the partner VAT must be valid and short enough for both parties', () => {
    expect(
      getPdpValidationErrors(input({ partner: { ...input().partner, vatValid: false } })),
    ).toEqual(['Invalid partner VAT (FR23334175221).']);
    expect(
      getPdpValidationErrors(
        input({
          companyPartnerVat: 'FR' + '1'.repeat(17),
          partner: { ...input().partner, vat: 'FR' + '2'.repeat(17) },
        }),
      ),
    ).toEqual([
      'VAT number for MY COMPANY must not exceed 18 characters.',
      'VAT number for PARTNER must not exceed 18 characters.',
    ]);
  });

  test('move names follow G1.05, and referenced moves are named', () => {
    expect(getPdpValidationErrors(input({ moves: [move({ name: '' })] }))).toEqual([
      'Move name is not valid.',
    ]);
    expect(getPdpValidationErrors(input({ moves: [move({ name: 'A  B' })] }))).toEqual([
      'Move name is not valid.',
    ]);
    expect(getPdpValidationErrors(input({ moves: [move({ name: 'OK-1_/2' })] }))).toEqual([]);
    expect(
      getPdpValidationErrors(
        input({
          moves: [
            move(),
            move({ name: 'A  B', isSelf: false, moveType: 'out_refund' }),
            move({ name: '', isSelf: false }),
          ],
        }),
      ),
    ).toEqual([
      'Move name is not valid in referenced move A  B.',
      'Move name is not valid in referenced move .',
    ]);
    // Journal entries are skipped entirely.
    expect(
      getPdpValidationErrors(input({ moves: [move({ name: '', moveType: 'entry' })] })),
    ).toEqual([]);
  });

  test('tax rates must be supported or justified by OSS / foreign VAT', () => {
    const errors = (taxes: PdpValidationTax[], foreignVatRegistration = false) =>
      getPdpValidationErrors(
        input({ moves: [move({ taxes, usesForeignVat: foreignVatRegistration })] }),
      );
    expect(errors([tax()])).toEqual([]);
    expect(errors([tax({ amount: 20.6 })])).toEqual([]);
    expect(errors([tax({ amount: 21 })])).toEqual([
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    expect(errors([tax({ amount: 21, isOss: true })])).toEqual([]);
    expect(errors([tax({ amount: 21 })], true)).toEqual([]);
    expect(errors([tax({ amount: -1 })])).toEqual([
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    expect(errors([tax({ amount: 101 })])).toEqual([
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    // Fixed taxes: positive excluded ones are amounts, not rates.
    expect(errors([tax({ amountType: 'fixed', amount: 5 })])).toEqual([]);
    expect(errors([tax({ amountType: 'fixed', amount: 5, priceInclude: true })])).toEqual([
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    expect(errors([tax({ amountType: 'fixed', amount: -5 })])).toEqual([
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    // A fixed amount that happens to be an allowed rate is still rejected.
    expect(errors([tax({ amountType: 'fixed', amount: 20, priceInclude: true })])).toHaveLength(1);
  });

  test('address and country checks run for B2BI moves', () => {
    const errors = (
      partnerCountryCode: string | null,
      partnerShipping: PdpValidationMove['partnerShipping'],
    ) => getPdpValidationErrors(input({ moves: [move({ partnerCountryCode, partnerShipping })] }));
    expect(errors('F', shipping())).toEqual(['Partner country code must contain two letters.']);
    expect(errors('12', shipping())).toEqual(['Partner country code must contain two letters.']);
    expect(errors(null, shipping())).toEqual(['Partner country code must contain two letters.']);
    expect(errors('FR', shipping({ street: '' }))).toEqual(['Missing address street (line 1).']);
    expect(errors('FR', shipping({ city: null }))).toEqual(['Missing address city.']);
    expect(errors('FR', shipping({ zip: '' }))).toEqual(['Missing address zip code.']);
    expect(errors('FR', shipping({ zip: '12345678901' }))).toEqual([
      'Address zip code must not exceed 10 characters.',
    ]);
    expect(errors('FR', shipping({ hasCountry: false }))).toEqual(['Missing address country.']);
    expect(errors('FR', shipping({ countryCode: 'F' }))).toEqual([
      'Address country code must contain two letters.',
    ]);
  });

  test('B2C moves skip the B2BI-only checks but keep the move checks', () => {
    expect(
      getPdpValidationErrors(
        input({
          transactionType: 'b2c',
          partner: { ...input().partner, flow10Identifier: null },
          moves: [move({ partnerCountryCode: null, partnerShipping: shipping({ street: '' }) })],
        }),
      ),
    ).toEqual([]);
    expect(
      getPdpValidationErrors(input({ transactionType: 'b2c', moves: [move({ name: '' })] })),
    ).toEqual(['Move name is not valid.']);
  });

  test('errors keep Odoo order and the lazy variant returns the first', () => {
    const value = input({
      companySiren: null,
      moves: [move({ name: '', taxes: [tax({ amount: 21 })] })],
    });
    expect(getPdpValidationErrors(value)).toEqual([
      'The company SIREN is missing or invalid.',
      'Move name is not valid.',
      'Tax Tax 20% is not supported by French e-reporting.',
    ]);
    expect(getFirstPdpValidationError(value)).toBe('The company SIREN is missing or invalid.');
    expect(getFirstPdpValidationError(input())).toBeNull();
  });
});

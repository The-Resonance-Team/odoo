import { describe, expect, test } from 'bun:test';

import {
  CLOSING_SEQUENCE_FIELD,
  closingSequencePlan,
  isAccountingUnalterable,
  secureSequenceValues,
} from '@odoo/addon-l10n-fr';

describe('isAccountingUnalterable', () => {
  test('no VAT and no country is false', () => {
    expect(isAccountingUnalterable({ hasVat: false, countryCode: null })).toBe(false);
  });

  test('a French/DOM country is true with or without VAT', () => {
    expect(isAccountingUnalterable({ hasVat: true, countryCode: 'FR' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'FR' })).toBe(true);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'GP' })).toBe(true);
  });

  test('VAT without a country, or a non-French country, is false', () => {
    expect(isAccountingUnalterable({ hasVat: true, countryCode: null })).toBe(false);
    expect(isAccountingUnalterable({ hasVat: true, countryCode: 'BE' })).toBe(false);
    expect(isAccountingUnalterable({ hasVat: false, countryCode: 'MC' })).toBe(false);
  });
});

describe('secure sequence', () => {
  test('the exact ir.sequence values', () => {
    expect(
      secureSequenceValues({
        companyId: 42,
        companyName: 'ACME',
        sequenceField: CLOSING_SEQUENCE_FIELD,
      }),
    ).toEqual({
      name: 'Securisation of l10n_fr_closing_sequence_id - ACME',
      code: 'FRSECURE42-l10n_fr_closing_sequence_id',
      implementation: 'no_gap',
      prefix: '',
      suffix: '',
      padding: 0,
      companyId: 42,
    });
  });

  test('the plan only creates a missing sequence for an unalterable company', () => {
    const base = { companyId: 7, companyName: 'Dupont', closingSequenceId: null };
    expect(closingSequencePlan({ ...base, hasVat: true, countryCode: 'FR' })).toMatchObject({
      code: 'FRSECURE7-l10n_fr_closing_sequence_id',
    });
    expect(
      closingSequencePlan({ ...base, hasVat: true, countryCode: 'FR', closingSequenceId: 9 }),
    ).toBeNull();
    expect(closingSequencePlan({ ...base, hasVat: true, countryCode: 'BE' })).toBeNull();
    expect(closingSequencePlan({ ...base, hasVat: false, countryCode: null })).toBeNull();
  });
});

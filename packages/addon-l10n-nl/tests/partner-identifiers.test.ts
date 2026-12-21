import { describe, expect, test } from 'bun:test';

import {
  NL_ADDITIONAL_IDENTIFIERS_METADATA,
  NL_IDENTIFIERS_METADATA,
  NL_TIN_METADATA,
  nlObPlaceholderMetadata,
  nlSbrObNumber,
  nlVatWithoutPrefix,
  normalizeNlIdentifier,
  setNlSbrObNumber,
  validateNlIdentifier,
} from '@odoo/addon-l10n-nl';

describe('NL partner identifiers (l10n_nl res_partner.py + odoo/tools)', () => {
  test('ports the NL metadata entries', () => {
    expect(NL_TIN_METADATA).toEqual({
      NL_VAT: {
        scheme: '9944',
        placeholder: 'NL123456782B90',
        category: 'VAT',
        countries: ['NL'],
      },
    });
    expect(NL_ADDITIONAL_IDENTIFIERS_METADATA['NL_KVK']).toEqual({
      sequence: 10,
      scheme: '0106',
      help: 'Dutch Chamber of Commerce registration number.',
      label: 'KVK',
      placeholder: '12345678',
      category: 'EN',
      countries: ['NL'],
    });
    expect(NL_ADDITIONAL_IDENTIFIERS_METADATA['NL_OB']?.sequence).toBe(30);
    expect(NL_ADDITIONAL_IDENTIFIERS_METADATA['NL_OIN']?.sequence).toBe(20);
    expect(Object.keys(NL_IDENTIFIERS_METADATA)).toEqual(['NL_VAT', 'NL_KVK', 'NL_OB', 'NL_OIN']);
  });

  test('normalizes void placeholders to null and trims the rest', () => {
    expect(normalizeNlIdentifier('/')).toBeNull();
    expect(normalizeNlIdentifier('N/A')).toBeNull();
    expect(normalizeNlIdentifier('not applicable')).toBeNull();
    expect(normalizeNlIdentifier('')).toBeNull();
    expect(normalizeNlIdentifier(null)).toBeNull();
    expect(normalizeNlIdentifier(' 123456782B90 ')).toBe('123456782B90');
  });

  test('validates KVK and OIN by stripping non-digits', () => {
    expect(validateNlIdentifier('NL_KVK', '12-34 56 78')).toEqual({
      valid: true,
      value: '12345678',
      example: '12345678',
    });
    expect(validateNlIdentifier('NL_KVK', '1234567')).toEqual({
      valid: false,
      value: '1234567',
      example: '12345678',
    });
    expect(validateNlIdentifier('NL_OIN', '0000 0003 1234 5678 0000')).toEqual({
      valid: true,
      value: '00000003123456780000',
      example: '00000003123456780000',
    });
    expect(validateNlIdentifier('NL_OIN', '1234').valid).toBe(false);
    expect(validateNlIdentifier('NL_OB', ' 123456782B90 ')).toEqual({
      valid: true,
      value: '123456782B90',
      example: '123456782B90',
    });
    expect(validateNlIdentifier('NL_OB', '/')).toEqual({
      valid: true,
      value: null,
      example: '123456782B90',
    });
  });

  test('NL_VAT is normalized only: the eu_vat checksum fallback is not ported', () => {
    expect(validateNlIdentifier('NL_VAT', ' NL123456782B90 ')).toEqual({
      valid: true,
      value: 'NL123456782B90',
      example: 'NL123456782B90',
    });
    expect(validateNlIdentifier('NL_VAT', 'NL000000000B00').valid).toBe(true);
  });

  test('strips the NL prefix idempotently', () => {
    expect(nlVatWithoutPrefix('NL123456782B90')).toBe('123456782B90');
    expect(nlVatWithoutPrefix('123456782B90')).toBe('123456782B90');
    expect(nlVatWithoutPrefix('BE0477472701')).toBe('BE0477472701');
    expect(nlVatWithoutPrefix('NL')).toBe('');
  });

  test('computes and writes the SBR OB number', () => {
    expect(nlSbrObNumber({ NL_OB: '123456782B90' })).toBe('123456782B90');
    expect(nlSbrObNumber({})).toBeNull();
    expect(nlSbrObNumber(null)).toBeNull();
    expect(setNlSbrObNumber({ NL_KVK: '12345678' }, ' 123456782B90 ')).toEqual({
      NL_KVK: '12345678',
      NL_OB: '123456782B90',
    });
    expect(setNlSbrObNumber({ NL_KVK: '12345678', NL_OB: '1' }, '')).toEqual({
      NL_KVK: '12345678',
    });
    expect(setNlSbrObNumber({ NL_KVK: '12345678', NL_OB: '1' }, '/')).toEqual({
      NL_KVK: '12345678',
    });
  });

  test('rewrites the NL_OB placeholder from the VAT', () => {
    const metadata = {
      NL_OB: { label: 'OB', placeholder: '123456782B90' },
      NL_KVK: { label: 'KVK', placeholder: '12345678' },
    };
    expect(nlObPlaceholderMetadata(metadata, 'NL219987701B73')).toEqual({
      NL_OB: { label: 'OB', placeholder: '219987701B73' },
      NL_KVK: { label: 'KVK', placeholder: '12345678' },
    });
    expect(nlObPlaceholderMetadata(metadata, 'BE0477472701')).toEqual({
      NL_OB: { label: 'OB', placeholder: 'BE0477472701' },
      NL_KVK: { label: 'KVK', placeholder: '12345678' },
    });
    expect(nlObPlaceholderMetadata(metadata, 'NL')).toBe(metadata);
    expect(nlObPlaceholderMetadata(metadata, null)).toBe(metadata);
    expect(nlObPlaceholderMetadata({ NL_KVK: metadata.NL_KVK }, 'NL123456782B90')).toEqual({
      NL_KVK: metadata.NL_KVK,
    });
    expect(nlObPlaceholderMetadata(null, 'NL123456782B90')).toBeNull();
  });
});

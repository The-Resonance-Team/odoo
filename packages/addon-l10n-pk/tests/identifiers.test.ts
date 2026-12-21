import { describe, expect, test } from 'bun:test';

import {
  PK_CN_RE,
  PK_CONSUMER_IDENTIFICATION,
  PK_COUNTRY_CODE,
  PK_COUNTRY_XMLID,
  PK_VAT_LABEL,
  PK_VAT_RE,
  PkError,
  checkPkVat,
  isPkCountry,
  pkAdditionalIdentifiersMetadata,
  validatePkConsumerId,
} from '../index';

const thrown = (run: () => unknown): PkError => {
  try {
    run();
  } catch (error) {
    return error as PkError;
  }
  throw new Error('expected the call to throw');
};

describe('PK country identity (l10n_pk data and base.pk)', () => {
  test('pins the xmlid, ISO code and Business Identification label', () => {
    // res_country_data.xml:4-6; test_l10n_pk_identifiers.py:17.
    expect(PK_COUNTRY_XMLID).toBe('base.pk');
    expect(PK_COUNTRY_CODE).toBe('PK');
    expect(PK_VAT_LABEL).toBe('Business Identification');
    expect(isPkCountry('PK')).toBe(true);
    expect(isPkCountry('pk')).toBe(false);
    expect(isPkCountry('BE')).toBe(false);
    expect(isPkCountry(null)).toBe(false);
  });
});

describe('Business Identification / VAT (check_vat_pk)', () => {
  test('accepts the NTN and CNIC forms of the Odoo test', () => {
    // test_l10n_pk_identifiers.py:18.
    for (const value of [
      '4174942',
      '1234567-8',
      '12345-1234567-8',
      'B594380',
      'b594380',
      'B594380-1',
      'AB12C34-D',
    ]) {
      expect(checkPkVat(value)).toBe(true);
    }
  });

  test('rejects the invalid forms of the Odoo test', () => {
    // test_l10n_pk_identifiers.py:21.
    for (const value of ['12345', 'B3953', 'B594380AB', '12345-123456A-8', 'B59438@']) {
      expect(checkPkVat(value)).toBe(false);
    }
  });

  test('rejects the empty value and pins the regex', () => {
    // res_partner.py:2186-2190 returns the empty VAT, which is falsy.
    expect(checkPkVat('')).toBe(false);
    expect(PK_VAT_RE.source).toBe('^(?:[a-zA-Z\\d]{7,8}|\\d{13})$');
    expect(PK_VAT_RE.test('1234567')).toBe(true);
    expect(PK_VAT_RE.test('1234567890123')).toBe(true);
  });
});

describe('Consumer Identification / CNIC (pk_cn_validate)', () => {
  test('normalizes a bare 13-digit CNIC', () => {
    // test_l10n_pk_identifiers.py:33-34.
    expect(validatePkConsumerId('4210112345678')).toBe('42101-1234567-8');
  });

  test('accepts and keeps the formatted form, and strips spaces', () => {
    expect(validatePkConsumerId('42101-1234567-8')).toBe('42101-1234567-8');
    expect(validatePkConsumerId('42101 1234567 8')).toBe('42101-1234567-8');
  });

  test('rejects the invalid forms of the Odoo test', () => {
    // test_l10n_pk_identifiers.py:35-37: Odoo raises InvalidFormat.
    for (const value of ['12345', '4210112345abc']) {
      const error = thrown(() => validatePkConsumerId(value));
      expect(error).toBeInstanceOf(PkError);
      expect(error.code).toBe('invalid_format');
    }
  });

  test('pins the 13-digit regex', () => {
    expect(PK_CN_RE.source).toBe('^\\d{13}$');
  });
});

describe('additional identifiers metadata', () => {
  test('offers PK_CN for PK only, without display_optional', () => {
    // test_l10n_pk_identifiers.py:30-32.
    const metadata = pkAdditionalIdentifiersMetadata('PK');
    expect(Object.keys(metadata)).toEqual(['PK_CN']);
    expect(metadata['PK_CN']).toEqual({
      label: 'Consumer Identification',
      help: 'Pakistani Computerized National Identity Card number (CNIC), 13 digits.',
      placeholder: '12345-1234567-8',
      category: 'CN',
      countries: ['PK'],
    });
    expect('displayOptional' in (metadata['PK_CN'] ?? {})).toBe(false);
    expect(PK_CONSUMER_IDENTIFICATION.countries).toEqual(['PK']);
  });

  test('offers nothing for another country', () => {
    // test_l10n_pk_identifiers.py:39-43.
    expect(pkAdditionalIdentifiersMetadata('BE')).toEqual({});
    expect(pkAdditionalIdentifiersMetadata(null)).toEqual({});
  });
});

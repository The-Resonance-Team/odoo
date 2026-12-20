import { describe, expect, test } from 'bun:test';

import {
  DGI_FOREIGN_COUNTRY_CODES,
  UY_ADDITIONAL_IDENTIFIERS_METADATA,
  UyError,
  portalAdditionalIdentifiersWhitelist,
  uyCiValidate,
  uyNieValidate,
} from '@odoo/addon-l10n-uy';

const thrown = (run: () => unknown): UyError => {
  try {
    run();
  } catch (error) {
    return error as UyError;
  }
  throw new Error('expected the validator to throw');
};

describe('Uruguayan CI/NIE (l10n_uy tools/partner_identifiers.py)', () => {
  test('accepts the Odoo test vectors for CI', () => {
    for (const value of ['3:402.010-1', '3 402 010 1', '34020101']) {
      expect(uyCiValidate(value)).toBe('34020101');
    }
  });

  test('accepts the Odoo test vectors for NIE', () => {
    for (const value of ['93:402.010-1', '934020101', '93 402 010 1']) {
      expect(uyNieValidate(value)).toBe('934020101');
    }
  });

  test('rejects a bad check digit and non-numeric content', () => {
    expect(thrown(() => uyCiValidate('3:402.010-2')).code).toBe('invalid_identifier_checksum');
    expect(thrown(() => uyCiValidate(' ABC 3:402  asas .010-1')).code).toBe(
      'invalid_identifier_format',
    );
    expect(thrown(() => uyNieValidate('93:402.010-2')).code).toBe('invalid_identifier_checksum');
    expect(thrown(() => uyNieValidate('ABC 93:402. asas 010-1')).code).toBe(
      'invalid_identifier_format',
    );
    expect(thrown(() => uyCiValidate('')).code).toBe('invalid_identifier_format');
  });

  test('CI and NIE differ by the skipped first body digit', () => {
    // 934020101 is valid as NIE; as CI the body includes the leading 9.
    expect(uyNieValidate('934020101')).toBe('934020101');
    expect(() => uyCiValidate('934020101')).toThrow(UyError);
  });
});

describe('UY additional identifier metadata', () => {
  test('declares the five identifiers', () => {
    expect(Object.keys(UY_ADDITIONAL_IDENTIFIERS_METADATA).sort()).toEqual([
      'UY_CI',
      'UY_DNI',
      'UY_NIE',
      'UY_NIFE',
      'UY_OTR',
    ]);
    expect(UY_ADDITIONAL_IDENTIFIERS_METADATA.UY_CI).toMatchObject({
      label: 'CI',
      placeholder: '3:402.010-1',
      category: 'CN',
      countries: ['UY'],
    });
    expect(UY_ADDITIONAL_IDENTIFIERS_METADATA.UY_NIE?.validationFunction).toBe(uyNieValidate);
    expect(UY_ADDITIONAL_IDENTIFIERS_METADATA.UY_DNI?.validationFunction).toBeUndefined();
  });

  test('DGI special countries are the Mercosur neighbours', () => {
    expect([...DGI_FOREIGN_COUNTRY_CODES].sort()).toEqual(['AR', 'BR', 'CL', 'PY']);
  });
});

describe('portal additional identifiers whitelist (l10n_uy res_partner.py)', () => {
  const whitelist = (companyFiscalCountryCode: string | null, countryCode: string | null) =>
    [...portalAdditionalIdentifiersWhitelist({ companyFiscalCountryCode, countryCode })].sort();

  test('is empty without a Uruguayan company', () => {
    expect(whitelist(null, 'UY')).toEqual([]);
    expect(whitelist('AR', 'UY')).toEqual([]);
  });

  test('exposes passport plus CI/NIE for Uruguayan partners', () => {
    expect(whitelist('UY', 'UY')).toEqual(['PASSPORT', 'UY_CI', 'UY_NIE']);
  });

  test('exposes DNI for DGI special countries and only passport otherwise', () => {
    for (const code of ['AR', 'BR', 'CL', 'PY']) {
      expect(whitelist('UY', code)).toEqual(['PASSPORT', 'UY_DNI']);
    }
    expect(whitelist('UY', 'US')).toEqual(['PASSPORT']);
    expect(whitelist('UY', null)).toEqual(['PASSPORT']);
  });
});

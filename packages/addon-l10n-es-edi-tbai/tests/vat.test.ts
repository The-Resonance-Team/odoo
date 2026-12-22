import { describe, expect, test } from 'bun:test';
import {
  l10nEsAdditionalIdentifierType,
  l10nEsFreelancer,
  l10nEsHasIdentification,
  l10nEsIsForeign,
  splitVat,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('splitVat (odoo/tools/business_data.py:34-73)', () => {
  test('uses the default country code and strips the prefix', () => {
    expect(splitVat('ESA12345674', 'ES')).toEqual(['ES', 'A12345674']);
    expect(splitVat('A12345674', 'ES')).toEqual(['ES', 'A12345674']);
  });

  test('derives the country code from the VAT prefix when no default is given', () => {
    expect(splitVat('BE0477472701')).toEqual(['BE', '0477472701']);
    expect(splitVat('esx1234567')).toEqual(['ES', 'X1234567']);
  });

  test('no-VAT markers become an empty VAT', () => {
    expect(splitVat('/', 'ES')).toEqual(['ES', '']);
    expect(splitVat('na')).toEqual(['NA', '']);
    expect(splitVat('NA', 'ES')).toEqual(['ES', '']);
    expect(splitVat(null, 'ES')).toEqual(['ES', '']);
  });

  test('cleans spaces, dots and hyphens before stripping the prefix', () => {
    expect(splitVat(' es-a12345674 ', 'ES')).toEqual(['ES', 'A12345674']);
    expect(splitVat('be 0477.472.701')).toEqual(['BE', '0477472701']);
  });

  test('the excluded country codes still use the fallback stripping', () => {
    expect(splitVat('US-999')).toEqual(['US', '999']);
    expect(splitVat('US-999', 'ES')).toEqual(['ES', 'US999']);
  });
});

describe('l10nEsIsForeign (l10n_es/models/res_partner.py:71-73)', () => {
  test('a Spanish country with a Spanish VAT is domestic', () => {
    expect(l10nEsIsForeign({ countryCode: 'ES', vat: 'ESA12345674' })).toBe(false);
    expect(l10nEsIsForeign({ countryCode: 'ES', vat: 'ESF35999705' })).toBe(false);
  });

  test('a VAT starting with N or ESN is foreign even in Spain', () => {
    expect(l10nEsIsForeign({ countryCode: 'ES', vat: 'N0011452J' })).toBe(true);
    expect(l10nEsIsForeign({ countryCode: 'ES', vat: 'ESN0011452J' })).toBe(true);
    expect(l10nEsIsForeign({ countryCode: 'ES', vat: 'n0011452j' })).toBe(true);
  });

  test('another country, or no country at all', () => {
    expect(l10nEsIsForeign({ countryCode: 'BE', vat: 'BE0477472701' })).toBe(true);
    expect(l10nEsIsForeign({ countryCode: null, vat: null })).toBe(false);
  });
});

describe('l10nEsHasIdentification (l10n_es/models/res_partner.py:76-82)', () => {
  test('a VAT or any alternative document counts', () => {
    expect(l10nEsHasIdentification({ hasVat: true })).toBe(true);
    expect(l10nEsHasIdentification({ hasVat: false, passport: 'P' })).toBe(true);
    expect(l10nEsHasIdentification({ hasVat: false, foreignId: 'F' })).toBe(true);
    expect(l10nEsHasIdentification({ hasVat: false, resCert: 'R' })).toBe(true);
    expect(l10nEsHasIdentification({ hasVat: false, otherId: 'O' })).toBe(true);
    expect(l10nEsHasIdentification({ hasVat: false })).toBe(false);
  });
});

describe('l10nEsFreelancer (l10n_es/models/res_partner.py:84-91)', () => {
  test('Spanish individual NIFs', () => {
    expect(l10nEsFreelancer('09760433S')).toBe(true);
    expect(l10nEsFreelancer('12345678Z')).toBe(true);
    expect(l10nEsFreelancer('X1234567L')).toBe(true);
    expect(l10nEsFreelancer('E1234567A')).toBe(true);
  });

  test('companies, foreign VATs and no VAT', () => {
    expect(l10nEsFreelancer('ESA12345674')).toBe(false);
    expect(l10nEsFreelancer('BE0477472701')).toBe(false);
    expect(l10nEsFreelancer(null)).toBe(false);
  });
});

describe('l10nEsAdditionalIdentifierType (l10n_es/models/res_partner.py:93-107)', () => {
  test('passport first, then residence ID or VAT, certificate, other document', () => {
    expect(
      l10nEsAdditionalIdentifierType({
        passport: 'PASS-1',
        foreignId: 'FID-1',
        vat: 'US-999',
        resCert: 'RES-1',
        otherId: 'OTH-1',
      }),
    ).toEqual(['03', 'PASS-1']);
    expect(l10nEsAdditionalIdentifierType({ foreignId: 'FID-1' })).toEqual(['04', 'FID-1']);
    expect(l10nEsAdditionalIdentifierType({ foreignId: 'FID-1', vat: 'US-999' })).toEqual([
      '04',
      'US-999',
    ]);
    expect(l10nEsAdditionalIdentifierType({ resCert: 'RES-1' })).toEqual(['05', 'RES-1']);
    expect(l10nEsAdditionalIdentifierType({ otherId: 'OTH-1' })).toEqual(['06', 'OTH-1']);
    expect(l10nEsAdditionalIdentifierType({})).toEqual(['06', 'NO_DISPONIBLE']);
  });
});

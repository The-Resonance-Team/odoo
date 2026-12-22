import { describe, expect, test } from 'bun:test';

import { bePartner, esPartner } from './fixtures';

import {
  additionalIdentifierType,
  hasSpanishIdentification,
  isForeignPartner,
  partnerInfo,
  stripSpanishVat,
} from '../index';
import type { SiiPartner } from '../index';

const partner = (overrides: Partial<SiiPartner>): SiiPartner => ({
  name: 'Test partner',
  ...overrides,
});

describe('partnerInfo', () => {
  test('Spanish VAT partner is reported as NIF without the ES prefix', () => {
    expect(partnerInfo(esPartner())).toEqual({ NIF: 'F35999705' });
  });

  test('European VAT partner is reported as IDOtro/02', () => {
    expect(partnerInfo(bePartner())).toEqual({
      IDOtro: { IDType: '02', ID: 'BE0477472701' },
    });
  });

  test('EU partner without VAT falls back to IDOtro/06 (test_013)', () => {
    expect(partnerInfo(bePartner({ vat: null, hasVat: false }))).toEqual({
      IDOtro: { CodigoPais: 'BE', IDType: '06', ID: 'NO_DISPONIBLE' },
    });
  });

  test('non-EU partner with a passport uses IDOtro/03 (test_012)', () => {
    expect(partnerInfo(partner({ countryCode: 'US', passport: 'X1234567' }))).toEqual({
      IDOtro: { CodigoPais: 'US', IDType: '03', ID: 'X1234567' },
    });
  });

  test('error_1117 context adds IDOtro/07 to a Spanish NIF', () => {
    expect(partnerInfo(esPartner(), { error1117: true })).toEqual({
      NIF: 'F35999705',
      IDOtro: { IDType: '07', ID: 'ESF35999705' },
    });
  });

  test('a Spanish partner without VAT is not given a NIF', () => {
    expect(partnerInfo(esPartner({ vat: null, hasVat: false }))).toEqual({
      IDOtro: { CodigoPais: 'ES', IDType: '06', ID: 'NO_DISPONIBLE' },
    });
  });

  test('the base.europe group decides the European branch, not the EU VAT group', () => {
    // Monaco is in account.europe_vat but not in base.europe.
    expect(partnerInfo(partner({ countryCode: 'MC', vat: 'MC123', hasVat: true }))).toEqual({
      IDOtro: { CodigoPais: 'MC', IDType: '04', ID: 'MC123' },
    });
    // The United Kingdom is in neither group.
    expect(partnerInfo(partner({ countryCode: 'GB', vat: 'GB123', hasVat: true }))).toEqual({
      IDOtro: { CodigoPais: 'GB', IDType: '04', ID: 'GB123' },
    });
  });
});

describe('additionalIdentifierType', () => {
  test('follows the passport > foreign id/VAT > residence > other priority', () => {
    const all = partner({
      passport: 'PASSPORT',
      foreignId: 'FOREIGN',
      vat: 'VAT',
      resCert: 'RES',
      otherId: 'OTHER',
    });
    expect(additionalIdentifierType(all)).toEqual(['03', 'PASSPORT']);
    expect(additionalIdentifierType({ ...all, passport: null })).toEqual(['04', 'VAT']);
    expect(additionalIdentifierType({ ...all, passport: null, vat: null })).toEqual([
      '04',
      'FOREIGN',
    ]);
    expect(
      additionalIdentifierType({ ...all, passport: null, vat: null, foreignId: null }),
    ).toEqual(['05', 'RES']);
    expect(
      additionalIdentifierType({
        ...all,
        passport: null,
        vat: null,
        foreignId: null,
        resCert: null,
      }),
    ).toEqual(['06', 'OTHER']);
    expect(additionalIdentifierType(partner({}))).toEqual(['06', 'NO_DISPONIBLE']);
  });
});

describe('Spanish partner predicates', () => {
  test('isForeignPartner', () => {
    expect(isForeignPartner(esPartner())).toBe(false);
    expect(isForeignPartner(esPartner({ countryCode: null }))).toBe(false);
    expect(isForeignPartner(bePartner())).toBe(true);
    expect(isForeignPartner(esPartner({ vat: 'ESN123' }))).toBe(true);
    expect(isForeignPartner(esPartner({ vat: 'N123' }))).toBe(true);
  });

  test('hasSpanishIdentification counts the alternative documents', () => {
    expect(hasSpanishIdentification(esPartner())).toBe(true);
    expect(hasSpanishIdentification(partner({ countryCode: 'US' }))).toBe(false);
    expect(hasSpanishIdentification(partner({ countryCode: 'US', passport: 'X' }))).toBe(true);
  });

  test('stripSpanishVat only removes a leading ES', () => {
    expect(stripSpanishVat('ES123')).toBe('123');
    expect(stripSpanishVat('es123')).toBe('es123');
    expect(stripSpanishVat(null)).toBeNull();
  });
});

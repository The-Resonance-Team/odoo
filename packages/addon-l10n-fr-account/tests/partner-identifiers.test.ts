import { describe, expect, test } from 'bun:test';

import {
  computeL10nFrSiren,
  computeL10nFrSiret,
  deduceIdentifiers,
  FrIdentifierError,
  getAllIdentifiers,
  identifierFields,
  isIdentifierVoid,
  normalizeIdentifier,
  preferredRoutingIdentifier,
  sameVatPartnerAfterSiretCheck,
  setAdditionalIdentifier,
} from '@odoo/addon-l10n-fr-account';

/**
 * Vectors from odoo-old/addons/l10n_fr_account/tests/test_res_partner.py:13-14
 * (SIRET 78467169500087 / 71204961800739, VAT FR23334175221), l10n_fr's
 * test_res_partner.py:10-17 and the identifier rules of
 * odoo/addons/base/models/res_partner.py and odoo/tools/partner_identifiers.py.
 */
const SIRET_1 = '78467169500087';
const SIRET_2 = '71204961800739';
const VAT = 'FR23334175221';

describe('FR partner identifiers', () => {
  test('identifier fields extend the base list with SIRET then SIREN', () => {
    expect(identifierFields()).toEqual(['vat', 'FR_SIRET', 'FR_SIREN']);
    expect(identifierFields(['vat', 'OTHER'])).toEqual(['vat', 'OTHER', 'FR_SIRET', 'FR_SIREN']);
  });

  test('SIRET compute reads additional_identifiers', () => {
    expect(computeL10nFrSiret({ FR_SIRET: SIRET_1 })).toBe(SIRET_1);
    expect(computeL10nFrSiret({})).toBeNull();
    expect(computeL10nFrSiret(null)).toBeNull();
  });

  test('SIREN compute deduces SIREN from SIRET but an explicit SIREN wins', () => {
    expect(computeL10nFrSiren({ additionalIdentifiers: { FR_SIRET: SIRET_1 } })).toBe('784671695');
    expect(
      computeL10nFrSiren({ additionalIdentifiers: { FR_SIRET: SIRET_1, FR_SIREN: '123456789' } }),
    ).toBe('123456789');
    expect(
      computeL10nFrSiren({ additionalIdentifiers: {}, vat: VAT, vatKey: 'FR_VAT' }),
    ).toBeNull();
  });

  test('deduceIdentifiers only adds the French SIRET => SIREN pair', () => {
    expect(deduceIdentifiers('FR_SIRET', SIRET_1)).toEqual({ FR_SIREN: '784671695' });
    expect(deduceIdentifiers('FR_SIREN', '784671695')).toEqual({});
    expect(deduceIdentifiers('BE_VAT', 'BE0123456789')).toEqual({});
  });

  test('getAllIdentifiers merges VAT under the TIN key and additional ids win', () => {
    expect(getAllIdentifiers({ vat: VAT, countryCode: 'FR', vatKey: 'FR_VAT' })).toEqual({
      FR_VAT: VAT,
    });
    expect(getAllIdentifiers({ vat: VAT })).toEqual({ TIN: VAT });
    expect(
      getAllIdentifiers({ vat: VAT, vatKey: 'FR_VAT', additionalIdentifiers: { FR_VAT: 'X' } }),
    ).toEqual({ FR_VAT: 'X' });
    expect(
      getAllIdentifiers({ vat: '/', additionalIdentifiers: { FR_SIREN: '784671695' } }),
    ).toEqual({
      FR_SIREN: '784671695',
    });
    expect(getAllIdentifiers({ vat: null })).toEqual({});
  });

  test('getAllIdentifiers enrich keeps stored identifiers over deduced ones', () => {
    expect(getAllIdentifiers({ additionalIdentifiers: { FR_SIRET: SIRET_1 } }, true)).toEqual({
      FR_SIREN: '784671695',
      FR_SIRET: SIRET_1,
    });
    expect(
      getAllIdentifiers(
        { additionalIdentifiers: { FR_SIRET: SIRET_1, FR_SIREN: '123456789' } },
        true,
      ),
    ).toEqual({ FR_SIREN: '123456789', FR_SIRET: SIRET_1 });
  });

  test('void identifiers are the empty value and the Odoo placeholders', () => {
    for (const value of [null, undefined, '', '/', 'na', 'NA', 'N/A', 'not applicable']) {
      expect(isIdentifierVoid(value)).toBe(true);
    }
    expect(isIdentifierVoid('0')).toBe(false);
    expect(isIdentifierVoid('FR23334175221')).toBe(false);
  });

  test('normalizeIdentifier compacts a valid SIRET or SIREN', () => {
    expect(normalizeIdentifier('FR_SIRET', '784 671 695 00087')).toBe(SIRET_1);
    expect(normalizeIdentifier('FR_SIREN', '784 671 695')).toBe('784671695');
    expect(normalizeIdentifier('FR_SIRET', '/')).toBeNull();
    expect(normalizeIdentifier('OTHER', '  value ')).toBe('value');
  });

  test('normalizeIdentifier rejects invalid numbers', () => {
    for (const [key, value] of [
      ['FR_SIRET', '78467169500088'],
      ['FR_SIREN', '784671696'],
    ] as const) {
      let caught: unknown;
      try {
        normalizeIdentifier(key, value);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(FrIdentifierError);
      expect((caught as FrIdentifierError).code).toBe('invalid_identifier');
    }
  });

  test('setAdditionalIdentifier stores, deduces and removes', () => {
    expect(setAdditionalIdentifier({}, 'FR_SIRET', '784 671 695 00087')).toEqual({
      FR_SIRET: SIRET_1,
      FR_SIREN: '784671695',
    });
    expect(setAdditionalIdentifier({ FR_SIRET: SIRET_1 }, 'FR_SIRET', null)).toEqual({});
    expect(
      setAdditionalIdentifier({ FR_SIRET: SIRET_1, FR_SIREN: '784671695' }, 'FR_SIRET', ''),
    ).toEqual({
      FR_SIREN: '784671695',
    });
    expect(setAdditionalIdentifier({ OTHER: 'x' }, '', 'y')).toEqual({ OTHER: 'x' });
    expect(setAdditionalIdentifier({ OTHER: 'x' }, 'FR_SIREN', '  ')).toEqual({ OTHER: 'x' });
  });

  test('same VAT partner is cleared only for two different French SIRETs', () => {
    // the four cases of test_res_partner.py:22-42 plus the non-French guard
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: true,
        sameVatPartnerId: 'p1',
        siret: SIRET_1,
        sameVatPartnerSiret: SIRET_2,
      }),
    ).toBeNull();
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: true,
        sameVatPartnerId: 'p1',
        siret: SIRET_1,
        sameVatPartnerSiret: SIRET_1,
      }),
    ).toBe('p1');
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: true,
        sameVatPartnerId: 'p1',
        siret: SIRET_1,
        sameVatPartnerSiret: null,
      }),
    ).toBe('p1');
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: true,
        sameVatPartnerId: 'p1',
        siret: null,
        sameVatPartnerSiret: null,
      }),
    ).toBe('p1');
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: false,
        sameVatPartnerId: 'p1',
        siret: SIRET_1,
        sameVatPartnerSiret: SIRET_2,
      }),
    ).toBe('p1');
    expect(
      sameVatPartnerAfterSiretCheck({
        isFrench: true,
        sameVatPartnerId: null,
        siret: SIRET_1,
        sameVatPartnerSiret: SIRET_2,
      }),
    ).toBeNull();
  });

  test('preferred routing identifier turns a French VAT into FR_CTC with its SIREN', () => {
    const preferred = { key: 'FR_VAT', value: VAT };
    expect(
      preferredRoutingIdentifier({ countryCode: 'FR', identifierVals: preferred, vat: VAT }),
    ).toEqual({ scheme: '0225', value: '334175221', key: 'FR_CTC' });
    expect(
      preferredRoutingIdentifier({
        countryCode: 'FR',
        identifierVals: { key: 'FR_SIREN', value: '334175221' },
        vat: VAT,
      }),
    ).toEqual({ key: 'FR_SIREN', value: '334175221' });
    expect(
      preferredRoutingIdentifier({ countryCode: 'BE', identifierVals: preferred, vat: VAT }),
    ).toEqual(preferred);
    expect(
      preferredRoutingIdentifier({
        countryCode: 'FR',
        identifierVals: preferred,
        vat: 'BE23334175221',
      }),
    ).toEqual(preferred);
  });
});

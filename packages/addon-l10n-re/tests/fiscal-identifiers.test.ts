import { describe, expect, test } from 'bun:test';

import {
  VAT_SIREN_RE,
  extendIdentifierFields,
  preferredRoutingIdentifier,
  sirenFromVat,
  type RoutingIdentifier,
} from '@odoo/addon-l10n-re';

const frVat: RoutingIdentifier = { scheme: '0009', value: 'FR23334175221', key: 'FR_VAT' };

describe('French fiscal identifiers (l10n_fr/models/res_partner.py, l10n_fr_account/models/res_partner.py)', () => {
  test('extracts the SIREN from a French VAT number', () => {
    expect(sirenFromVat('FR23334175221')).toBe('334175221');
    expect(sirenFromVat('fr23334175221')).toBe('334175221');
    expect(sirenFromVat('FR 23 334175221')).toBe('334175221');
    expect(sirenFromVat('FRAB334175221')).toBe('334175221');
  });

  test('rejects anything that is not a full French VAT number', () => {
    expect(sirenFromVat(null)).toBeNull();
    expect(sirenFromVat(undefined)).toBeNull();
    expect(sirenFromVat('')).toBeNull();
    expect(sirenFromVat('FR2333417522')).toBeNull();
    expect(sirenFromVat('FR233341752211')).toBeNull();
    expect(sirenFromVat('DE23334175221')).toBeNull();
    expect(sirenFromVat('FR2333417522A')).toBeNull();
    expect(VAT_SIREN_RE.exec('FR23334175221')?.[1]).toBe('334175221');
  });

  test('appends SIRET then SIREN after the base identifier fields', () => {
    expect(extendIdentifierFields(['vat'])).toEqual(['vat', 'FR_SIRET', 'FR_SIREN']);
    expect(extendIdentifierFields([])).toEqual(['FR_SIRET', 'FR_SIREN']);
  });

  test('routes a French VAT identifier as FR_CTC with its SIREN', () => {
    expect(
      preferredRoutingIdentifier({
        countryCode: 'FR',
        identifier: frVat,
        vat: 'FR23334175221',
      }),
    ).toEqual({ scheme: '0225', value: '334175221', key: 'FR_CTC' });
  });

  test('keeps the identifier for Réunion, other keys and unparseable VAT', () => {
    expect(
      preferredRoutingIdentifier({
        countryCode: 'RE',
        identifier: frVat,
        vat: 'FR23334175221',
      }),
    ).toEqual(frVat);
    const other: RoutingIdentifier = { scheme: '0009', value: '123', key: 'OTHER' };
    expect(
      preferredRoutingIdentifier({ countryCode: 'FR', identifier: other, vat: 'FR23334175221' }),
    ).toEqual(other);
    expect(
      preferredRoutingIdentifier({ countryCode: 'FR', identifier: frVat, vat: 'nope' }),
    ).toEqual(frVat);
  });
});

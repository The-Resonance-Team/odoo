import { describe, expect, test } from 'bun:test';

import {
  getSirenFromVat,
  parsePdpIdentifier,
  isValidPdpIdentifier,
  getPdpIdentifierWritePlan,
  isValidAnnuaireEndpoint,
  computePdpIdentifier,
  getFlow10Identifier,
  getPreferredRoutingIdentifierSuggestion,
  getAnnuaireLookupSiren,
} from '../index';

const EUROPE = new Set(['FR', 'BE', 'DE', 'IT', 'ES', 'NL', 'LU']);

describe('SIREN from VAT (l10n_fr res_partner.py:6,19-23; account_edi_common.py:17-21)', () => {
  test('extracts the nine digits after the FR key', () => {
    expect(getSirenFromVat('FR23334175221')).toBe('334175221');
    expect(getSirenFromVat('fr 23 334 175 221')).toBe('334175221');
    expect(getSirenFromVat('FR2333417522')).toBeNull();
    expect(getSirenFromVat('FR2333417522112')).toBeNull();
    expect(getSirenFromVat('BE0123456789')).toBeNull();
    expect(getSirenFromVat(null)).toBeNull();
  });
});

describe('PDP identifier (res_company.py:12,114-128,189-192)', () => {
  test('parses SIREN, SIRET and suffix', () => {
    expect(parsePdpIdentifier('968515759')).toEqual({
      siren: '968515759',
      siret: null,
      suffix: null,
    });
    expect(parsePdpIdentifier('968515759_96851575905808')).toEqual({
      siren: '968515759',
      siret: '96851575905808',
      suffix: null,
    });
    expect(parsePdpIdentifier('968515759_96851575905808_ABC')).toEqual({
      siren: '968515759',
      siret: '96851575905808',
      suffix: 'ABC',
    });
    expect(parsePdpIdentifier('abc')).toBeNull();
    expect(parsePdpIdentifier('')).toBeNull();
    expect(parsePdpIdentifier(null)).toBeNull();
  });

  test('validity requires a value and the pattern', () => {
    expect(isValidPdpIdentifier('000000000')).toBe(true);
    expect(isValidPdpIdentifier('abc')).toBe(false);
    expect(isValidPdpIdentifier(null)).toBe(false);
  });

  test('the inverse write plan registers the SIRET or SIREN before 0225', () => {
    expect(getPdpIdentifierWritePlan('968515759_96851575905808')).toEqual({
      siren: '968515759',
      siret: '96851575905808',
      registry: '96851575905808',
      registryScheme: 'FR_SIRET',
      routingIdentifier: '0225:968515759_96851575905808',
    });
    expect(getPdpIdentifierWritePlan('968515759')).toEqual({
      siren: '968515759',
      siret: null,
      registry: '968515759',
      registryScheme: 'FR_SIREN',
      routingIdentifier: '0225:968515759',
    });
    expect(getPdpIdentifierWritePlan('')).toBeNull();
    expect(getPdpIdentifierWritePlan('abc')).toBeNull();
  });

  test('computePdpIdentifier reads the endpoint of scheme 0225 only', () => {
    expect(computePdpIdentifier('0225', '968515759')).toBe('968515759');
    expect(computePdpIdentifier('0002', '968515759')).toBeNull();
    expect(computePdpIdentifier('0225', null)).toBeNull();
  });
});

describe('annuaire endpoint (res_partner.py:17,266-272)', () => {
  test('accepts 9 or 14 digits with an optional underscore suffix', () => {
    expect(isValidAnnuaireEndpoint('968515759')).toBe(true);
    expect(isValidAnnuaireEndpoint('968515759_96851575905808')).toBe(true);
    expect(isValidAnnuaireEndpoint('968515759_ABC')).toBe(true);
    expect(isValidAnnuaireEndpoint('12345678')).toBe(false);
    expect(isValidAnnuaireEndpoint('abc')).toBe(false);
    expect(isValidAnnuaireEndpoint(null)).toBe(false);
    expect(getAnnuaireLookupSiren('968515759_96851575905808')).toBe('968515759');
  });
});

describe('Flow 10 party identifier (res_partner.py:125-148)', () => {
  const base = { ref: null, siren: null, vat: null, name: null, europeCountryCodes: EUROPE };

  test('specific overseas schemes win when a ref exists', () => {
    expect(getFlow10Identifier({ ...base, countryCode: 'NC', ref: 'RIDET123' })).toEqual({
      scheme: '0228',
      identifier: 'RIDET123',
    });
    expect(getFlow10Identifier({ ...base, countryCode: 'NC' })).toEqual({
      scheme: null,
      identifier: null,
    });
  });

  test('SIREN uses scheme 0002', () => {
    expect(getFlow10Identifier({ ...base, countryCode: 'FR', siren: '123456789' })).toEqual({
      scheme: '0002',
      identifier: '123456789',
    });
  });

  test('Wallis and Futuna use the 0227 country-name scheme', () => {
    expect(getFlow10Identifier({ ...base, countryCode: 'WF', name: 'ACME' })).toEqual({
      scheme: '0227',
      identifier: 'WFACME',
    });
  });

  test('French and European parties use 0223 with their VAT', () => {
    expect(getFlow10Identifier({ ...base, countryCode: 'FR', vat: 'FR12345678901' })).toEqual({
      scheme: '0223',
      identifier: 'FR12345678901',
    });
    expect(getFlow10Identifier({ ...base, countryCode: 'BE', vat: 'BE0123456789' })).toEqual({
      scheme: '0223',
      identifier: 'BE0123456789',
    });
  });

  test('a French party without VAT has no identifier', () => {
    expect(getFlow10Identifier({ ...base, countryCode: 'FR' })).toEqual({
      scheme: null,
      identifier: null,
    });
  });

  test('other countries fall back to 0227 country plus the first 16 name characters', () => {
    expect(
      getFlow10Identifier({ ...base, countryCode: 'US', name: 'A very long company name' }),
    ).toEqual({
      scheme: '0227',
      identifier: 'USA very long comp',
    });
    expect(getFlow10Identifier({ ...base, countryCode: 'US' })).toEqual({
      scheme: null,
      identifier: null,
    });
  });
});

describe('preferred routing identifier (res_partner.py:97-109)', () => {
  const base = {
    forceRecompute: false,
    routingScheme: null,
    routingEndpoint: null,
    countryCode: 'FR',
    proxyType: 'pdp',
    ctcValue: null,
    siren: null,
  };

  test('existing routing or a non-French partner delegates to the generic implementation', () => {
    expect(
      getPreferredRoutingIdentifierSuggestion({
        ...base,
        routingScheme: '0225',
        routingEndpoint: '123',
      }),
    ).toBeNull();
    expect(getPreferredRoutingIdentifierSuggestion({ ...base, countryCode: 'BE' })).toBeNull();
    expect(
      getPreferredRoutingIdentifierSuggestion({
        ...base,
        routingScheme: '0225',
        routingEndpoint: '123',
        forceRecompute: true,
        siren: '123456789',
      }),
    ).toEqual({ scheme: '0225', value: '123456789', key: 'FR_CTC' });
  });

  test('the PDP prefers FR_CTC, then SIREN, then nothing', () => {
    expect(
      getPreferredRoutingIdentifierSuggestion({
        ...base,
        ctcValue: '968515759',
        siren: '111111111',
      }),
    ).toEqual({ scheme: '0225', value: '968515759', key: 'FR_CTC' });
    expect(getPreferredRoutingIdentifierSuggestion({ ...base, siren: '111111111' })).toEqual({
      scheme: '0225',
      value: '111111111',
      key: 'FR_CTC',
    });
    expect(getPreferredRoutingIdentifierSuggestion(base)).toEqual({});
  });

  test('a Peppol company keeps the generic suggestion', () => {
    expect(
      getPreferredRoutingIdentifierSuggestion({ ...base, proxyType: 'peppol', siren: '111111111' }),
    ).toBeNull();
  });
});

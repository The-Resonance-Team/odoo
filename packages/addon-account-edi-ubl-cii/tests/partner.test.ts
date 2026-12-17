import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  cleanPeppolRoutingEndpoint,
  computeAvailableRoutingSchemes,
  computeRoutingIdentifier,
  getEdiBuilderFormat,
  getL10nDeStnr,
  getPeppolEdiFormat,
  getPeppolFormats,
  getSuggestedPeppolEdiFormat,
  getSuggestedUblCiiEdiFormat,
  getUblCiiEdiFormat,
  getUblCiiFormats,
  getUblCiiFormatsByCountry,
  inverseRoutingIdentifier,
  isUblFormat,
  isUneceCodeSupported,
  retrieveCustomerFromRoutingIdentifier,
  sanitizeUneceCodeVals,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/res_partner.py,
// uom_uom.py and res_company.py.

const customInfo = {
  ubl_no_country: { onPeppol: true, countries: false as const },
  peppol: { onPeppol: true, countries: ['NZ', 'AU'] },
  cii: { sequence: 90, onPeppol: false, countries: ['AU'] },
};

describe('UBL/CII format selections (res_partner.py:256-321)', () => {
  test('formats are the info keys, in order', () => {
    // account_edi_ubl_cii/tests/test_partner_routing_fields.py:88-126.
    expect(getUblCiiFormats(customInfo)).toEqual(['ubl_no_country', 'peppol', 'cii']);
  });

  test('formats are grouped by country', () => {
    const byCountry = getUblCiiFormatsByCountry(customInfo);
    expect(byCountry.NZ).toEqual(['peppol']);
    expect(byCountry.AU).toEqual(['peppol', 'cii']);
  });

  test('Peppol formats are the ones flagged on Peppol', () => {
    expect(getPeppolFormats(customInfo)).toEqual(['ubl_no_country', 'peppol']);
  });

  test('the suggested format is unique, then by sequence, then XRechnung for a Leitweg-ID', () => {
    // AU matches two formats; cii has the lower sequence (90).
    expect(getSuggestedUblCiiEdiFormat({ info: customInfo, countryCode: 'AU' })).toBe('cii');
    expect(getSuggestedUblCiiEdiFormat({ info: customInfo, countryCode: 'NZ' })).toBe('peppol');
    expect(getSuggestedUblCiiEdiFormat({ info: customInfo, countryCode: 'BE' })).toBeNull();
    expect(
      getSuggestedUblCiiEdiFormat({ info: customInfo, countryCode: 'AU', hasLeitwegId: true }),
    ).toBe('xrechnung');
  });

  test('the default info covers the seven partner formats', () => {
    expect(getUblCiiFormats(DEFAULT_UBL_CII_FORMATS_INFO)).toEqual([
      'ubl_bis3',
      'xrechnung',
      'ubl_a_nz',
      'nlcius',
      'ubl_sg',
      'facturx',
      'zugferd',
    ]);
    expect(getPeppolFormats(DEFAULT_UBL_CII_FORMATS_INFO)).toEqual([
      'ubl_bis3',
      'xrechnung',
      'nlcius',
    ]);
  });

  test('the Peppol suggestion falls back on UBL BIS3', () => {
    expect(getSuggestedPeppolEdiFormat({ info: customInfo, countryCode: 'AU' })).toBe('ubl_bis3');
    expect(getSuggestedPeppolEdiFormat({ info: customInfo, countryCode: 'NZ' })).toBe('peppol');
    expect(
      getPeppolEdiFormat({
        info: customInfo,
        countryCode: 'NZ',
        invoiceEdiFormat: 'cii',
      }),
    ).toBe('cii');
    expect(getPeppolEdiFormat({ info: customInfo, countryCode: 'BE' })).toBe('ubl_bis3');
  });

  test('a format is a UBL format when it is in the info', () => {
    expect(isUblFormat('cii', customInfo)).toBe(true);
    expect(isUblFormat('other', customInfo)).toBe(false);
    expect(isUblFormat(null, customInfo)).toBe(false);
  });

  test('the builder model per partner format', () => {
    expect(getEdiBuilderFormat('xrechnung')).toBe('account.edi.xml.ubl_de');
    expect(getEdiBuilderFormat('facturx')).toBe('account.edi.xml.cii');
    expect(getEdiBuilderFormat('zugferd')).toBe('account.edi.xml.cii');
    expect(getEdiBuilderFormat('ubl_a_nz')).toBe('account.edi.xml.ubl_a_nz');
    expect(getEdiBuilderFormat('nlcius')).toBe('account.edi.xml.ubl_nl');
    expect(getEdiBuilderFormat('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(getEdiBuilderFormat('ubl_sg')).toBe('account.edi.xml.ubl_sg');
    expect(getEdiBuilderFormat('other')).toBeNull();
  });

  test('a routing identifier becomes a partner search domain', () => {
    expect(
      retrieveCustomerFromRoutingIdentifier({ routingScheme: '0009', routingEndpoint: '1' }),
    ).toEqual({
      criteria: [
        {
          domain: [
            ['routing_scheme', '=', '0009'],
            ['routing_endpoint', '=', '1'],
          ],
        },
      ],
    });
    expect(retrieveCustomerFromRoutingIdentifier({ routingScheme: '0009' })).toBeUndefined();
  });
});

describe('routing identifier helpers (res_partner.py:156-224)', () => {
  test('a scheme and endpoint join with a colon', () => {
    expect(computeRoutingIdentifier({ routingScheme: '0009', routingEndpoint: '1' })).toBe(
      '0009:1',
    );
    expect(computeRoutingIdentifier({ routingScheme: '0009' })).toBeNull();
    expect(computeRoutingIdentifier({})).toBeNull();
  });

  test('the inverse parses SCHEME:ENDPOINT and rejects a bare value', () => {
    expect(inverseRoutingIdentifier('0009:123')).toEqual({
      ok: true,
      routingScheme: '0009',
      routingEndpoint: '123',
    });
    expect(inverseRoutingIdentifier('')).toEqual({
      ok: true,
      routingScheme: null,
      routingEndpoint: null,
    });
    expect(inverseRoutingIdentifier('ABC:')).toEqual({
      ok: true,
      routingScheme: null,
      routingEndpoint: null,
    });
    expect(inverseRoutingIdentifier('ABC')).toEqual({
      ok: false,
      message: "Routing identifier should be in the format 'SCHEME:ENDPOINT'.",
    });
  });

  test('deprecated schemes are hidden unless currently selected', () => {
    expect(
      computeAvailableRoutingSchemes({
        selections: [
          ['9925', 'Belgian VAT'],
          ['A', 'Deprecated A'],
          ['B', 'Deprecated B'],
        ],
        deprecatedSchemes: new Set(['A', 'B']),
        currentScheme: 'A',
      }),
    ).toEqual(['9925', 'A']);
  });

  test('Peppol endpoints are stripped of invalid characters and length-checked', () => {
    const electronicAddressSchemes = new Set(['0208']);
    expect(
      cleanPeppolRoutingEndpoint({
        scheme: '0208',
        value: '0477 472.701',
        electronicAddressSchemes,
        invalidChars: /[^0-9]/g,
      }),
    ).toEqual({ value: '0477472701', valid: true });
    const tooLong = '1'.repeat(51);
    expect(
      cleanPeppolRoutingEndpoint({
        scheme: '0208',
        value: tooLong,
        electronicAddressSchemes,
        invalidChars: /[^0-9]/g,
      }),
    ).toEqual({ value: tooLong, valid: false });
    expect(
      cleanPeppolRoutingEndpoint({
        scheme: '0208',
        value: 'x',
        electronicAddressSchemes,
        invalidChars: /[^0-9]/g,
        mode: 'setnull',
      }),
    ).toEqual({ value: null, valid: false });
    expect(
      cleanPeppolRoutingEndpoint({
        scheme: '9999',
        value: 'keep me',
        electronicAddressSchemes,
        invalidChars: /[^0-9]/g,
      }),
    ).toEqual({ value: 'keep me', valid: true });
  });
});

describe('UN/ECE codes (uom_uom.py:19-39)', () => {
  test('a provided code is uppercased, an absent one is untouched', () => {
    expect(sanitizeUneceCodeVals({ uneceCode: 'c62' })).toEqual({ uneceCode: 'C62' });
    expect(sanitizeUneceCodeVals({ uneceCode: null })).toEqual({ uneceCode: null });
    expect(sanitizeUneceCodeVals({})).toEqual({});
  });

  test('the fiscal country is in the UN/ECE list', () => {
    expect(isUneceCodeSupported('BE')).toBe(true);
    expect(isUneceCodeSupported('US')).toBe(true);
    expect(isUneceCodeSupported('XX')).toBe(false);
    expect(isUneceCodeSupported(null)).toBe(false);
  });
});

describe('German tax number (res_company.py:11-17)', () => {
  test('only a German company with l10n_de installed has a Steuernummer', () => {
    expect(
      getL10nDeStnr({ countryCode: 'DE', hasL10nDeStnrField: true, l10nDeStnr: '12/345' }),
    ).toBe('12/345');
    expect(
      getL10nDeStnr({ countryCode: 'DE', hasL10nDeStnrField: false, l10nDeStnr: '12/345' }),
    ).toBeNull();
    expect(
      getL10nDeStnr({ countryCode: 'FR', hasL10nDeStnrField: true, l10nDeStnr: '12/345' }),
    ).toBeNull();
  });
});

describe('getUblCiiEdiFormat (res_partner.py:305-307)', () => {
  test('the explicit format wins over the suggestion', () => {
    expect(
      getUblCiiEdiFormat({ info: customInfo, countryCode: 'NZ', invoiceEdiFormat: 'cii' }),
    ).toBe('cii');
    expect(getUblCiiEdiFormat({ info: customInfo, countryCode: 'NZ' })).toBe('peppol');
    expect(getUblCiiEdiFormat({ info: customInfo, countryCode: 'BE' })).toBeNull();
  });
});

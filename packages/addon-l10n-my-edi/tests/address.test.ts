import { describe, expect, test } from 'bun:test';

import {
  COUNTRY_CODE_MAP,
  countryCodeToAlpha3,
  countrySubentityCode,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py:11-39
// and :209-255 (Odoo 20 @ 67611077d3ee).

describe('country code map', () => {
  test('every alpha-2 code of the Odoo table is present', () => {
    // The Python dict literal has 250 entries.
    expect(Object.keys(COUNTRY_CODE_MAP)).toHaveLength(250);
  });

  test('alpha-2 codes map to the MyInvois alpha-3 codes', () => {
    expect(countryCodeToAlpha3('MY')).toBe('MYS');
    expect(countryCodeToAlpha3('US')).toBe('USA');
    expect(countryCodeToAlpha3('BN')).toBe('BRN');
    // Odoo's table also carries the non-ISO Kosovo code.
    expect(countryCodeToAlpha3('XK')).toBe('XKX');
    expect(countryCodeToAlpha3('ZZ')).toBeUndefined();
    expect(countryCodeToAlpha3(null)).toBeUndefined();
  });
});

describe('CountrySubentityCode (account_edi_xml_ubl_my.py:209-255)', () => {
  test('the MY- prefix is stripped from the state code', () => {
    expect(countrySubentityCode({ stateCode: 'MY-01', countryCode: 'MY', tin: 'C1' })).toBe('01');
    expect(countrySubentityCode({ stateCode: 'JHR', countryCode: 'MY', tin: 'C1' })).toBe('JHR');
  });

  test('general public partners use 17', () => {
    expect(
      countrySubentityCode({
        stateCode: 'MY-01',
        countryCode: 'MY',
        tin: 'EI00000000010',
        identificationNumber: 'NA',
      }),
    ).toBe('17');
  });

  test('the general public special case needs both the TIN and the NA number', () => {
    expect(
      countrySubentityCode({
        stateCode: 'MY-01',
        countryCode: 'MY',
        tin: 'EI00000000010',
        identificationNumber: '202001234567',
      }),
    ).toBe('01');
  });

  test('non-Malaysian partners use 17', () => {
    expect(countrySubentityCode({ stateCode: 'NY', countryCode: 'US', tin: 'C1' })).toBe('17');
  });

  test('a missing country counts as non-Malaysian, a missing state gives an empty node', () => {
    expect(countrySubentityCode({ stateCode: 'NY' })).toBe('17');
    expect(countrySubentityCode({ countryCode: 'MY', tin: 'C1' })).toBe('');
  });
});

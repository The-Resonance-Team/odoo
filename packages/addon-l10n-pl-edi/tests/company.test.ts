import { describe, expect, test } from 'bun:test';

import {
  PL_ADDRESS_FORMAT,
  addressFormatWithoutCountryName,
  displayAddress,
  isKsefRegisterEnabled,
  suggestedInvoiceEdiFormat,
} from '@odoo/addon-l10n-pl-edi';

// res_company.py:17-22, res_partner.py:7-20 and base res_partner.py:1309-1341.
describe('company and partner country helpers', () => {
  test('the KSeF register is enabled iff a certificate is set', () => {
    expect(isKsefRegisterEnabled(true)).toBe(true);
    expect(isKsefRegisterEnabled(false)).toBe(false);
  });

  test('a Polish partner suggests the FA(3) format', () => {
    expect(suggestedInvoiceEdiFormat('PL')).toBe('fa3_pl');
    expect(suggestedInvoiceEdiFormat('DE')).toBeUndefined();
    expect(suggestedInvoiceEdiFormat(null)).toBeUndefined();
  });

  test('the country line is dropped from the address format', () => {
    expect(addressFormatWithoutCountryName(PL_ADDRESS_FORMAT)).toBe(
      '%(street)s\n%(street2)s\n%(zip)s %(city)s',
    );
    // every occurrence of the country line is replaced, like Python's str.replace
    expect(addressFormatWithoutCountryName('x\n%(country_name)s y\n%(country_name)s')).toBe('x y');
  });
});

describe('displayAddress (base res_partner.py:1328-1341)', () => {
  const partner = {
    street: 'Partner St. 5',
    street2: null,
    zip: '30-001',
    city: 'Krakow',
    countryName: 'Poland',
  };

  test('the inline address without name or country', () => {
    expect(
      displayAddress(addressFormatWithoutCountryName(PL_ADDRESS_FORMAT), partner, {
        withoutName: true,
        separator: ' ',
      }),
    ).toBe('Partner St. 5 30-001 Krakow');
  });

  test('the multiline address with country', () => {
    expect(displayAddress(PL_ADDRESS_FORMAT, partner, { separator: '\n' })).toBe(
      'Partner St. 5\n30-001 Krakow\nPoland',
    );
  });

  test('a parent name is prepended unless withoutName', () => {
    expect(
      displayAddress('%(street)s', { ...partner, parentName: 'ACME' }, { separator: ' ' }),
    ).toBe('ACME Partner St. 5');
    expect(
      displayAddress(
        '%(street)s',
        { ...partner, parentName: 'ACME' },
        {
          withoutName: true,
          separator: ' ',
        },
      ),
    ).toBe('Partner St. 5');
  });

  test('repeated spaces collapse and empty lines are dropped', () => {
    expect(
      displayAddress(
        '%(street)s\n%(street2)s\n%(city)s',
        {
          street: 'A  B',
          street2: '',
          city: 'Krakow',
        },
        { separator: ' ' },
      ),
    ).toBe('A B Krakow');
  });
});

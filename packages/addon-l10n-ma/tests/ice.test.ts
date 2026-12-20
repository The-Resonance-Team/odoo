import { describe, expect, test } from 'bun:test';

import {
  addressFormHidesIce,
  addressFormShowsIce,
  addressIceValues,
  checkoutAdditionalIdentifiersMetadata,
  companyDetailsWithIce,
  ICE_IDENTIFIER,
  ICE_WARNING,
  isMoroccoFiscalCountry,
} from '@odoo/addon-l10n-ma';

describe('company document layout ICE (base_document_layout.py:10-20)', () => {
  test('appends the ICE only for a Moroccan company with an ICE', () => {
    expect(companyDetailsWithIce('Acme', 'MA', '001561191000066')).toBe(
      'Acme<br> ICE: 001561191000066',
    );
  });

  test('leaves the details unchanged otherwise', () => {
    expect(companyDetailsWithIce('Acme', 'FR', '001561191000066')).toBe('Acme');
    expect(companyDetailsWithIce('Acme', 'MA', null)).toBe('Acme');
    expect(companyDetailsWithIce('Acme', 'MA', '')).toBe('Acme');
    expect(companyDetailsWithIce('Acme', null, '001561191000066')).toBe('Acme');
  });

  test('escapes the ICE like Markup % does', () => {
    expect(companyDetailsWithIce('Acme', 'MA', `A<&>'B"`)).toBe(
      'Acme<br> ICE: A&lt;&amp;&gt;&#39;B&#34;',
    );
  });
});

describe('portal address ICE (controllers/portal.py:6-33)', () => {
  test('the fiscal country check compares the company country code to MA', () => {
    expect(isMoroccoFiscalCountry('MA')).toBe(true);
    expect(isMoroccoFiscalCountry('FR')).toBe(false);
    expect(isMoroccoFiscalCountry(null)).toBe(false);
    expect(isMoroccoFiscalCountry(undefined)).toBe(false);
  });

  test('checkout metadata drops MA_ICE without mutating the input', () => {
    const metadata = { MA_ICE: '001561191000066', VAT: 'FR123' };
    expect(checkoutAdditionalIdentifiersMetadata(metadata)).toEqual({ VAT: 'FR123' });
    expect(metadata).toEqual({ MA_ICE: '001561191000066', VAT: 'FR123' });
    expect(ICE_IDENTIFIER).toBe('MA_ICE');
  });

  test('address values are only added for a MA address or MA fiscal country', () => {
    expect(
      addressIceValues({
        countryCode: 'FR',
        fiscalCountryCode: 'FR',
        currentIce: '001561191000066',
        canEditCommercialFields: true,
      }),
    ).toBeNull();
    expect(
      addressIceValues({
        countryCode: 'MA',
        fiscalCountryCode: 'FR',
        currentIce: '001561191000066',
        canEditCommercialFields: true,
      }),
    ).toEqual({ currentIce: '001561191000066', iceWarning: '' });
    expect(
      addressIceValues({
        countryCode: 'FR',
        fiscalCountryCode: 'MA',
        currentIce: null,
        canEditCommercialFields: true,
      }),
    ).toEqual({ currentIce: null, iceWarning: '' });
  });

  test('the warning appears only when an ICE exists and commercial fields are locked', () => {
    const base = { countryCode: 'MA', fiscalCountryCode: 'MA', currentIce: '001561191000066' };
    expect(addressIceValues({ ...base, canEditCommercialFields: false })).toEqual({
      currentIce: '001561191000066',
      iceWarning: ICE_WARNING,
    });
    expect(ICE_WARNING).toBe(
      "Modifying the ICE number is not allowed once documents have been issued for your account. Please contact us directly if that's what you intend to do.",
    );
    expect(addressIceValues({ ...base, canEditCommercialFields: true })?.iceWarning).toBe('');
    expect(
      addressIceValues({
        countryCode: 'MA',
        fiscalCountryCode: 'MA',
        currentIce: null,
        canEditCommercialFields: false,
      })?.iceWarning,
    ).toBe('');
  });

  test('the view predicates: render for the MA fiscal country, hide for a non-MA address', () => {
    expect(addressFormShowsIce('MA')).toBe(true);
    expect(addressFormShowsIce('FR')).toBe(false);
    expect(addressFormShowsIce(null)).toBe(false);
    expect(addressFormHidesIce('MA')).toBe(false);
    expect(addressFormHidesIce('FR')).toBe(true);
    expect(addressFormHidesIce(null)).toBe(true);
  });
});

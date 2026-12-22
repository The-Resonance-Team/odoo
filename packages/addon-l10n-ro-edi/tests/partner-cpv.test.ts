import { describe, expect, test } from 'bun:test';

import {
  cpvDisplayName,
  computeRoPartnerIsCompany,
  getCiusroEdiBuilder,
  getCiusroUblFormatsInfo,
  getPreferredRoutingIdentifierVals,
  splitVatRo,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/{res_partner,cpv_code}.py.

describe('preferred routing identifier (res_partner.py:12-19)', () => {
  test('an existing value wins', () => {
    expect(
      getPreferredRoutingIdentifierVals({
        vals: { scheme: '0204', value: 'RO1' },
        forceRecompute: true,
        countryCode: 'RO',
        roEn: '123',
      }),
    ).toEqual({ scheme: '0204', value: 'RO1' });
  });

  test('a Romanian company registry number uses scheme 9947', () => {
    expect(
      getPreferredRoutingIdentifierVals({
        vals: null,
        forceRecompute: true,
        countryCode: 'RO',
        roEn: '1234567897',
      }),
    ).toEqual({ scheme: '9947', value: '1234567897' });
  });

  test('the fallback needs a forced recompute, Romania and an RO_EN', () => {
    expect(
      getPreferredRoutingIdentifierVals({ vals: null, countryCode: 'RO', roEn: '123' }),
    ).toBeNull();
    expect(
      getPreferredRoutingIdentifierVals({
        vals: null,
        forceRecompute: true,
        countryCode: 'SA',
        roEn: '123',
      }),
    ).toBeNull();
    expect(
      getPreferredRoutingIdentifierVals({
        vals: null,
        forceRecompute: true,
        countryCode: 'RO',
      }),
    ).toBeNull();
  });
});

describe('format selections (res_partner.py:21-31)', () => {
  test('ciusro selects the ubl_ro builder', () => {
    expect(getCiusroEdiBuilder('ciusro')).toBe('account.edi.xml.ubl_ro');
    expect(getCiusroEdiBuilder('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(getCiusroEdiBuilder('unknown')).toBeNull();
  });

  test('ciusro is registered for Romania next to the default formats', () => {
    const info = getCiusroUblFormatsInfo();
    expect(info.ciusro).toEqual({ countries: ['RO'] });
    expect(info.ubl_bis3).toBeDefined();
  });
});

describe('Romanian company compute (res_partner.py:33-42)', () => {
  test('splitVatRo cleans and strips one RO prefix', () => {
    expect(splitVatRo('RO1234567897')).toBe('1234567897');
    expect(splitVatRo(' ro 123 456 7897 ')).toBe('1234567897');
    expect(splitVatRo('1234567897')).toBe('1234567897');
    expect(splitVatRo('RORO123')).toBe('RO123');
    expect(splitVatRo('/')).toBe('');
  });

  test('natural-person TINs are never companies', () => {
    let called = false;
    const isValidVat = () => {
      called = true;
      return true;
    };
    expect(
      computeRoPartnerIsCompany({ vat: 'RO1850101123456', countryCode: 'RO', isValidVat }),
    ).toBe(false);
    expect(
      computeRoPartnerIsCompany({ vat: 'RO9000123456789', countryCode: 'RO', isValidVat }),
    ).toBe(false);
    expect(called).toBe(false);
  });

  test('other Romanian partners follow the VAT validator', () => {
    expect(
      computeRoPartnerIsCompany({
        vat: 'RO1234567897',
        countryCode: 'RO',
        isValidVat: () => true,
      }),
    ).toBe(true);
    expect(
      computeRoPartnerIsCompany({
        vat: 'RO1234567897',
        countryCode: 'RO',
        isValidVat: () => false,
      }),
    ).toBe(false);
  });

  test('non-Romanian partners are left to the base compute', () => {
    expect(
      computeRoPartnerIsCompany({
        vat: 'SA300000000000003',
        countryCode: 'SA',
        isValidVat: () => true,
      }),
    ).toBeNull();
    expect(
      computeRoPartnerIsCompany({ vat: null, countryCode: 'RO', isValidVat: () => true }),
    ).toBeNull();
  });
});

describe('CPV display name (cpv_code.py:17-19)', () => {
  test('code and optional name', () => {
    expect(cpvDisplayName('03000000-1', 'Produse agricole')).toBe('03000000-1 Produse agricole');
    expect(cpvDisplayName('03000000-1')).toBe('03000000-1 ');
    expect(cpvDisplayName('03000000-1', null)).toBe('03000000-1 ');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  SK_ENTERPRISE_IDENTIFIER,
  SK_INCOME_TAX_IDENTIFIER,
  skCompanyIncomeTaxIdFromIdentifier,
  skIncomeTaxIdInverse,
  skInvoiceEnterpriseNumberVisible,
  skInvoiceTradeRegistryVisible,
  skLayoutEnterpriseNumberVisible,
  skLayoutHideVatRegistryInAddressList,
  skLayoutIncomeTaxIdVisible,
} from '@odoo/addon-l10n-sk';

describe('income tax id synchronization (l10n_sk res_company.py:12-15, res_partner.py:11-15)', () => {
  test('identifier keys', () => {
    expect(SK_INCOME_TAX_IDENTIFIER).toBe('SK_TIN');
    expect(SK_ENTERPRISE_IDENTIFIER).toBe('SK_EN');
  });

  test('company inverse writes the identifier when it differs', () => {
    expect(skIncomeTaxIdInverse(null, '1234567890')).toEqual({
      kind: 'set',
      identifier: 'SK_TIN',
      value: '1234567890',
    });
    expect(skIncomeTaxIdInverse('111', '1234567890')).toEqual({
      kind: 'set',
      identifier: 'SK_TIN',
      value: '1234567890',
    });
  });

  test('company inverse is a no-op when equal and removes on empty', () => {
    expect(skIncomeTaxIdInverse('1234567890', '1234567890')).toEqual({ kind: 'none' });
    expect(skIncomeTaxIdInverse(undefined, null)).toEqual({ kind: 'none' });
    expect(skIncomeTaxIdInverse('1234567890', '')).toEqual({
      kind: 'remove',
      identifier: 'SK_TIN',
    });
    expect(skIncomeTaxIdInverse('1234567890', null)).toEqual({
      kind: 'remove',
      identifier: 'SK_TIN',
    });
  });

  test('partner inverse copies a non-empty identifier only', () => {
    expect(skCompanyIncomeTaxIdFromIdentifier('1234567890', null)).toBe('1234567890');
    expect(skCompanyIncomeTaxIdFromIdentifier('1234567890', '111')).toBe('1234567890');
    expect(skCompanyIncomeTaxIdFromIdentifier('1234567890', '1234567890')).toBeUndefined();
    expect(skCompanyIncomeTaxIdFromIdentifier(null, '111')).toBeUndefined();
    expect(skCompanyIncomeTaxIdFromIdentifier('', '111')).toBeUndefined();
  });
});

describe('report identifier lines (l10n_sk views)', () => {
  test('invoice ID line needs the enterprise number and an SK company', () => {
    expect(skInvoiceEnterpriseNumberVisible('123', 'SK')).toBe(true);
    expect(skInvoiceEnterpriseNumberVisible('123', 'CZ')).toBe(false);
    expect(skInvoiceEnterpriseNumberVisible(null, 'SK')).toBe(false);
    expect(skInvoiceEnterpriseNumberVisible('', 'SK')).toBe(false);
  });

  test('invoice trade registry line needs a registry and an SK company', () => {
    expect(skInvoiceTradeRegistryVisible('OR 123', 'SK')).toBe(true);
    expect(skInvoiceTradeRegistryVisible('OR 123', 'CZ')).toBe(false);
    expect(skInvoiceTradeRegistryVisible(null, 'SK')).toBe(false);
  });

  test('layout lines read the fiscal country', () => {
    expect(skLayoutEnterpriseNumberVisible('123', 'SK')).toBe(true);
    expect(skLayoutEnterpriseNumberVisible('123', null)).toBe(false);
    expect(skLayoutIncomeTaxIdVisible('1234567890', 'SK')).toBe(true);
    expect(skLayoutIncomeTaxIdVisible('1234567890', 'CZ')).toBe(false);
    expect(skLayoutIncomeTaxIdVisible(null, 'SK')).toBe(false);
  });

  test('the folder layout hides the address-list identifiers', () => {
    expect(skLayoutHideVatRegistryInAddressList(true)).toBe(true);
    expect(skLayoutHideVatRegistryInAddressList(false)).toBe(false);
  });
});

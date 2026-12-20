import { describe, expect, test } from 'bun:test';

import {
  CR_ACCOUNTS,
  crAccountByCode,
  crAccountByXmlid,
  crAccountCodeFromXmlid,
  crAccountTaxClosure,
  crAccountXmlidForCode,
  crAccountsByType,
  CrDataError,
  crTaxByXmlid,
  crTaxesByTypeUse,
  crTaxGroupByXmlid,
  crTaxRepartitionAccountXmlids,
} from '@odoo/addon-l10n-cr';

const thrown = (run: () => unknown): CrDataError => {
  try {
    run();
  } catch (error) {
    return error as CrDataError;
  }
  throw new Error('expected the helper to throw');
};

describe('CR chart lookups (l10n_cr data)', () => {
  test('xmlid and code round-trip for every account row', () => {
    for (const row of CR_ACCOUNTS) {
      expect(crAccountXmlidForCode(row.code)).toBe(row.xmlid);
      expect(crAccountCodeFromXmlid(row.xmlid)).toBe(row.code);
    }
  });

  test('the xmlid convention is the template prefix plus dots as underscores', () => {
    expect(crAccountXmlidForCode('0.112001')).toBe('account_account_template_0_112001');
    expect(crAccountCodeFromXmlid('account_account_template_0_212101')).toBe('0.212101');
    expect(crAccountCodeFromXmlid('base.cr')).toBeNull();
    expect(crAccountCodeFromXmlid('account_account_template_not_a_code')).toBeNull();
  });

  test('a malformed code fails closed', () => {
    const error = thrown(() => crAccountXmlidForCode('0-112001'));
    expect(error).toBeInstanceOf(CrDataError);
    expect(error.code).toBe('invalid_account_code');
    expect(error.message).toContain('0-112001');
  });

  test('account lookups by code and xmlid', () => {
    expect(crAccountByCode('0.212101')?.xmlid).toBe('account_account_template_0_212101');
    expect(crAccountByXmlid('account_account_template_0_410001')?.code).toBe('0.410001');
    expect(crAccountByCode('9.999999')).toBeUndefined();
    expect(crAccountByXmlid('account_account_template_9_999999')).toBeUndefined();
  });

  test('tax and tax group lookups by xmlid', () => {
    expect(crTaxByXmlid('account_tax_template_IV_0')?.typeTaxUse).toBe('sale');
    expect(crTaxByXmlid('account_tax_template_IV_1')?.typeTaxUse).toBe('purchase');
    expect(crTaxByXmlid('missing')).toBeUndefined();
    expect(crTaxGroupByXmlid('tax_group_13')?.countryCode).toBe('CR');
    expect(crTaxGroupByXmlid('missing')).toBeUndefined();
  });

  test('accounts and taxes filter by Odoo type columns', () => {
    expect(crAccountsByType('asset_receivable')).toHaveLength(10);
    expect(crAccountsByType('equity')).toHaveLength(11);
    expect(crAccountsByType('unknown')).toEqual([]);
    expect(crTaxesByTypeUse('sale').map((tax) => tax.xmlid)).toEqual(['account_tax_template_IV_0']);
    expect(crTaxesByTypeUse('purchase').map((tax) => tax.xmlid)).toEqual([
      'account_tax_template_IV_1',
    ]);
    expect(crTaxesByTypeUse('none')).toEqual([]);
  });

  test('the tax repartition account is the sales tax payable account', () => {
    expect(crTaxRepartitionAccountXmlids()).toEqual(['account_account_template_0_212101']);
  });

  test('the tax account closure adds the account carrying tax_ids', () => {
    expect(crAccountTaxClosure().map((row) => row.code)).toEqual(['0.212101', '0.410001']);
    expect(crAccountTaxClosure().map((row) => row.accountType)).toEqual([
      'liability_current',
      'income_other',
    ]);
  });
});

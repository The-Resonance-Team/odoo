import { describe, expect, test } from 'bun:test';

import {
  KR_ACCOUNTS,
  KR_PARENT_ACCOUNT_XMLIDS,
  krAccountParentXmlid,
  krChartTemplateDefaults,
  type KrTemplateDefaultValue,
} from '@odoo/addon-l10n-kr';

function refOf(value: KrTemplateDefaultValue | undefined): { model: string; xmlid: string } {
  if (value?.kind !== 'ref') throw new Error('expected a ref default');
  return { model: value.model, xmlid: value.xmlid };
}

describe('KR chart-template defaults (template_kr.py)', () => {
  const defaults = krChartTemplateDefaults();

  test('code_digits is 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('the company row has all 23 template fields', () => {
    expect(Object.keys(defaults.company)).toHaveLength(23);
    expect(defaults.company['anglo_saxon_accounting']).toEqual({
      kind: 'literal',
      value: true,
    });
    expect(refOf(defaults.company['receivable_account_id'])).toEqual({
      model: 'account.account',
      xmlid: 'l10n_kr_103100',
    });
    expect(refOf(defaults.company['payable_account_id'])).toEqual({
      model: 'account.account',
      xmlid: 'l10n_kr_210210',
    });
    expect(refOf(defaults.company['account_fiscal_country_id'])).toEqual({
      model: 'res.country',
      xmlid: 'base.kr',
    });
    expect(defaults.company['bank_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '10114',
    });
    expect(defaults.company['cash_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '10110',
    });
    expect(defaults.company['transfer_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '10118',
    });
    expect(refOf(defaults.company['transfer_account_id']).xmlid).toBe('l10n_kr_101180');
    expect(refOf(defaults.company['deferred_revenue_account_id']).xmlid).toBe('l10n_kr_210960');
  });

  test('ten account rows override stock variation and asset accounts', () => {
    expect(Object.keys(defaults.accounts)).toHaveLength(10);
    expect(refOf(defaults.accounts['l10n_kr_115110']?.['account_stock_variation_id']).xmlid).toBe(
      'l10n_kr_451000',
    );
    expect(refOf(defaults.accounts['l10n_kr_115310']?.['account_stock_variation_id']).xmlid).toBe(
      'l10n_kr_453000',
    );
    expect(
      refOf(defaults.accounts['l10n_kr_122210']?.['asset_depreciation_account_id']).xmlid,
    ).toBe('l10n_kr_122211');
    expect(refOf(defaults.accounts['l10n_kr_124910']?.['asset_expense_account_id']).xmlid).toBe(
      'l10n_kr_826300',
    );
  });

  test('the bank and cash journals point at the KR liquidity accounts', () => {
    expect(refOf(defaults.journals['bank']?.['default_account_id']).xmlid).toBe('l10n_kr_101140');
    expect(defaults.journals['cash']?.['name']).toEqual({
      kind: 'text',
      value: { en_US: 'Cash' },
    });
    expect(defaults.journals['cash']?.['type']).toEqual({ kind: 'literal', value: 'cash' });
    expect(refOf(defaults.journals['cash']?.['default_account_id']).xmlid).toBe('l10n_kr_101110');
  });

  test('every ref target resolves in the shipped bundle', () => {
    const accountXmlids = new Set(KR_ACCOUNTS.map((account) => account.xmlid));
    for (const fields of [
      defaults.company,
      ...Object.values(defaults.accounts),
      ...Object.values(defaults.journals),
    ]) {
      for (const value of Object.values(fields)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
        else expect(value.xmlid).toBe('base.kr');
      }
    }
  });

  test('fails closed on a bundle missing a referenced account or the country', () => {
    const withoutAccount = KR_ACCOUNTS.filter((account) => account.xmlid !== 'l10n_kr_906000');
    expect(() => krChartTemplateDefaults(withoutAccount)).toThrow(
      /unknown template default target: company\.income_currency_exchange_account_id/,
    );
    expect(() => krChartTemplateDefaults(KR_ACCOUNTS, [])).toThrow(/res.country base.kr/);
  });

  test('_get_account_parent_xmlid only maps the KR liquidity prefixes', () => {
    expect(KR_PARENT_ACCOUNT_XMLIDS).toEqual({
      '10110': 'l10n_kr_101100',
      '10114': 'l10n_kr_101100',
      '10118': 'l10n_kr_101100',
    });
    expect(krAccountParentXmlid('10110')).toBe('l10n_kr_101100');
    expect(krAccountParentXmlid('10114')).toBe('l10n_kr_101100');
    expect(krAccountParentXmlid('10118')).toBe('l10n_kr_101100');
    // The KR branch returns dict.get() directly: no super() fallback.
    expect(krAccountParentXmlid('10111')).toBeNull();
    expect(krAccountParentXmlid('')).toBeNull();
  });
});

import { describe, expect, test } from 'bun:test';

import {
  UG_ACCOUNTS,
  ugChartTemplateDefaults,
  UgTemplateTargetError,
  type UgTemplateDefaultValue,
} from '@odoo/addon-l10n-ug';

const refOf = (value: UgTemplateDefaultValue | undefined): string | null =>
  value?.kind === 'ref' ? `${value.model}:${value.xmlid}` : null;

describe('ugChartTemplateDefaults (template_ug.py)', () => {
  const defaults = ugChartTemplateDefaults();

  test('no code_digits: Odoo default 6', () => {
    // template_ug.py:8-10 returns {} from _get_ug_template_data.
    expect(defaults.codeDigits).toBe('6');
  });

  test('21 company defaults, all from _get_ug_res_company', () => {
    expect(Object.keys(defaults.company)).toHaveLength(21);
    expect(defaults.company['angloSaxonAccounting']).toEqual({ kind: 'literal', value: true });
    expect(defaults.company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '3528' });
    expect(defaults.company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '3528' });
    expect(defaults.company['transferAccountCodePrefix']).toEqual({
      kind: 'literal',
      value: '3528',
    });
    expect(defaults.company['fiscalyearLastDay']).toEqual({ kind: 'literal', value: '30' });
    expect(defaults.company['fiscalyearLastMonth']).toEqual({ kind: 'literal', value: '6' });
  });

  test('company account and tax references resolve to the template xmlids', () => {
    expect(refOf(defaults.company['accountFiscalCountryId'])).toBe('res.country:base.ug');
    expect(refOf(defaults.company['accountDefaultPosReceivableAccountId'])).toBe(
      'account.account:3528',
    );
    expect(refOf(defaults.company['incomeCurrencyExchangeAccountId'])).toBe(
      'account.account:221018',
    );
    expect(refOf(defaults.company['expenseCurrencyExchangeAccountId'])).toBe(
      'account.account:221018',
    );
    expect(refOf(defaults.company['accountJournalEarlyPayDiscountLossAccountId'])).toBe(
      'account.account:221019',
    );
    expect(refOf(defaults.company['accountJournalEarlyPayDiscountGainAccountId'])).toBe(
      'account.account:191001',
    );
    expect(refOf(defaults.company['accountSaleTaxId'])).toBe('account.tax:sale_vat_18');
    expect(refOf(defaults.company['accountPurchaseTaxId'])).toBe('account.tax:purchase_vat_18');
    expect(refOf(defaults.company['deferredExpenseAccountId'])).toBe('account.account:352809');
    expect(refOf(defaults.company['deferredRevenueAccountId'])).toBe('account.account:411726');
    expect(refOf(defaults.company['expenseAccountId'])).toBe('account.account:2240');
    expect(refOf(defaults.company['incomeAccountId'])).toBe('account.account:1420');
    expect(refOf(defaults.company['receivableAccountId'])).toBe('account.account:3528');
    expect(refOf(defaults.company['payableAccountId'])).toBe('account.account:4117');
    expect(refOf(defaults.company['accountStockValuationId'])).toBe('account.account:320114');
  });

  test('the only account override links stock valuation to net inventory change', () => {
    expect(Object.keys(defaults.accounts)).toEqual(['320114']);
    expect(refOf(defaults.accounts['320114']?.['accountStockVariationId'])).toBe(
      'account.account:2291',
    );
  });

  test('every reference target exists in the shipped bundle', () => {
    expect(() => ugChartTemplateDefaults()).not.toThrow();
  });

  test('a bundle missing a target fails closed with its model and xmlid', () => {
    const withoutAutomation = UG_ACCOUNTS.filter((a) => a.xmlid !== '2291');
    expect(() => ugChartTemplateDefaults(withoutAutomation)).toThrow(UgTemplateTargetError);
    try {
      ugChartTemplateDefaults(withoutAutomation);
    } catch (error) {
      expect(error).toBeInstanceOf(UgTemplateTargetError);
      expect((error as UgTemplateTargetError).model).toBe('account.account');
      expect((error as UgTemplateTargetError).xmlid).toBe('2291');
      expect((error as UgTemplateTargetError).where).toBe('account.320114.accountStockVariationId');
    }
  });
});

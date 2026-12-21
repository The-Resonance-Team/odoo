import { describe, expect, test } from 'bun:test';

import {
  EG_ACCOUNTS,
  EG_TAXES,
  EG_TAX_GROUPS,
  EgLocalizationError,
  chartCompanyXmlid,
  egChartTemplateDefaults,
  egOutstandingAccounts,
  type EgTemplateDefaultValue,
  type EgTemplateRefModel,
} from '@odoo/addon-l10n-eg';

const literal = (value: string | boolean | number): EgTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US?: string }): EgTemplateDefaultValue => ({ kind: 'text', value });
const ref = (model: EgTemplateRefModel, xmlid: string): EgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const account = (xmlid: string): EgTemplateDefaultValue => ref('account.account', xmlid);

const thrown = (run: () => unknown): EgLocalizationError => {
  try {
    run();
  } catch (error) {
    return error as EgLocalizationError;
  }
  throw new Error('expected the mapping to throw');
};

describe('egChartTemplateDefaults (l10n_eg template_eg.py)', () => {
  test('pins the template data code_digits', () => {
    expect(egChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('pins every res.company default with its xmlid target', () => {
    const company = egChartTemplateDefaults().company;
    expect(Object.keys(company)).toEqual([
      'accountFiscalCountryId',
      'bankAccountCodePrefix',
      'transferAccountId',
      'accountDefaultPosReceivableAccountId',
      'incomeCurrencyExchangeAccountId',
      'expenseCurrencyExchangeAccountId',
      'accountJournalSuspenseAccountId',
      'accountJournalEarlyPayDiscountLossAccountId',
      'accountJournalEarlyPayDiscountGainAccountId',
      'defaultCashDifferenceIncomeAccountId',
      'defaultCashDifferenceExpenseAccountId',
      'accountSaleTaxId',
      'accountPurchaseTaxId',
      'expenseAccountId',
      'incomeAccountId',
      'receivableAccountId',
      'payableAccountId',
      'taxCalculationRoundingMethod',
      'accountCashBasisBaseAccountId',
      'accountStockValuationId',
      'deferredExpenseAccountId',
      'deferredRevenueAccountId',
    ]);
    const refs: [string, EgTemplateRefModel, string][] = [
      ['accountFiscalCountryId', 'res.country', 'base.eg'],
      ['transferAccountId', 'account.account', 'egy_account_160700'],
      ['accountDefaultPosReceivableAccountId', 'account.account', 'egy_account_150200'],
      ['incomeCurrencyExchangeAccountId', 'account.account', 'egy_account_510200'],
      ['expenseCurrencyExchangeAccountId', 'account.account', 'egy_account_430700'],
      ['accountJournalSuspenseAccountId', 'account.account', 'egy_account_160103'],
      ['accountJournalEarlyPayDiscountLossAccountId', 'account.account', 'egy_account_430800'],
      ['accountJournalEarlyPayDiscountGainAccountId', 'account.account', 'egy_account_510400'],
      ['defaultCashDifferenceIncomeAccountId', 'account.account', 'egy_account_990100'],
      ['defaultCashDifferenceExpenseAccountId', 'account.account', 'egy_account_990200'],
      ['accountSaleTaxId', 'account.tax', 'eg_standard_sale_14'],
      ['accountPurchaseTaxId', 'account.tax', 'eg_standard_purchase_14'],
      ['expenseAccountId', 'account.account', 'egy_account_424800'],
      ['incomeAccountId', 'account.account', 'egy_account_500100'],
      ['receivableAccountId', 'account.account', 'egy_account_150100'],
      ['payableAccountId', 'account.account', 'egy_account_220100'],
      ['accountCashBasisBaseAccountId', 'account.account', 'egy_account_210802'],
      ['accountStockValuationId', 'account.account', 'egy_account_120100'],
      ['deferredExpenseAccountId', 'account.account', 'egy_account_131300'],
      ['deferredRevenueAccountId', 'account.account', 'egy_account_230100'],
    ];
    for (const [field, model, xmlid] of refs) {
      expect(company[field]).toEqual(ref(model, xmlid));
    }
    expect(company.bankAccountCodePrefix).toEqual(literal('160'));
    expect(company.taxCalculationRoundingMethod).toEqual(literal('round_per_line'));
  });

  test('pins the TA and IFRS journals and the bank default account', () => {
    expect(egChartTemplateDefaults().journals).toEqual({
      tax_adjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        sequence: literal(10),
        showOnDashboard: literal(true),
      },
      ifrs: {
        name: text({ en_US: 'IFRS 16' }),
        code: literal('IFRS'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      bank: { defaultAccountId: account('egy_account_160100') },
    });
  });

  test('pins the account-to-account defaults', () => {
    expect(egChartTemplateDefaults().accounts).toEqual({
      egy_account_110800: {
        assetDepreciationAccountId: account('egy_account_110800'),
        assetExpenseAccountId: account('egy_account_424000'),
      },
      egy_account_111000: {
        assetDepreciationAccountId: account('egy_account_111000'),
        assetExpenseAccountId: account('egy_account_424100'),
      },
      egy_account_111200: {
        assetDepreciationAccountId: account('egy_account_111200'),
        assetExpenseAccountId: account('egy_account_424200'),
      },
      egy_account_110200: {
        assetDepreciationAccountId: account('egy_account_110200'),
        assetExpenseAccountId: account('egy_account_411902'),
      },
      egy_account_110300: {
        assetDepreciationAccountId: account('egy_account_110300'),
        assetExpenseAccountId: account('egy_account_424300'),
      },
      egy_account_110400: {
        assetDepreciationAccountId: account('egy_account_110400'),
        assetExpenseAccountId: account('egy_account_424400'),
      },
      egy_account_111600: {
        assetDepreciationAccountId: account('egy_account_111600'),
        assetExpenseAccountId: account('egy_account_424500'),
      },
      egy_account_110500: {
        assetDepreciationAccountId: account('egy_account_110500'),
        assetExpenseAccountId: account('egy_account_424600'),
      },
      egy_account_120100: {
        accountStockExpenseId: account('egy_account_400300'),
        accountStockVariationId: account('egy_account_400400'),
      },
    });
  });

  test('every xmlid target is a record of the EG bundle', () => {
    const defaults = egChartTemplateDefaults();
    const accountXmlids = new Set(EG_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(EG_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      EG_TAX_GROUPS.map((row) => 'base.' + row.countryCode.toLowerCase()),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = EG_ACCOUNTS.filter((row) => row.xmlid !== 'egy_account_220100');
    const error = thrown(() => egChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(EgLocalizationError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account egy_account_220100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = EG_TAXES.filter((row) => row.xmlid !== 'eg_standard_sale_14');
    const error = thrown(() => egChartTemplateDefaults(EG_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax eg_standard_sale_14');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutBank = EG_ACCOUNTS.filter((row) => row.xmlid !== 'egy_account_160100');
    const error = thrown(() => egChartTemplateDefaults(withoutBank));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => egChartTemplateDefaults(EG_ACCOUNTS, EG_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.eg');
  });
});

describe('outstanding accounts (template_eg.py:84-114)', () => {
  test('company_xmlid keeps a module prefix and namespaces a bare xmlid', () => {
    expect(chartCompanyXmlid('account_journal_payment_debit_account_id', 7)).toBe(
      'account.7_account_journal_payment_debit_account_id',
    );
    expect(chartCompanyXmlid('l10n_eg.something', 7)).toBe('l10n_eg.something');
    expect(chartCompanyXmlid('account_journal_payment_debit_account_id', 12n)).toBe(
      'account.12_account_journal_payment_debit_account_id',
    );
  });

  test('pins the two account definitions with the fixed parent and prefix', () => {
    expect(egOutstandingAccounts(7, '6')).toEqual([
      {
        xmlid: 'account.7_account_journal_payment_debit_account_id',
        name: { en_US: 'Outstanding Receipts' },
        parentXmlid: 'egy_account_150000',
        prefix: '150',
        codeDigits: '6',
        accountType: 'asset_current',
        reconcile: true,
      },
      {
        xmlid: 'account.7_account_journal_payment_credit_account_id',
        name: { en_US: 'Outstanding Payments' },
        parentXmlid: 'egy_account_150000',
        prefix: '150',
        codeDigits: '6',
        accountType: 'asset_current',
        reconcile: true,
      },
    ]);
  });

  test('the fixed parent exists in the EG chart', () => {
    expect(EG_ACCOUNTS.some((row) => row.xmlid === 'egy_account_150000')).toBe(true);
  });
});

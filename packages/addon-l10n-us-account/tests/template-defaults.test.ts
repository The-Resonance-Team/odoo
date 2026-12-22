import { describe, expect, test } from 'bun:test';

import {
  US_ACCOUNTS,
  US_DEPRECIATION_MODELS,
  US_STATE_DEFAULT_TAXES,
  US_TAXES,
  US_TAX_GROUPS,
  UsTemplateDefaultError,
  usChartTemplateDefaults,
  usDefaultTaxes,
  usTransferAccountName,
  type UsTemplateDefaultValue,
} from '@odoo/addon-l10n-us-account';

const literal = (value: string | boolean): UsTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): UsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): UsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): UsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): UsTemplateDefaultError => {
  try {
    run();
  } catch (error) {
    return error as UsTemplateDefaultError;
  }
  throw new Error('expected the mapping to throw');
};

describe('usDefaultTaxes (template_us.py:20-72)', () => {
  test('pins the state map and the 6% fallback', () => {
    expect(Object.keys(US_STATE_DEFAULT_TAXES)).toHaveLength(51);
    expect(usDefaultTaxes('CA')).toEqual({
      sale: 'account_tax_us_sale_7_25',
      purchase: 'account_tax_us_purchase_7_25',
    });
    expect(usDefaultTaxes('TX')).toEqual({
      sale: 'account_tax_us_sale_6_25',
      purchase: 'account_tax_us_purchase_6_25',
    });
    expect(usDefaultTaxes('MN').sale).toBe('account_tax_us_sale_6_875');
    expect(usDefaultTaxes('MO').sale).toBe('account_tax_us_sale_4_225');
    expect(usDefaultTaxes('OR')).toEqual({
      sale: 'account_tax_us_sale_0',
      purchase: 'account_tax_us_purchase_0',
    });
    expect(usDefaultTaxes('DC').sale).toBe('account_tax_us_sale_6');
    expect(usDefaultTaxes(null)).toEqual(usDefaultTaxes('ZZ'));
    expect(usDefaultTaxes(undefined).sale).toBe('account_tax_us_sale_6');
    expect(usDefaultTaxes('constructor').sale).toBe('account_tax_us_sale_6');
  });

  test('every mapped tax exists in the bundle', () => {
    const known = new Set(US_TAXES.map((row) => row.xmlid));
    for (const taxes of Object.values(US_STATE_DEFAULT_TAXES)) {
      expect(known.has(taxes.sale)).toBe(true);
      expect(known.has(taxes.purchase)).toBe(true);
    }
  });
});

describe('usTransferAccountName (template_us.py:98-104)', () => {
  test('renames the transfer account only for a US fiscal country', () => {
    expect(usTransferAccountName('US')).toBe('Funds in Transit');
    expect(usTransferAccountName('VN')).toBeNull();
    expect(usTransferAccountName(null)).toBeNull();
  });
});

describe('usChartTemplateDefaults (template_us.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(usChartTemplateDefaults('CA')).toEqual({
      codeDigits: '0',
      company: {
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.us'),
        accountDefaultPosReceivableAccountId: account('account_account_us_pos_receivable'),
        bankAccountCodePrefix: literal(false),
        cashAccountCodePrefix: literal(false),
        transferAccountCodePrefix: literal(false),
        incomeCurrencyExchangeAccountId: account('account_account_us_income_currency_exchange'),
        expenseCurrencyExchangeAccountId: account('account_account_us_expense_currency_exchange'),
        defaultCashDifferenceIncomeAccountId: account('account_account_us_cash_diff_income'),
        defaultCashDifferenceExpenseAccountId: account('account_account_us_cash_diff_expense'),
        accountJournalEarlyPayDiscountLossAccountId: account(
          'account_account_us_cash_discount_loss',
        ),
        accountJournalEarlyPayDiscountGainAccountId: account(
          'account_account_us_cash_discount_gain',
        ),
        expenseAccountId: account('account_account_us_cost_of_goods_sold'),
        incomeAccountId: account('account_account_us_income'),
        receivableAccountId: account('account_account_us_receivable'),
        payableAccountId: account('account_account_us_payable'),
        accountSaleTaxId: tax('account_tax_us_sale_7_25'),
        accountPurchaseTaxId: tax('account_tax_us_purchase_7_25'),
        accountStockValuationId: account('account_account_us_inventory_valuation'),
        accountProductionWipAccountId: account('account_account_us_wip'),
      },
      accounts: {
        account_account_us_inventory_valuation: {
          accountStockVariationId: account('account_account_us_inventory_variation'),
        },
        account_account_us_technology: {
          assetDepreciationAccountId: account('account_account_us_depreciation_technology'),
          assetExpenseAccountId: account('account_account_us_expense_technology'),
        },
        account_account_us_buildings: {
          assetDepreciationAccountId: account('account_account_us_depreciation_buildings'),
          assetExpenseAccountId: account('account_account_us_expense_buildings'),
        },
        account_account_us_improvements: {
          assetDepreciationAccountId: account('account_account_us_depreciation_improvements'),
          assetExpenseAccountId: account('account_account_us_expense_improvements'),
        },
        account_account_us_machines: {
          assetDepreciationAccountId: account('account_account_us_depreciation_machines'),
          assetExpenseAccountId: account('account_account_us_expense_machines'),
        },
        account_account_us_other_property: {
          assetDepreciationAccountId: account('account_account_us_depreciation_other_property'),
          assetExpenseAccountId: account('account_account_us_expense_other_property'),
        },
        account_account_us_furniture: {
          assetDepreciationAccountId: account('account_account_us_depreciation_furniture'),
          assetExpenseAccountId: account('account_account_us_expense_furniture'),
        },
        account_account_us_vehicles: {
          assetDepreciationAccountId: account('account_account_us_depreciation_vehicles'),
          assetExpenseAccountId: account('account_account_us_expense_vehicles'),
        },
      },
    });
  });

  test('an unknown state gets the 6% defaults', () => {
    const defaults = usChartTemplateDefaults('ZZ');
    expect(defaults.company.accountSaleTaxId).toEqual(tax('account_tax_us_sale_6'));
    expect(defaults.company.accountPurchaseTaxId).toEqual(tax('account_tax_us_purchase_6'));
  });

  test('fails closed on a missing account target', () => {
    const error = thrown(() =>
      usChartTemplateDefaults('CA', {
        accounts: US_ACCOUNTS.filter((row) => row.xmlid !== 'account_account_us_wip'),
        taxes: US_TAXES,
        taxGroups: US_TAX_GROUPS,
        depreciationModels: US_DEPRECIATION_MODELS,
      }),
    );
    expect(error).toBeInstanceOf(UsTemplateDefaultError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountProductionWipAccountId');
  });

  test('fails closed on a missing state tax', () => {
    const error = thrown(() =>
      usChartTemplateDefaults('CA', {
        accounts: US_ACCOUNTS,
        taxes: US_TAXES.filter((row) => row.xmlid !== 'account_tax_us_sale_0'),
        taxGroups: US_TAX_GROUPS,
        depreciationModels: US_DEPRECIATION_MODELS,
      }),
    );
    expect(error.message).toContain('state.AK -> account.tax account_tax_us_sale_0');
  });

  test('fails closed on a missing country and depreciation model', () => {
    const countryError = thrown(() =>
      usChartTemplateDefaults('CA', {
        accounts: US_ACCOUNTS,
        taxes: US_TAXES,
        taxGroups: [],
        depreciationModels: US_DEPRECIATION_MODELS,
      }),
    );
    expect(countryError.message).toContain('company.accountFiscalCountryId -> res.country base.us');
    const modelError = thrown(() =>
      usChartTemplateDefaults('CA', {
        accounts: US_ACCOUNTS,
        taxes: US_TAXES,
        taxGroups: US_TAX_GROUPS,
        depreciationModels: US_DEPRECIATION_MODELS.filter(
          (row) => row.xmlid !== 'asset_36_months_linear',
        ),
      }),
    );
    expect(modelError.message).toContain(
      'account.account_account_us_technology.depreciationModelId',
    );
  });
});

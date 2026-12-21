import { describe, expect, test } from 'bun:test';

import {
  IL_ACCOUNTS,
  IL_TAX_GROUPS,
  IL_TAXES,
  IlTemplateError,
  ilChartTemplateDefaults,
  type IlTemplateDefaultValue,
} from '@odoo/addon-l10n-il';

const literal = (value: string | boolean): IlTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): IlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): IlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): IlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): IlTemplateError => {
  try {
    run();
  } catch (error) {
    return error as IlTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('ilChartTemplateDefaults (l10n_il template_il.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(ilChartTemplateDefaults()).toEqual({
      // _get_il_template_data, template_il.py:9-13
      codeDigits: '6',
      company: {
        // _get_il_res_company, template_il.py:15-34
        account_fiscal_country_id: country('base.il'),
        bank_account_code_prefix: literal('1014'),
        cash_account_code_prefix: literal('1015'),
        transfer_account_code_prefix: literal('1017'),
        account_default_pos_receivable_account_id: account('il_account_101201'),
        income_currency_exchange_account_id: account('il_account_201000'),
        expense_currency_exchange_account_id: account('il_account_202100'),
        account_sale_tax_id: tax('il_vat_sales_18'),
        account_purchase_tax_id: tax('il_vat_inputs_18'),
        expense_account_id: account('il_account_212200'),
        income_account_id: account('il_account_200000'),
        receivable_account_id: account('il_account_101200'),
        payable_account_id: account('il_account_111100'),
        account_stock_valuation_id: account('il_account_101140'),
      },
      accounts: {
        // _get_il_account_account, template_il.py:36-42
        il_account_101140: {
          account_stock_variation_id: account('il_account_201000'),
        },
      },
    });
  });

  test('every xmlid target is a record of the IL bundle', () => {
    const defaults = ilChartTemplateDefaults();
    const accountXmlids = new Set(IL_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(IL_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      IL_TAX_GROUPS.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = IL_ACCOUNTS.filter((row) => row.xmlid !== 'il_account_111100');
    const error = thrown(() => ilChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(IlTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payable_account_id');
    expect(error.message).toContain('account.account il_account_111100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = IL_TAXES.filter((row) => row.xmlid !== 'il_vat_sales_18');
    const error = thrown(() => ilChartTemplateDefaults(IL_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax il_vat_sales_18');
  });

  test('the stock variation account target missing fails closed', () => {
    const withoutCostOfGoods = IL_ACCOUNTS.filter((row) => row.xmlid !== 'il_account_201000');
    const error = thrown(() => ilChartTemplateDefaults(withoutCostOfGoods));
    expect(error.code).toBe('unknown_template_default_target');
    // il_account_201000 is both the company income-exchange account and the
    // stock variation account, and every dangling target is reported.
    expect(error.message).toContain('company.income_currency_exchange_account_id');
    expect(error.message).toContain('account.il_account_101140.account_stock_variation_id');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => ilChartTemplateDefaults(IL_ACCOUNTS, IL_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.il');
  });
});

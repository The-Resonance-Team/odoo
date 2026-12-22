import { describe, expect, test } from 'bun:test';

import {
  ML_CHART_BUNDLE,
  MlBundleError,
  mlChartTemplateDefaults,
  mlResCompanyDefaults,
  type MlChartBundle,
  type MlTemplateDefaultValue,
} from '@odoo/addon-l10n-ml';

const literal = (value: string): MlTemplateDefaultValue => ({ kind: 'literal', value });
const tax = (xmlid: string): MlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): MlBundleError => {
  try {
    run();
  } catch (error) {
    return error as MlBundleError;
  }
  throw new Error('expected the mapping to throw');
};

describe('mlChartTemplateDefaults (l10n_ml template_ml.py / template_ml_syscebnl.py)', () => {
  test('pins the ml template data and company defaults', () => {
    // _get_ml_template_data template_ml.py:8-14, _get_ml_res_company :16-26
    expect(mlChartTemplateDefaults('ml')).toEqual({
      template: 'ml',
      name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
      parent: 'syscohada',
      codeDigits: '6',
      company: {
        account_fiscal_country_id: country('base.ml'),
        account_sale_tax_id: tax('tva_sale_18'),
        account_purchase_tax_id: tax('tva_purchase_18'),
      },
    });
  });

  test('pins the ml_syscebnl template data and company defaults', () => {
    // template_ml_syscebnl.py:8-14 and :16-26
    expect(mlChartTemplateDefaults('ml_syscebnl')).toEqual({
      template: 'ml_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      company: {
        account_fiscal_country_id: country('base.ml'),
        account_sale_tax_id: tax('syscebnl_tva_sale_18'),
        account_purchase_tax_id: tax('syscebnl_tva_purchase_18'),
      },
    });
  });

  test('ml is the default template', () => {
    expect(mlChartTemplateDefaults()).toEqual(mlChartTemplateDefaults('ml'));
  });

  test('res company defaults keep the parent chart values and overwrite the three ml ones', () => {
    // company_values[self.env.company.id].update({...})
    const parent = {
      bank_account_code_prefix: literal('521'),
      account_sale_tax_id: tax('parent_sale_tax'),
      receivable_account_id: tax('parent_receivable'),
    };
    expect(mlResCompanyDefaults('ml', parent)).toEqual({
      bank_account_code_prefix: literal('521'),
      receivable_account_id: tax('parent_receivable'),
      account_fiscal_country_id: country('base.ml'),
      account_sale_tax_id: tax('tva_sale_18'),
      account_purchase_tax_id: tax('tva_purchase_18'),
    });
  });

  test('res company defaults without a parent chart value', () => {
    expect(mlResCompanyDefaults('ml_syscebnl')).toEqual(
      mlChartTemplateDefaults('ml_syscebnl').company,
    );
  });

  test('a sale tax missing from the bundle fails closed', () => {
    const withoutSale = {
      ...ML_CHART_BUNDLE,
      taxes: ML_CHART_BUNDLE.taxes.filter((row) => row.xmlid !== 'tva_sale_18'),
    } satisfies MlChartBundle;
    const error = thrown(() => mlChartTemplateDefaults('ml', withoutSale));
    expect(error).toBeInstanceOf(MlBundleError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax tva_sale_18');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const withoutCountry = {
      ...ML_CHART_BUNDLE,
      fiscalPositions: ML_CHART_BUNDLE.fiscalPositions.map((position) => ({
        ...position,
        countryRef: null,
      })),
    } satisfies MlChartBundle;
    const error = thrown(() => mlChartTemplateDefaults('ml', withoutCountry));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.ml');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  CM_CHART_CODES,
  CmDataError,
  cmChartBundle,
  cmChartTemplateDefaults,
  type CmTemplateDefaultValue,
} from '@odoo/addon-l10n-cm';

const account = (xmlid: string): CmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): CmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): CmDataError => {
  try {
    run();
  } catch (error) {
    return error as CmDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('cmChartTemplateDefaults (template_cm.py, template_cm_syscebnl.py)', () => {
  test('pins both chart templates', () => {
    expect(CM_CHART_CODES.map((code) => cmChartTemplateDefaults(code))).toEqual([
      {
        code: 'cm',
        // _get_cm_template_data, template_cm.py:8-14
        name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
        parent: 'syscohada',
        codeDigits: '6',
        // _get_cm_res_company, template_cm.py:16-27
        company: {
          accountFiscalCountryId: country('base.cm'),
          accountSaleTaxId: tax('tva_sale_19_25'),
          accountPurchaseTaxId: tax('tva_purchase_good_19_25'),
          accountStockValuationId: account('pcg_382'),
        },
        // _get_cm_account_account, template_cm.py:29-36
        accounts: {
          pcg_382: {
            accountStockExpenseId: account('pcg_6021'),
            accountStockVariationId: account('pcg_6032'),
          },
        },
      },
      {
        code: 'cm_syscebnl',
        // _get_cm_syscebnl_template_data, template_cm_syscebnl.py:8-14
        name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
        parent: 'syscebnl',
        codeDigits: '6',
        // _get_cm_syscebnl_res_company, template_cm_syscebnl.py:16-26
        company: {
          accountFiscalCountryId: country('base.cm'),
          accountSaleTaxId: tax('syscebnl_tva_sale_19_25'),
          accountPurchaseTaxId: tax('syscebnl_tva_purchase_good_19_25'),
        },
        // _get_cm_syscebnl_account_account, template_cm_syscebnl.py:28-30
        accounts: {},
      },
    ]);
  });

  test('every tax reference resolves against its own chart bundle', () => {
    for (const code of CM_CHART_CODES) {
      const taxXmlids = new Set(cmChartBundle(code).taxes.map((row) => row.xmlid));
      const values = Object.values(cmChartTemplateDefaults(code).company);
      for (const value of values) {
        if (value.kind === 'ref' && value.model === 'account.tax') {
          expect(taxXmlids.has(value.xmlid)).toBe(true);
        }
      }
    }
  });

  test('a tax target missing from the chart fails closed', () => {
    const chart = cmChartBundle('cm');
    const withoutSaleTax = {
      ...chart,
      taxes: chart.taxes.filter((row) => row.xmlid !== 'tva_sale_19_25'),
    };
    const error = thrown(() => cmChartTemplateDefaults('cm', { bundle: withoutSaleTax }));
    expect(error).toBeInstanceOf(CmDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('cm.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_19_25');
  });

  test('an unknown chart fails closed', () => {
    const error = thrown(() => cmChartTemplateDefaults('missing' as unknown as 'cm'));
    expect(error.code).toBe('unknown_chart');
  });

  test('account references are checked when the parent chart is supplied', () => {
    const syscohadaAccounts = new Set(['pcg_382', 'pcg_6021', 'pcg_6032']);
    expect(cmChartTemplateDefaults('cm', { accountXmlids: syscohadaAccounts }).code).toBe('cm');

    const withoutPcg382 = new Set(['pcg_6021', 'pcg_6032']);
    const error = thrown(() => cmChartTemplateDefaults('cm', { accountXmlids: withoutPcg382 }));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('cm.company.accountStockValuationId');
    expect(error.message).toContain('account.account pcg_382');
  });

  test('without the parent chart account references are not claimed as resolved', () => {
    // Nothing in this addon defines pcg_382: the default is returned as a
    // reference, and only a caller that supplies the parent chart can check it.
    expect(cmChartTemplateDefaults('cm').company.accountStockValuationId).toEqual(
      account('pcg_382'),
    );
  });

  test('the French template names match the source translation', () => {
    expect(cmChartTemplateDefaults('cm').name.fr).toBe('SYSCOHADA pour Sociétés');
    expect(cmChartTemplateDefaults('cm_syscebnl').name.fr).toBe('SYSCEBNL pour Associations');
  });

  test('only the addon own contributions are represented', () => {
    // The parent chart's res.company values (bank/cash prefixes, receivable,
    // ...) come from l10n_syscohada and are not part of this port.
    expect(cmChartTemplateDefaults('cm').codeDigits).toBe('6');
    expect(cmChartTemplateDefaults('cm').company).not.toHaveProperty('bankAccountCodePrefix');
  });
});

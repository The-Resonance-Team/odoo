import { describe, expect, test } from 'bun:test';

import {
  CG_CHARTS,
  CgDataError,
  cgChartTemplate,
  type CgChartBundle,
  type CgChartCode,
  type CgTemplateDefaultValue,
} from '@odoo/addon-l10n-cg';

const ref = (
  model: 'res.country' | 'account.tax' | 'account.account',
  xmlid: string,
): CgTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

const thrown = (run: () => unknown): CgDataError => {
  try {
    run();
  } catch (error) {
    return error as CgDataError;
  }
  throw new Error('expected the mapping to throw');
};

const chartsWithout = (
  code: CgChartCode,
  taxXmlid: string,
): Record<CgChartCode, CgChartBundle> => ({
  ...CG_CHARTS,
  [code]: {
    ...CG_CHARTS[code],
    taxes: CG_CHARTS[code].taxes.filter((tax) => tax.xmlid !== taxXmlid),
  },
});

describe('cgChartTemplate (l10n_cg template_cg.py)', () => {
  test('pins the SYSCOHADA template and its company defaults', () => {
    expect(cgChartTemplate('cg')).toEqual({
      code: 'cg',
      name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
      parent: 'syscohada',
      codeDigits: '6',
      accountTemplateSource: 'l10n_syscohada',
      company: {
        // template_cg.py:21-23, on top of _get_syscohada_res_company.
        accountFiscalCountryId: ref('res.country', 'base.cg'),
        accountSaleTaxId: ref('account.tax', 'tva_sale_18_9'),
        accountPurchaseTaxId: ref('account.tax', 'tva_purchase_18_9'),
      },
      accounts: {},
    });
  });

  test('pins the SYSCEBNL template and its company defaults', () => {
    expect(cgChartTemplate('cg_syscebnl')).toEqual({
      code: 'cg_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      accountTemplateSource: 'l10n_syscohada',
      company: {
        // template_cg_syscebnl.py:21-23, on top of _get_syscebnl_res_company.
        accountFiscalCountryId: ref('res.country', 'base.cg'),
        accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_18_9'),
        accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_18_9'),
      },
      accounts: {},
    });
  });

  test('every tax target is a tax of its own chart', () => {
    for (const code of ['cg', 'cg_syscebnl'] as const) {
      const taxXmlids = new Set(CG_CHARTS[code].taxes.map((tax) => tax.xmlid));
      const template = cgChartTemplate(code);
      const values = [
        ...Object.values(template.company),
        ...Object.values(template.accounts).flatMap((fields) => Object.values(fields)),
      ];
      for (const value of values) {
        if (value.kind === 'ref' && value.model === 'account.tax') {
          expect(taxXmlids.has(value.xmlid)).toBe(true);
        }
      }
    }
  });

  test('an unknown template code fails closed', () => {
    const error = thrown(() => cgChartTemplate('cd'));
    expect(error).toBeInstanceOf(CgDataError);
    expect(error.code).toBe('unknown_chart_template');
  });

  test('a tax target missing from the chart fails closed', () => {
    const error = thrown(() => cgChartTemplate('cg', chartsWithout('cg', 'tva_sale_18_9')));
    expect(error).toBeInstanceOf(CgDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18_9');
  });

  test('a SYSCEBNL tax target is checked against the SYSCEBNL chart', () => {
    const error = thrown(() =>
      cgChartTemplate('cg_syscebnl', chartsWithout('cg_syscebnl', 'syscebnl_tva_purchase_18_9')),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
  });
});

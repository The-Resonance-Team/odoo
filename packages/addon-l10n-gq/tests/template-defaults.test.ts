import { describe, expect, test } from 'bun:test';

import {
  GQ_BUNDLE,
  GQ_SYSCEBNL_BUNDLE,
  GqPortError,
  gqChartTemplateDefaults,
  type GqTemplateDefaultValue,
} from '@odoo/addon-l10n-gq';

const ref = (model: 'account.tax' | 'res.country', xmlid: string): GqTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const thrown = (run: () => unknown): GqPortError => {
  try {
    run();
  } catch (error) {
    return error as GqPortError;
  }
  throw new Error('expected the mapping to throw');
};

describe('gqChartTemplateDefaults (l10n_gq template_gq.py)', () => {
  test('pins the SYSCOHADA company template', () => {
    expect(gqChartTemplateDefaults('gq')).toEqual({
      code: 'gq',
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
      company: {
        // _get_gq_res_company, template_gq.py:21-23
        accountFiscalCountryId: ref('res.country', 'base.gq'),
        accountSaleTaxId: ref('account.tax', 'tva_sale_15'),
        accountPurchaseTaxId: ref('account.tax', 'tva_purchase_15'),
      },
      accounts: {
        // _get_gq_account_account, template_gq.py:28-30
        model: 'account.account',
        module: 'l10n_syscohada',
        requestedTemplate: 'gq',
        filesRead: ['account.account-syscohada.csv'],
      },
    });
  });

  test('pins the SYSCEBNL association template', () => {
    expect(gqChartTemplateDefaults('gq_syscebnl')).toEqual({
      code: 'gq_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      company: {
        // _get_gq_syscebnl_res_company, template_gq_syscebnl.py:21-23
        accountFiscalCountryId: ref('res.country', 'base.gq'),
        accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_15'),
        accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_15'),
      },
      accounts: {
        // _get_gq_syscebnl_account_account, template_gq_syscebnl.py:28-30
        model: 'account.account',
        module: 'l10n_syscohada',
        requestedTemplate: 'gq_syscebnl',
        filesRead: ['account.account-syscebnl.csv'],
      },
    });
  });

  test('defaults to the company template', () => {
    expect(gqChartTemplateDefaults().code).toBe('gq');
  });

  test('every tax target exists in its own bundle', () => {
    const pairs = [
      ['gq', GQ_BUNDLE],
      ['gq_syscebnl', GQ_SYSCEBNL_BUNDLE],
    ] as const;
    for (const [code, bundle] of pairs) {
      const taxXmlids = new Set(bundle.taxes.map((tax) => tax.xmlid));
      for (const value of Object.values(gqChartTemplateDefaults(code).company)) {
        if (value.kind === 'ref' && value.model === 'account.tax') {
          expect(taxXmlids.has(value.xmlid)).toBe(true);
        }
      }
    }
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSale15 = {
      ...GQ_BUNDLE,
      taxes: GQ_BUNDLE.taxes.filter((tax) => tax.xmlid !== 'tva_sale_15'),
    };
    const error = thrown(() => gqChartTemplateDefaults('gq', withoutSale15));
    expect(error).toBeInstanceOf(GqPortError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_15');
  });

  test('a country no bundle row evidences fails closed', () => {
    const error = thrown(() =>
      gqChartTemplateDefaults('gq', { ...GQ_BUNDLE, taxGroups: [], fiscalPositions: [] }),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.gq');
  });
});

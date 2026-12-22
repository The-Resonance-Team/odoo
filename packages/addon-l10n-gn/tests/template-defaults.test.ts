import { describe, expect, test } from 'bun:test';

import {
  GN_CHARTS,
  GnDataError,
  gnSyscebnlTemplateDefaults,
  gnTemplateDefaults,
  type GnTemplateDefaultValue,
} from '@odoo/addon-l10n-gn';

const tax = (xmlid: string): GnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): GnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): GnDataError => {
  try {
    run();
  } catch (error) {
    return error as GnDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('gnTemplateDefaults (template_gn.py:8-30)', () => {
  test('pins template data, company overrides and the account source', () => {
    expect(gnTemplateDefaults()).toEqual({
      templateCode: 'gn',
      name: { en_US: 'SYSCOHADA for Companies' },
      parentTemplateCode: 'syscohada',
      codeDigits: '6',
      companyOverrides: {
        accountFiscalCountryId: country('base.gn'),
        accountSaleTaxId: tax('tva_sale_18'),
        accountPurchaseTaxId: tax('tva_purchase_good_18'),
      },
      accountSource: { templateCode: 'gn', model: 'account.account', module: 'l10n_syscohada' },
    });
  });

  test('a referenced tax missing from the bundle fails closed', () => {
    const withoutSale = GN_CHARTS.gn.taxes.filter((row) => row.xmlid !== 'tva_sale_18');
    const error = thrown(() => gnTemplateDefaults(withoutSale));
    expect(error).toBeInstanceOf(GnDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('gn.company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tva_sale_18');
  });
});

describe('gnSyscebnlTemplateDefaults (template_gn_syscebnl.py:8-30)', () => {
  test('pins template data, company overrides and the account source', () => {
    expect(gnSyscebnlTemplateDefaults()).toEqual({
      templateCode: 'gn_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations' },
      parentTemplateCode: 'syscebnl',
      codeDigits: '6',
      companyOverrides: {
        accountFiscalCountryId: country('base.gn'),
        accountSaleTaxId: tax('syscebnl_tva_sale_18'),
        accountPurchaseTaxId: tax('syscebnl_tva_purchase_good_18'),
      },
      accountSource: {
        templateCode: 'gn_syscebnl',
        model: 'account.account',
        module: 'l10n_syscohada',
      },
    });
  });

  test('a referenced tax missing from the bundle fails closed', () => {
    const withoutPurchase = GN_CHARTS.gn_syscebnl.taxes.filter(
      (row) => row.xmlid !== 'syscebnl_tva_purchase_good_18',
    );
    const error = thrown(() => gnSyscebnlTemplateDefaults(withoutPurchase));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('gn_syscebnl.company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax syscebnl_tva_purchase_good_18');
  });
});

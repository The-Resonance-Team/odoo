import { describe, expect, test } from 'bun:test';

import {
  applySnCompanyDefaults,
  SN_CHART_TEMPLATE,
  SN_FISCAL_COUNTRY,
  SN_SYSCEBNL_CHART_TEMPLATE,
} from '@odoo/addon-l10n-sn';

describe('l10n_sn chart template defaults (template_sn.py:8-30)', () => {
  test('the sn template declares name, parent and code digits', () => {
    expect(SN_CHART_TEMPLATE).toMatchObject({
      templateCode: 'sn',
      name: { en_US: 'SYSCOHADA for Companies' },
      parentTemplateCode: 'syscohada',
      codeDigits: '6',
    });
  });

  test('the sn company values are the three l10n_sn updates', () => {
    expect(applySnCompanyDefaults({})).toEqual({
      accountFiscalCountryId: 'base.sn',
      accountSaleTaxId: 'tva_sale_18',
      accountPurchaseTaxId: 'tva_purchase_18',
    });
  });

  test('the update keeps every parent chart value', () => {
    // The parent SYSCOHADA values from template_syscohada.py:17-28.
    const parent = {
      bankAccountCodePrefix: '521',
      cashAccountCodePrefix: '571',
      transferAccountCodePrefix: '585',
      receivableAccountId: 'pcg_4111',
      accountSaleTaxId: 'parent_sale_tax',
    };
    expect(applySnCompanyDefaults(parent)).toEqual({
      ...parent,
      accountFiscalCountryId: 'base.sn',
      accountSaleTaxId: 'tva_sale_18',
      accountPurchaseTaxId: 'tva_purchase_18',
    });
  });

  test('the sn_syscebnl template mirrors it with SYSCEBNL references', () => {
    expect(SN_SYSCEBNL_CHART_TEMPLATE).toMatchObject({
      templateCode: 'sn_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations' },
      parentTemplateCode: 'syscebnl',
      codeDigits: '6',
    });
    expect(applySnCompanyDefaults({}, SN_SYSCEBNL_CHART_TEMPLATE)).toEqual({
      accountFiscalCountryId: 'base.sn',
      accountSaleTaxId: 'syscebnl_tva_sale_18',
      accountPurchaseTaxId: 'syscebnl_tva_purchase_18',
    });
  });

  test('account.account rows are parsed from l10n_syscohada for both charts', () => {
    expect(SN_CHART_TEMPLATE.accountModelSources).toEqual([
      { model: 'account.account', module: 'l10n_syscohada' },
    ]);
    expect(SN_SYSCEBNL_CHART_TEMPLATE.accountModelSources).toEqual([
      { model: 'account.account', module: 'l10n_syscohada' },
    ]);
  });

  test('the fiscal country is Senegal', () => {
    expect(SN_FISCAL_COUNTRY).toEqual({ xmlid: 'base.sn', code: 'SN' });
  });
});

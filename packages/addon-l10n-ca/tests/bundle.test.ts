import { describe, expect, test } from 'bun:test';

import {
  CA_ACCOUNTS,
  CA_COUNTS,
  CA_DEPRECIATION_MODELS,
  CA_FISCAL_POSITIONS,
  CA_PROVENANCE,
  CA_TAXES,
  CA_TAX_GROUPS,
} from '@odoo/addon-l10n-ca';

function byXmlid<T extends { xmlid: string }>(rows: readonly T[], xmlid: string): T {
  const row = rows.find((entry) => entry.xmlid === xmlid);
  if (!row) throw new Error(`missing ${xmlid}`);
  return row;
}

describe('l10n_ca chart bundle', () => {
  test('pins every count of the five template CSVs', () => {
    expect(CA_COUNTS).toEqual({
      accounts: 149,
      activeAccounts: 134,
      taxGroups: 8,
      fiscalPositions: 14,
      taxes: 32,
      percentTaxes: 23,
      groupTaxes: 9,
      repartitionLines: 92,
      taxTagReferences: 90,
      fiscalPositionLinks: 38,
      childrenLinks: 18,
      originalTaxLinks: 64,
      depreciationModels: 5,
    });
  });

  test('records the pinned provenance', () => {
    expect(CA_PROVENANCE).toEqual({
      module: 'l10n_ca',
      template: 'ca_2023',
      odooCommit: '67611077d3ee',
      sources: [
        'data/template/account.account-ca_2023.csv',
        'data/template/account.tax.group-ca_2023.csv',
        'data/template/account.fiscal.position-ca_2023.csv',
        'data/template/account.tax-ca_2023.csv',
        'data/template/account.depreciation.model-ca_2023.csv',
      ],
    });
  });

  test('tax groups are the CA country with their French names', () => {
    expect(CA_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_fix',
      'tax_group_gst',
      'tax_group_pst_6',
      'tax_group_pst_7',
      'tax_group_qst',
      'tax_group_hst_13',
      'tax_group_hst_14',
      'tax_group_hst_15',
    ]);
    expect(CA_TAX_GROUPS.every((group) => group.countryCode === 'CA')).toBe(true);
    expect(byXmlid(CA_TAX_GROUPS, 'tax_group_gst').name).toEqual({ en_US: 'GST', fr: 'TPS' });
    // tax_group_fix has an empty @fr column.
    expect(byXmlid(CA_TAX_GROUPS, 'tax_group_fix').name).toEqual({ en_US: 'Taxes' });
  });

  test('a percent tax keeps its four Odoo repartition lines and tags', () => {
    expect(byXmlid(CA_TAXES, 'gst_sale_tax_5')).toEqual({
      xmlid: 'gst_sale_tax_5',
      name: { en_US: '5% GST', fr: '5% TPS' },
      invoiceLabel: { en_US: '5%' },
      description: { en_US: '5% GST', fr: '5% TPS' },
      typeTaxUse: 'sale',
      amount: '5.0',
      amountType: 'percent',
      sequence: 10,
      includeBaseAmount: false,
      taxGroupXmlid: 'tax_group_gst',
      childrenTaxXmlids: [],
      fiscalPositionXmlids: [
        'fiscal_position_template_nt',
        'fiscal_position_template_ab',
        'fiscal_position_template_nu',
        'fiscal_position_template_yt',
      ],
      originalTaxXmlids: [
        'gstpst_sale_tax_11',
        'gstpst_sale_tax_12_bc',
        'gstqst_sale_tax_14975',
        'hst_sale_tax_13',
        'gstpst_sale_tax_12_mb',
        'hst_sale_tax_15',
        'hst_sale_tax_14',
      ],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          tagNames: ['Ca90', 'CaBcA', 'CaQc101'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          tagNames: ['Ca103', 'CaQc103'],
          accountXmlid: 'l10n_ca_gst_received',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          tagNames: ['Ca90', 'CaBcA', 'CaQc101'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          tagNames: ['Ca103', 'CaQc103'],
          accountXmlid: 'l10n_ca_gst_received',
        },
      ],
    });
  });

  test('a group tax references its children and has no repartition lines', () => {
    const group = byXmlid(CA_TAXES, 'gstpst_sale_tax_11');
    expect(group.amountType).toBe('group');
    expect(group.amount).toBe('100.0');
    expect(group.childrenTaxXmlids).toEqual(['gst_sale_tax_5', 'pst_sale_tax_6']);
    expect(group.taxGroupXmlid).toBe('tax_group_fix');
    expect(group.repartitionLines).toEqual([]);
    // No sequence column on the group rows: Odoo's Integer default 0.
    expect(group.sequence).toBe(0);
  });

  test('fiscal positions carry the CSV sequence and one state each', () => {
    expect(CA_FISCAL_POSITIONS.map((position) => [position.xmlid, position.sequence])).toEqual([
      ['fiscal_position_template_ab', 10],
      ['fiscal_position_template_bc', 20],
      ['fiscal_position_template_mb', 30],
      ['fiscal_position_template_nb', 40],
      ['fiscal_position_template_nl', 50],
      ['fiscal_position_template_ns', 60],
      ['fiscal_position_template_nt', 70],
      ['fiscal_position_template_nu', 80],
      ['fiscal_position_template_on', 90],
      ['fiscal_position_template_pe', 100],
      ['fiscal_position_template_qc', 110],
      ['fiscal_position_template_sk', 120],
      ['fiscal_position_template_yt', 130],
      ['fiscal_position_template_intl', 140],
    ]);
    expect(byXmlid(CA_FISCAL_POSITIONS, 'fiscal_position_template_on').stateXmlids).toEqual([
      'base.state_ca_on',
    ]);
    expect(byXmlid(CA_FISCAL_POSITIONS, 'fiscal_position_template_intl')).toMatchObject({
      countryCode: null,
      stateXmlids: [],
      accountMappings: [],
    });
  });

  test('accounts have no code: code_digits is 0 and the CSV has no code column', () => {
    expect(CA_ACCOUNTS).toHaveLength(149);
    expect(CA_ACCOUNTS.some((account) => 'code' in account)).toBe(false);
    expect(byXmlid(CA_ACCOUNTS, 'l10n_ca_bank')).toMatchObject({
      accountType: 'asset_cash',
      name: { en_US: 'Bank', fr: 'Compte courant' },
      description: { en_US: 'GIFI Code: 1001' },
      active: true,
      reconcile: false,
    });
    expect(CA_ACCOUNTS.filter((account) => !account.active)).toHaveLength(15);
  });

  test('depreciation models keep the CSV strings', () => {
    expect(CA_DEPRECIATION_MODELS).toHaveLength(5);
    expect(byXmlid(CA_DEPRECIATION_MODELS, 'asset_36_months_linear')).toEqual({
      xmlid: 'asset_36_months_linear',
      method: 'linear',
      methodNumber: '36',
      methodPeriod: '1',
      methodProgressFactor: '',
    });
  });
});

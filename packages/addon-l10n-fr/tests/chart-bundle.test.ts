import { describe, expect, test } from 'bun:test';

import {
  FR_ACCOUNTS,
  FR_CHART_BUNDLE,
  FR_DEPRECIATION_MODELS,
  FR_FISCAL_POSITIONS,
  FR_TAXES,
  FR_TAX_GROUPS,
} from '@odoo/addon-l10n-fr';

describe('French chart bundle', () => {
  test('provenance and counts', () => {
    expect(FR_CHART_BUNDLE.provenance).toEqual({
      module: 'l10n_fr_account',
      odooCommit: '67611077d3ee',
      sources: [
        'data/template/account.account-fr.csv',
        'data/template/account.account-fr_comp.csv',
        'data/template/account.account-fr_asso.csv',
        'data/template/account.tax.group-fr.csv',
        'data/template/account.tax-fr.csv',
        'data/template/account.fiscal.position-fr.csv',
        'data/template/account.depreciation.model-fr_comp.csv',
      ],
    });
    expect(FR_CHART_BUNDLE.counts).toEqual({
      accounts: 940,
      accountsFr: 235,
      accountsFrComp: 436,
      accountsFrAsso: 269,
      taxGroups: 6,
      fiscalPositions: 10,
      taxes: 48,
      percentTaxes: 48,
      groupTaxes: 0,
      repartitionLines: 226,
      taxTagNames: 37,
      accountTagNames: 3,
      fiscalPositionLinks: 101,
      taxAlternatives: 32,
      depreciationModels: 6,
    });
  });

  test('accounts keep the CSV values per template', () => {
    expect(FR_ACCOUNTS).toHaveLength(940);
    expect(FR_ACCOUNTS.filter((a) => a.template === 'fr')).toHaveLength(235);
    expect(FR_ACCOUNTS.filter((a) => a.template === 'fr_comp')).toHaveLength(436);
    expect(FR_ACCOUNTS.filter((a) => a.template === 'fr_asso')).toHaveLength(269);
    const row = FR_ACCOUNTS.find((a) => a.template === 'fr' && a.xmlid === 'pcg_1061');
    expect(row).toEqual({
      template: 'fr',
      xmlid: 'pcg_1061',
      name: { en_US: 'Legal reserve', fr_FR: 'Réserve légale' },
      code: '106100',
      accountType: 'equity',
      reconcile: false,
      nonTrade: null,
      active: true,
      tagNames: [],
      taxXmlids: [],
      description: {},
      depreciationModelXmlid: null,
    });
  });

  test('tax groups', () => {
    expect(FR_TAX_GROUPS).toHaveLength(6);
    expect(FR_TAX_GROUPS[0]).toEqual({
      xmlid: 'tax_group_tva_0',
      name: { en_US: 'VAT 0%', fr_FR: 'TVA 0%' },
      countryCode: 'FR',
    });
    expect(FR_TAX_GROUPS.map((g) => g.xmlid)).toEqual([
      'tax_group_tva_0',
      'tax_group_tva_20',
      'tax_group_tva_85',
      'tax_group_tva_55',
      'tax_group_tva_10',
      'tax_group_tva_21',
    ]);
  });

  test('fiscal positions', () => {
    expect(FR_FISCAL_POSITIONS).toHaveLength(10);
    const domestic = FR_FISCAL_POSITIONS.find(
      (f) => f.xmlid === 'fiscal_position_template_domestic',
    );
    expect(domestic).toMatchObject({
      sequence: 10,
      name: {
        en_US: 'Domestic - France and Monaco and Drom',
        fr_FR: 'Domestique - France et Monaco et Drom',
      },
      autoApply: true,
      vatRequired: false,
      active: true,
      countryCode: null,
      countryGroupXmlid: 'l10n_fr.fr_and_mc_and_drom',
    });
    const monaco = FR_FISCAL_POSITIONS.find(
      (f) => f.xmlid === 'fiscal_position_template_domestic_mc',
    );
    expect(monaco).toMatchObject({ countryCode: 'MC', active: false, sequence: 20 });
    const intraB2B = FR_FISCAL_POSITIONS.find(
      (f) => f.xmlid === 'fiscal_position_template_intraeub2b',
    );
    expect(intraB2B).toMatchObject({
      vatRequired: true,
      countryGroupXmlid: 'l10n_fr_account.europe_vat_without_mc',
    });
  });

  test('taxes and repartition lines', () => {
    expect(FR_TAXES).toHaveLength(48);
    expect(FR_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    const normal = FR_TAXES.find((t) => t.xmlid === 'tva_normale');
    expect(normal).toMatchObject({
      amount: '20.0',
      amountType: 'percent',
      sequence: 10,
      typeTaxUse: 'sale',
      taxScope: 'consu',
      includeBaseAmount: true,
      taxGroupXmlid: 'tax_group_tva_20',
      active: true,
      ublCiiTaxCategoryCode: 'S',
    });
    expect(normal?.repartitionLines).toHaveLength(4);
    expect(normal?.repartitionLines.map((l) => [l.repartitionType, l.documentType])).toEqual([
      ['base', 'invoice'],
      ['tax', 'invoice'],
      ['base', 'refund'],
      ['tax', 'refund'],
    ]);
    expect(normal?.repartitionLines[0]?.tagNames).toEqual(['A1', '08_base']);
    const acquisition = FR_TAXES.find((t) => t.xmlid === 'tva_acq_normale');
    expect(acquisition).toMatchObject({
      typeTaxUse: 'purchase',
      amount: '20.0',
      taxGroupXmlid: 'tax_group_tva_20',
    });
  });

  test('no dangling references inside the bundle', () => {
    const taxIds = new Set(FR_TAXES.map((t) => t.xmlid));
    const groupIds = new Set(FR_TAX_GROUPS.map((g) => g.xmlid));
    const positionIds = new Set(FR_FISCAL_POSITIONS.map((f) => f.xmlid));
    const accountIds = new Set(FR_ACCOUNTS.map((a) => a.xmlid));
    for (const tax of FR_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) expect(positionIds.has(position)).toBe(true);
      for (const alternative of tax.originalTaxXmlids) expect(taxIds.has(alternative)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('depreciation models', () => {
    expect(FR_DEPRECIATION_MODELS).toHaveLength(6);
    expect(FR_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: '',
    });
    expect(FR_DEPRECIATION_MODELS.find((m) => m.xmlid === 'asset_20_year_linear')).toMatchObject({
      method: 'linear',
      methodNumber: 20,
      methodPeriod: 12,
    });
  });
});

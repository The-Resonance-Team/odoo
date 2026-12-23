import { describe, expect, test } from 'bun:test';

import {
  CO_ACCOUNTS,
  CO_COUNTS,
  CO_DEPRECIATION_MODELS,
  CO_PROVENANCE,
  CO_TAXES,
  CO_TAX_GROUPS,
} from '@odoo/addon-l10n-co';

describe('CO bundle (l10n_co template CSVs @67611077d3ee)', () => {
  test('row counts are the ones the generator pinned', () => {
    expect(CO_ACCOUNTS.length).toBe(CO_COUNTS.accounts);
    expect(CO_TAX_GROUPS.length).toBe(CO_COUNTS.taxGroups);
    expect(CO_TAXES.length).toBe(CO_COUNTS.taxes);
    expect(CO_DEPRECIATION_MODELS.length).toBe(CO_COUNTS.depreciationModels);
    expect(CO_COUNTS).toEqual({
      accounts: 801,
      taxGroups: 45,
      taxes: 71,
      percentTaxes: 65,
      groupTaxes: 6,
      repartitionLines: 262,
      depreciationModels: 5,
      accountTaxLinks: 54,
      taxChildrenLinks: 12,
      repartitionAccountLinks: 114,
    });
    expect(CO_TAXES.filter((t) => t.amountType === 'percent').length).toBe(65);
    expect(CO_TAXES.filter((t) => t.amountType === 'group').length).toBe(6);
    expect(CO_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(262);
  });

  test('provenance names the pinned Odoo commit and the sources', () => {
    expect(CO_PROVENANCE.module).toBe('l10n_co');
    expect(CO_PROVENANCE.template).toBe('co');
    expect(CO_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(CO_PROVENANCE.sources).toEqual([
      'data/template/account.account-co.csv',
      'data/template/account.tax.group-co.csv',
      'data/template/account.tax-co.csv',
      'data/template/account.depreciation.model-co.csv',
    ]);
  });

  test('xmlids are unique', () => {
    expect(new Set(CO_ACCOUNTS.map((r) => r.xmlid)).size).toBe(CO_ACCOUNTS.length);
    expect(new Set(CO_TAXES.map((r) => r.xmlid)).size).toBe(CO_TAXES.length);
    expect(new Set(CO_TAX_GROUPS.map((r) => r.xmlid)).size).toBe(CO_TAX_GROUPS.length);
    expect(new Set(CO_DEPRECIATION_MODELS.map((r) => r.xmlid)).size).toBe(
      CO_DEPRECIATION_MODELS.length,
    );
  });

  test('every reference resolves inside the bundle', () => {
    const accounts = new Set(CO_ACCOUNTS.map((r) => r.xmlid));
    const taxes = new Set(CO_TAXES.map((r) => r.xmlid));
    const groups = new Set(CO_TAX_GROUPS.map((r) => r.xmlid));
    const models = new Set(CO_DEPRECIATION_MODELS.map((r) => r.xmlid));
    for (const row of CO_ACCOUNTS) {
      if (row.parentXmlid) expect(accounts.has(row.parentXmlid)).toBe(true);
      for (const t of row.taxXmlids) expect(taxes.has(t)).toBe(true);
      if (row.depreciationModelXmlid) expect(models.has(row.depreciationModelXmlid)).toBe(true);
    }
    for (const row of CO_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const c of row.childrenTaxXmlids) expect(taxes.has(c)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const group of CO_TAX_GROUPS) expect(group.countryCode).toBe('CO');
  });

  test('transcribed rows keep the Odoo values', () => {
    const customers = CO_ACCOUNTS.find((r) => r.xmlid === 'co_puc_130500');
    expect(customers).toEqual({
      xmlid: 'co_puc_130500',
      parentXmlid: 'l10n_co_group_1305',
      active: true,
      code: '130500',
      name: { en_US: 'Customers', es: 'Clientes' },
      description: null,
      reconcile: true,
      accountType: 'asset_receivable',
      taxXmlids: [],
      depreciationModelXmlid: null,
    });
    const urbanLand = CO_ACCOUNTS.find((r) => r.xmlid === 'co_puc_150405');
    expect(urbanLand?.taxXmlids).toEqual(['l10n_co_tax_6', 'l10n_co_tax_23']);
    expect(urbanLand?.depreciationModelXmlid).toBe('asset_20_year_linear');
    expect(CO_DEPRECIATION_MODELS.find((r) => r.xmlid === 'asset_20_year_linear')).toEqual({
      xmlid: 'asset_20_year_linear',
      method: 'linear',
      methodNumber: 20,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(CO_TAX_GROUPS.find((g) => g.xmlid === 'tax_group_iva_19')?.name).toEqual({
      en_US: 'IVA 19%',
    });
  });

  test('tax rows split top-level values from repartition lines', () => {
    const vat19 = CO_TAXES.find((t) => t.xmlid === 'l10n_co_tax_1');
    expect(vat19).toMatchObject({
      sequence: 0,
      name: { en_US: '19% VAT', es: '19% IVA' },
      amount: '19.0',
      amountType: 'percent',
      typeTaxUse: 'purchase',
      taxGroupXmlid: 'tax_group_iva_19',
      active: null,
    });
    expect(vat19?.repartitionLines).toEqual([
      { repartitionType: 'base', documentType: 'invoice', accountXmlid: null, factorPercent: null },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'co_puc_240810',
        factorPercent: null,
      },
      { repartitionType: 'base', documentType: 'refund', accountXmlid: null, factorPercent: null },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'co_puc_240810',
        factorPercent: null,
      },
    ]);
  });
});

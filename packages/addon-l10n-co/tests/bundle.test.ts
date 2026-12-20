import { describe, expect, test } from 'bun:test';

import { CO_ACCOUNTS, CO_DEPRECIATION_MODELS, CO_TAXES, CO_TAX_GROUPS } from '@odoo/addon-l10n-co';

const accountXmlids = new Set(CO_ACCOUNTS.map((row) => row.xmlid));
const taxXmlids = new Set(CO_TAXES.map((row) => row.xmlid));
const taxGroupXmlids = new Set(CO_TAX_GROUPS.map((row) => row.xmlid));
const depreciationXmlids = new Set(CO_DEPRECIATION_MODELS.map((row) => row.xmlid));

describe('CO deployment bundle (l10n_co data/template)', () => {
  test('pins the source counts', () => {
    expect(CO_ACCOUNTS).toHaveLength(801);
    expect(CO_TAX_GROUPS).toHaveLength(45);
    expect(CO_TAXES).toHaveLength(71);
    expect(CO_DEPRECIATION_MODELS).toHaveLength(5);

    expect(CO_ACCOUNTS.filter((row) => row.parentXmlid === null)).toHaveLength(9);
    expect(CO_ACCOUNTS.filter((row) => !row.active)).toHaveLength(390);
    expect(CO_ACCOUNTS.reduce((n, row) => n + row.taxXmlids.length, 0)).toBe(54);
    expect(CO_ACCOUNTS.filter((row) => row.depreciationModelXmlid !== null)).toHaveLength(8);
    expect(CO_TAXES.filter((row) => row.amountType === 'percent')).toHaveLength(65);
    expect(CO_TAXES.filter((row) => row.amountType === 'group')).toHaveLength(6);
    expect(CO_TAXES.reduce((n, row) => n + row.repartitionLines.length, 0)).toBe(262);
    expect(CO_TAXES.reduce((n, row) => n + row.childrenTaxXmlids.length, 0)).toBe(12);
    expect(CO_TAXES.filter((row) => !row.active)).toHaveLength(7);
  });

  test('every reference resolves inside the bundle', () => {
    for (const account of CO_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      for (const tax of account.taxXmlids) expect(taxXmlids.has(tax)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(depreciationXmlids.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
    for (const tax of CO_TAXES) {
      if (tax.taxGroupXmlid) expect(taxGroupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const child of tax.childrenTaxXmlids) expect(taxXmlids.has(child)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('xmlids and account codes are unique', () => {
    expect(accountXmlids.size).toBe(CO_ACCOUNTS.length);
    expect(taxXmlids.size).toBe(CO_TAXES.length);
    expect(taxGroupXmlids.size).toBe(CO_TAX_GROUPS.length);
    expect(depreciationXmlids.size).toBe(CO_DEPRECIATION_MODELS.length);
    expect(new Set(CO_ACCOUNTS.map((row) => row.code)).size).toBe(CO_ACCOUNTS.length);
  });

  test('the tax groups are all Colombian', () => {
    expect(CO_TAX_GROUPS.every((row) => row.countryCode === 'CO')).toBe(true);
  });

  test('pins the inactive taxes and their reason', () => {
    expect(
      CO_TAXES.filter((row) => !row.active)
        .map((row) => row.xmlid)
        .sort(),
    ).toEqual([
      'l10n_co_tax_14',
      'l10n_co_tax_15',
      'l10n_co_tax_4',
      'l10n_co_tax_49',
      'l10n_co_tax_50',
      'l10n_co_tax_51',
      'l10n_co_tax_52',
    ]);
  });

  test('pins a representative account row', () => {
    expect(CO_ACCOUNTS.find((row) => row.xmlid === 'co_puc_130500')).toEqual({
      xmlid: 'co_puc_130500',
      name: { en_US: 'Customers', es_419: 'Clientes' },
      description: null,
      code: '130500',
      accountType: 'asset_receivable',
      reconcile: true,
      active: true,
      parentXmlid: 'l10n_co_group_1305',
      taxXmlids: [],
      depreciationModelXmlid: null,
    });
  });

  test('pins the default sale and purchase taxes', () => {
    const sale = CO_TAXES.find((row) => row.xmlid === 'l10n_co_tax_8');
    const purchase = CO_TAXES.find((row) => row.xmlid === 'l10n_co_tax_1');
    expect(sale?.typeTaxUse).toBe('sale');
    expect(sale?.amount).toBe('19.0');
    expect(sale?.taxGroupXmlid).toBe('tax_group_iva_19');
    expect(purchase?.typeTaxUse).toBe('purchase');
    expect(purchase?.amount).toBe('19.0');
    expect(purchase?.taxGroupXmlid).toBe('tax_group_iva_19');
  });

  test('a group tax carries children and no template repartition lines', () => {
    const group = CO_TAXES.find((row) => row.xmlid === 'l10n_co_tax_49');
    expect(group?.amountType).toBe('group');
    expect(group?.active).toBe(false);
    expect(group?.childrenTaxXmlids).toEqual(['l10n_co_tax_1', 'l10n_co_tax_12']);
    expect(group?.repartitionLines).toEqual([]);
    // Odoo adds four default repartition lines when the template has none.
    for (const tax of CO_TAXES.filter((row) => row.amountType === 'group')) {
      expect(tax.repartitionLines).toHaveLength(0);
    }
  });

  test('keeps exact CSV decimal text on amounts and repartition factors', () => {
    const amounts = CO_TAXES.map((row) => row.amount).filter((amount) => amount !== null);
    expect(amounts).toContain('-2.85');
    expect(amounts).toContain('-1.104');
    expect(amounts).toContain('-0.414');
    const factors = CO_TAXES.flatMap((row) => row.repartitionLines)
      .map((line) => line.factorPercent)
      .filter((factor) => factor !== null);
    expect(factors).toContain('-100');
  });

  test('every repartition line names its type and document type', () => {
    for (const tax of CO_TAXES) {
      for (const line of tax.repartitionLines) {
        expect(line.repartitionType).not.toBe('');
        expect(line.documentType).not.toBe('');
      }
    }
  });

  test('pins the depreciation models', () => {
    expect(CO_DEPRECIATION_MODELS).toEqual([
      {
        xmlid: 'asset_no_depreciation',
        method: 'no_depreciation',
        methodNumber: '0',
        methodPeriod: '12',
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_1_year_linear',
        method: 'linear',
        methodNumber: '1',
        methodPeriod: '12',
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_5_year_linear',
        method: 'linear',
        methodNumber: '5',
        methodPeriod: '12',
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_10_year_linear',
        method: 'linear',
        methodNumber: '10',
        methodPeriod: '12',
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_20_year_linear',
        method: 'linear',
        methodNumber: '20',
        methodPeriod: '12',
        methodProgressFactor: null,
      },
    ]);
  });
});

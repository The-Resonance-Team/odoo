import { describe, expect, test } from 'bun:test';

import {
  CZ_ACCOUNTS,
  CZ_COUNTS,
  CZ_DEPRECIATION_MODELS,
  CZ_FISCAL_POSITIONS,
  CZ_TAG_NAMES,
  CZ_TAXES,
  CZ_TAX_GROUPS,
  CZ_TAX_OFFICES,
} from '@odoo/addon-l10n-cz';

// Values transcribed from odoo-old/addons/l10n_cz/data (Odoo 20 @ 67611077d3ee).
describe('CZ bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts are the generated ones', () => {
    expect(CZ_COUNTS).toEqual({
      accountRows: 322,
      taxGroups: 4,
      fiscalPositions: 4,
      fiscalPositionAccountMappings: 4,
      taxes: 32,
      percentTaxes: 32,
      groupTaxes: 0,
      repartitionLines: 148,
      tagNames: 38,
      depreciationModels: 6,
      taxOffices: 214,
    });
    expect(CZ_ACCOUNTS).toHaveLength(322);
    expect(CZ_TAXES).toHaveLength(32);
    expect(CZ_TAX_GROUPS).toHaveLength(4);
    expect(CZ_FISCAL_POSITIONS).toHaveLength(4);
    expect(CZ_DEPRECIATION_MODELS).toHaveLength(6);
    expect(CZ_TAX_OFFICES).toHaveLength(214);
  });

  test('accounts keep unique xmlids and codes and exact translated names', () => {
    expect(new Set(CZ_ACCOUNTS.map((account) => account.xmlid)).size).toBe(322);
    expect(new Set(CZ_ACCOUNTS.map((account) => account.code)).size).toBe(322);
    const vatInput = CZ_ACCOUNTS.find((account) => account.xmlid === 'chart_cz_343121');
    expect(vatInput).toMatchObject({
      code: '343121',
      accountType: 'asset_current',
      reconcile: false,
      // The CZ CSV leaves non_trade empty; the Odoo default applies at load.
      nonTrade: null,
      depreciationModelXmlid: null,
    });
    expect(vatInput?.name).toEqual({
      en_US: 'VAT basic rate input',
      cs_CZ: 'DPH základní sazba vstup',
    });
    expect(CZ_ACCOUNTS.find((account) => account.xmlid === 'chart_cz_311000')?.reconcile).toBe(
      true,
    );
    expect(CZ_ACCOUNTS.filter((account) => account.taxXmlids.length > 0)).toHaveLength(46);
    expect(CZ_ACCOUNTS.filter((account) => account.depreciationModelXmlid !== null)).toHaveLength(
      9,
    );
  });

  test('tax groups are the four CZ VAT rates', () => {
    expect(CZ_TAX_GROUPS.map((group) => [group.xmlid, group.countryCode])).toEqual([
      ['tax_group_vat_21', 'CZ'],
      ['tax_group_vat_15', 'CZ'],
      ['tax_group_vat_12', 'CZ'],
      ['tax_group_vat_0', 'CZ'],
    ]);
  });

  test('taxes keep Odoo names, including trailing spaces', () => {
    const sale21 = CZ_TAXES.find((tax) => tax.xmlid === 'l10n_cz_21_domestic_supplies');
    expect(sale21).toMatchObject({
      amount: '21',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxScope: 'consu',
      taxGroupXmlid: 'tax_group_vat_21',
      fiscalPositionXmlids: ['fiscal_position_domestic_cz', 'fiscal_position_eu_private_cz'],
    });
    expect(sale21?.name).toEqual({ en_US: '21% G ', cs_CZ: '21% G' });
    expect(sale21?.repartitionLines).toHaveLength(4);
    expect(sale21?.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['VAT 1 Base'],
      ['VAT 1 Tax'],
      ['VAT 1 Base'],
      ['VAT 1 Tax'],
    ]);
    expect(sale21?.repartitionLines[1].accountXmlid).toBe('chart_cz_343221');
  });

  test('the import tax carries two tags on one repartition line and 12 originals', () => {
    const importTax = CZ_TAXES.find((tax) => tax.xmlid === 'l10n_cz_import_goods_tax_authority');
    expect(importTax?.repartitionLines[0].tagNames).toEqual(['VAT 42 Base', 'VAT 42 Total']);
    expect(importTax?.originalTaxXmlids).toHaveLength(12);
    expect(importTax?.originalTaxXmlids).toContain('l10n_cz_not_subject_vat');
    expect(CZ_TAXES.filter((tax) => tax.originalTaxXmlids.length > 0)).toHaveLength(8);
  });

  test('fiscal positions keep their account mappings', () => {
    const byXmlid = new Map(CZ_FISCAL_POSITIONS.map((position) => [position.xmlid, position]));
    expect(byXmlid.get('fiscal_position_intra_community')?.accountMappings).toEqual([
      { srcXmlid: 'chart_cz_604000', destXmlid: 'chart_cz_604200' },
      { srcXmlid: 'chart_cz_602100', destXmlid: 'chart_cz_602200' },
    ]);
    expect(byXmlid.get('fiscal_position_extra_community')?.accountMappings).toEqual([
      { srcXmlid: 'chart_cz_604100', destXmlid: 'chart_cz_604300' },
      { srcXmlid: 'chart_cz_602100', destXmlid: 'chart_cz_602300' },
    ]);
    expect(byXmlid.get('fiscal_position_intra_community')?.countryGroupXmlid).toBe(
      'account.europe_vat',
    );
    expect(byXmlid.get('fiscal_position_domestic_cz')?.countryCode).toBe('CZ');
  });

  test('depreciation models keep the CSV values', () => {
    expect(CZ_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(CZ_DEPRECIATION_MODELS.at(-1)?.methodNumber).toBe(30);
  });

  test('tax offices keep every CSV row', () => {
    expect(CZ_TAX_OFFICES[0]).toEqual({
      xmlid: 'tax_office_1',
      workplaceCode: 2001,
      code: 451,
      name: 'Regional office for Prague 1',
      region: 'Prague',
    });
    expect(CZ_TAX_OFFICES.at(-1)?.workplaceCode).toBe(3312);
    expect(new Set(CZ_TAX_OFFICES.map((office) => office.workplaceCode)).size).toBe(214);
  });

  test('tag names are exactly the distinct repartition tags', () => {
    const fromLines = new Set(
      CZ_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((l) => l.tagNames)),
    );
    expect([...fromLines].sort()).toEqual([...CZ_TAG_NAMES].sort());
    expect(CZ_TAG_NAMES).toHaveLength(38);
  });
});

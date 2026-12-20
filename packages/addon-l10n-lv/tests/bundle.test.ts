import { describe, expect, test } from 'bun:test';

import {
  LV_ACCOUNTS,
  LV_COUNTS,
  LV_FISCAL_POSITIONS,
  LV_PROVENANCE,
  LV_TAGS,
  LV_TAXES,
  LV_TAX_GROUPS,
  type LvTaxBundleRow,
} from '@odoo/addon-l10n-lv';

const tax = (xmlid: string): LvTaxBundleRow => {
  const row = LV_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

describe('LV chart bundle (l10n_lv template data)', () => {
  test('pins the generated counts', () => {
    expect(LV_COUNTS).toEqual({
      accounts: 244,
      taxGroups: 5,
      fiscalPositions: 4,
      tags: 32,
      taxes: 30,
      percentTaxes: 30,
      groupTaxes: 0,
      repartitionLines: 142,
      tagNameLinks: 184,
      distinctTagNames: 31,
      fiscalPositionLinks: 47,
      originalTaxLinks: 26,
    });
    expect(LV_ACCOUNTS).toHaveLength(LV_COUNTS.accounts);
    expect(LV_TAX_GROUPS).toHaveLength(LV_COUNTS.taxGroups);
    expect(LV_FISCAL_POSITIONS).toHaveLength(LV_COUNTS.fiscalPositions);
    expect(LV_TAGS).toHaveLength(LV_COUNTS.tags);
    expect(LV_TAXES).toHaveLength(LV_COUNTS.taxes);
    expect(LV_TAXES.reduce((sum, row) => sum + row.repartitionLines.length, 0)).toBe(
      LV_COUNTS.repartitionLines,
    );
  });

  test('provenance names the pinned Odoo commit and sources', () => {
    expect(LV_PROVENANCE.module).toBe('l10n_lv');
    expect(LV_PROVENANCE.template).toBe('lv');
    expect(LV_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(LV_PROVENANCE.sources).toContain('data/template/account.tax-lv.csv');
  });

  test('accounts have unique xmlids and codes', () => {
    expect(new Set(LV_ACCOUNTS.map((row) => row.xmlid)).size).toBe(244);
    expect(new Set(LV_ACCOUNTS.map((row) => row.code)).size).toBe(244);
    const lengths: Record<number, number> = {};
    for (const account of LV_ACCOUNTS) {
      lengths[account.code.length] = (lengths[account.code.length] ?? 0) + 1;
      expect(account.name.en_US).toBeTruthy();
    }
    // Four accounts use five digits (e.g. the 26291 suspense account).
    expect(lengths).toEqual({ 4: 240, 5: 4 });
  });

  test('pins representative account rows', () => {
    expect(LV_ACCOUNTS.find((row) => row.xmlid === 'a2310')).toEqual({
      xmlid: 'a2310',
      name: {
        en_US: 'Accounts receivable – trade',
        lv_LV: 'Norēķini ar pircējiem un pasūtītājiem',
      },
      code: '2310',
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: null,
    });
    expect(LV_ACCOUNTS.find((row) => row.xmlid === 'a26291')?.code).toBe('26291');
    expect(LV_ACCOUNTS.find((row) => row.xmlid === 'a5721')?.accountType).toBe('liability_current');
  });

  test('tax groups and fiscal positions are pinned', () => {
    expect(LV_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_vat_0', name: { en_US: 'VAT 0%', lv_LV: 'PVN 0%' }, countryCode: 'LV' },
      {
        xmlid: 'tax_group_vat_exempt',
        name: { en_US: 'W/O VAT', lv_LV: 'BEZ PVN' },
        countryCode: 'LV',
      },
      { xmlid: 'tax_group_vat_5', name: { en_US: 'VAT 5%', lv_LV: 'PVN 5%' }, countryCode: 'LV' },
      {
        xmlid: 'tax_group_vat_12',
        name: { en_US: 'VAT 12%', lv_LV: 'PVN 12%' },
        countryCode: 'LV',
      },
      {
        xmlid: 'tax_group_vat_21',
        name: { en_US: 'VAT 21%', lv_LV: 'PVN 21%' },
        countryCode: 'LV',
      },
    ]);
    expect(LV_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_lv_domestic',
        sequence: 10,
        name: { en_US: 'Domestic', lv_LV: 'Iekšzemes' },
        autoApply: true,
        vatRequired: false,
        countryCode: 'LV',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_lv_eu',
        sequence: 20,
        name: { en_US: 'EU Companies', lv_LV: 'EU uzņēmumi' },
        autoApply: true,
        vatRequired: true,
        countryCode: null,
        countryGroupXmlid: 'account.europe_vat',
      },
      {
        xmlid: 'fiscal_position_lv_eu_private',
        sequence: 30,
        name: { en_US: 'EU Consumer', lv_LV: 'EU patērētājs' },
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: 'account.europe_vat',
      },
      {
        xmlid: 'fiscal_position_lv_ex',
        sequence: 40,
        name: { en_US: 'Outside EU', lv_LV: 'Ārpus EU' },
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('taxes keep the CSV repartition split', () => {
    expect(LV_TAXES).toHaveLength(30);
    expect(LV_TAXES.every((row) => row.amountType === 'percent')).toBe(true);
    expect(
      LV_TAXES.every((row) => row.typeTaxUse === 'sale' || row.typeTaxUse === 'purchase'),
    ).toBe(true);
    expect(LV_TAXES.reduce((sum, row) => sum + row.repartitionLines.length, 0)).toBe(142);
    expect(tax('VAT_P_R_21_LV').repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '60',
      '40',
      '100',
      '60',
      '40',
    ]);
    expect(tax('VAT_P_EU_G_21_LV').originalTaxXmlids).toEqual(['VAT_P_G_21_LV']);
    expect(tax('VAT_P_EU_G_21_LV').repartitionLines[2]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '-100',
      tagNames: ['64', 'G'],
      accountXmlid: 'a5721',
    });
  });

  test('pins one full tax row', () => {
    expect(tax('VAT_S_G_21_LV')).toEqual({
      xmlid: 'VAT_S_G_21_LV',
      name: { en_US: '21% G' },
      description: { en_US: 'Sale 21% in country Goods', lv_LV: 'Pārdod 21% valstī - Preces' },
      invoiceLegalNotes: null,
      amount: '21.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_21',
      fiscalPositionXmlids: ['fiscal_position_lv_domestic', 'fiscal_position_lv_eu_private'],
      originalTaxXmlids: [],
      includeBaseAmount: false,
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['41'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['52'],
          accountXmlid: 'a5721',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['41'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['52'],
          accountXmlid: 'a5721',
        },
      ],
    });
    expect(tax('VAT_S_EU_S_0_LV').invoiceLegalNotes).toBe(
      'VAT Reverse charge - Article 196 of the Directive 2006/112/EC',
    );
  });

  test('declared tax tags are pinned', () => {
    expect(LV_TAGS).toHaveLength(32);
    expect(LV_TAGS[0]).toEqual({
      xmlid: 'tag_pvn_representation',
      name: 'Rep',
      applicability: 'taxes',
      countryCode: 'LV',
    });
    expect(new Set(LV_TAGS.map((row) => row.name)).size).toBe(32);
    expect(LV_TAGS.every((row) => row.applicability === 'taxes')).toBe(true);
    expect(LV_TAGS.every((row) => row.countryCode === 'LV')).toBe(true);
  });
});

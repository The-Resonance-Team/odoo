import { describe, expect, test } from 'bun:test';

import {
  PT_ACCOUNTS,
  PT_COUNTS,
  PT_FISCAL_POSITIONS,
  PT_TAXES,
  PT_TAX_GROUPS,
  type PtTaxBundleRow,
} from '@odoo/addon-l10n-pt';

const tax = (xmlid: string): PtTaxBundleRow => {
  const found = PT_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('Portugal bundle counts (l10n_pt CSVs)', () => {
  test('pins the generated counts', () => {
    expect(PT_COUNTS).toEqual({
      accounts: 642,
      accountCodes: 642,
      taxGroups: 10,
      taxes: 43,
      saleTaxes: 13,
      purchaseTaxes: 30,
      percentTaxes: 43,
      repartitionLines: 208,
      tagNames: 16,
      fiscalPositions: 4,
      fiscalPositionLinks: 62,
      taxAlternatives: 40,
    });
    expect(PT_ACCOUNTS).toHaveLength(642);
    expect(new Set(PT_ACCOUNTS.map((row) => row.code)).size).toBe(642);
    expect(PT_TAX_GROUPS).toHaveLength(10);
    expect(PT_TAXES).toHaveLength(43);
    expect(PT_FISCAL_POSITIONS).toHaveLength(4);
  });

  test('every tax and fiscal position is active and every tax is a percent tax', () => {
    expect(PT_TAXES.every((row) => row.active)).toBe(true);
    expect(PT_TAXES.every((row) => row.amountType === 'percent')).toBe(true);
    expect(PT_TAXES.filter((row) => row.typeTaxUse === 'sale')).toHaveLength(13);
    expect(PT_TAXES.filter((row) => row.typeTaxUse === 'purchase')).toHaveLength(30);
  });
});

describe('Portugal bundle rows', () => {
  test('accounts carry code, taxonomy code and translated name', () => {
    const cash = PT_ACCOUNTS.find((row) => row.xmlid === 'chart_11');
    expect(cash).toEqual({
      xmlid: 'chart_11',
      code: '11',
      taxonomyCode: 1,
      name: { en_US: 'Cash', pt_PT: 'Caixa' },
      accountType: 'asset_cash',
      reconcile: false,
      nonTrade: null,
    });
    const vat = PT_ACCOUNTS.find((row) => row.xmlid === 'chart_2433');
    expect(vat?.taxonomyCode).toBe(75);
    expect(vat?.name).toEqual({ en_US: 'VAT - Liquidated', pt_PT: 'IVA - Liquidado' });
    expect(vat?.accountType).toBe('liability_current');
    expect(PT_ACCOUNTS.find((row) => row.xmlid === 'chart_331')?.taxonomyCode).toBe(171);
  });

  test('tax groups keep their country refs (only some declare base.pt)', () => {
    const group = (xmlid: string) => PT_TAX_GROUPS.find((row) => row.xmlid === xmlid);
    expect(group('tax_group_iva_0')).toEqual({
      xmlid: 'tax_group_iva_0',
      name: { en_US: 'VAT 0%', pt_PT: 'IVA 0%' },
      countryXmlid: 'base.pt',
      countryCode: 'PT',
    });
    expect(group('tax_group_iva_4')?.countryXmlid).toBeNull();
    expect(group('tax_group_iva_4')?.countryCode).toBeNull();
    expect(PT_TAX_GROUPS.filter((row) => row.countryXmlid === 'base.pt')).toHaveLength(4);
  });

  test('fiscal positions keep sequence, country and country group', () => {
    const position = (xmlid: string) => PT_FISCAL_POSITIONS.find((row) => row.xmlid === xmlid);
    expect(position('fiscal_position_national_customers')).toEqual({
      xmlid: 'fiscal_position_national_customers',
      sequence: 10,
      name: { en_US: 'Portugal', pt_PT: 'Portugal' },
      autoApply: true,
      vatRequired: false,
      countryXmlid: 'base.pt',
      countryGroupXmlid: null,
    });
    expect(position('fiscal_position_foreign_eu')?.sequence).toBe(20);
    expect(position('fiscal_position_foreign_eu')?.vatRequired).toBe(true);
    expect(position('fiscal_position_foreign_eu')?.countryGroupXmlid).toBe('account.europe_vat');
    expect(position('fiscal_position_foreign_eu_private')?.sequence).toBe(30);
    expect(position('fiscal_position_foreign_other')?.sequence).toBe(40);
    expect(position('fiscal_position_foreign_other')?.countryGroupXmlid).toBeNull();
    expect(PT_FISCAL_POSITIONS.every((row) => row.autoApply)).toBe(true);
  });

  test('the normal sale tax keeps its four repartition lines', () => {
    const row = tax('iva_pt_sale_normal');
    expect(row.name).toEqual({ en_US: '23%' });
    expect(row.amount).toBe('23.0');
    expect(row.sequence).toBe(10);
    expect(row.taxGroupXmlid).toBe('tax_group_iva_23');
    expect(row.fiscalPositionXmlids).toEqual([
      'fiscal_position_national_customers',
      'fiscal_position_foreign_eu_private',
    ]);
    expect(row.repartitionLines).toEqual([
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['trp_base_3'],
        accountXmlid: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['trp_tax_favor_state_4'],
        accountXmlid: 'chart_2433',
      },
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'refund',
        tagNames: ['trp_base_3'],
        accountXmlid: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['trp_tax_favor_state_4'],
        accountXmlid: 'chart_2433',
      },
    ]);
  });

  test('EU purchase taxes carry the reverse-charge lines and their alternative', () => {
    const row = tax('iva_pt_purchase_eu_normal_bens');
    expect(row.taxScope).toBe('consu');
    expect(row.repartitionLines).toHaveLength(6);
    expect(row.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '100',
      '-100',
      '100',
      '100',
      '-100',
    ]);
    expect(row.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['trp_base_12'],
      ['trp_tax_favor_company_22'],
      ['trp_tax_favor_state_13'],
      ['trp_base_12'],
      ['trp_tax_favor_company_22'],
      ['trp_tax_favor_state_13'],
    ]);
    expect(row.originalTaxXmlids).toEqual(['iva_pt_purchase_normal']);
  });

  test('description@pt is kept beside the English description', () => {
    expect(tax('iva_pt_sale_isenta_art9').description).toEqual({
      en_US: '0% Art. 9',
      pt_PT: '0% Art. 9.º',
    });
    expect(tax('iva_pt_sale_normal').description).toBeNull();
  });
});

describe('Portugal bundle referential integrity', () => {
  test('every tax, tag, account and position reference resolves', () => {
    const accountXmlids = new Set(PT_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(PT_TAX_GROUPS.map((row) => row.xmlid));
    const positionXmlids = new Set(PT_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxXmlids = new Set(PT_TAXES.map((row) => row.xmlid));
    for (const row of PT_TAXES) {
      if (row.taxGroupXmlid) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const fp of row.fiscalPositionXmlids) expect(positionXmlids.has(fp)).toBe(true);
      for (const alt of row.originalTaxXmlids) expect(taxXmlids.has(alt)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

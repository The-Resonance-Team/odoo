import { describe, expect, test } from 'bun:test';

import {
  MN_ACCOUNTS,
  MN_ACCOUNT_BY_XMLID,
  MN_ACCOUNT_TAGS,
  MN_ACCOUNT_TAG_BY_XMLID,
  MN_COUNTRY_CODE,
  MN_COUNTS,
  MN_DEMO_COMPANY,
  MN_FISCAL_POSITIONS,
  MN_FISCAL_POSITION_BY_XMLID,
  MN_PROVENANCE,
  MN_TAXES,
  MN_TAX_BY_XMLID,
  MN_TAX_GROUPS,
  MN_TAX_GROUP_BY_XMLID,
  MN_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-mn';

describe('MN bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 304 accounts, 6 groups, 4 positions, 41 taxes, 164 lines, 36 tags', () => {
    expect(MN_ACCOUNTS).toHaveLength(304);
    expect(MN_TAX_GROUPS).toHaveLength(6);
    expect(MN_FISCAL_POSITIONS).toHaveLength(4);
    expect(MN_TAXES).toHaveLength(41);
    expect(MN_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    expect(MN_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(164);
    expect(MN_TAXES.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0)).toBe(41);
    expect(MN_ACCOUNT_TAGS).toHaveLength(36);
    expect(MN_TAX_TAG_NAMES).toHaveLength(new Set(MN_TAX_TAG_NAMES).size);
    expect(new Set(MN_ACCOUNTS.map((a) => a.xmlid)).size).toBe(MN_ACCOUNTS.length);
    expect(new Set(MN_TAXES.map((t) => t.xmlid)).size).toBe(MN_TAXES.length);
    expect(MN_TAXES.filter((t) => t.typeTaxUse === 'sale')).toHaveLength(25);
    expect(MN_TAXES.filter((t) => t.typeTaxUse === 'purchase')).toHaveLength(16);
    expect(MN_COUNTS).toMatchObject({
      accounts: 304,
      taxGroups: 6,
      fiscalPositions: 4,
      taxes: 41,
      repartitionLines: 164,
      accountTags: 36,
    });
  });

  test('the bundle is the pinned Odoo 20 source', () => {
    expect(MN_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(MN_PROVENANCE.source).toBe('addons/l10n_mn');
  });

  test('exact decimal amounts stay text', () => {
    const values = new Set(MN_TAXES.map((t) => t.amount));
    expect(values.has('10.0')).toBe(true);
    expect(values.has('0.0')).toBe(true);
    expect(MN_TAX_BY_XMLID.get('account_tax_sale_vat1')?.amount).toBe('10.0');
    expect(MN_TAX_BY_XMLID.get('account_tax_sale_vat2')?.amount).toBe('0.0');
  });

  test('8-digit account codes and the mn_MN translation are carried', () => {
    const cash = MN_ACCOUNT_BY_XMLID.get('account_template_1001_0101');
    expect(cash?.code).toBe('10010101');
    expect(cash?.name).toEqual({ en_US: 'Cash', mn_MN: 'Бэлэн мөнгө' });
    expect(cash?.accountType).toBe('asset_cash');
    expect(MN_ACCOUNTS.every((a) => a.code.length === 8)).toBe(true);
  });

  test('tax groups and fiscal positions are keyed and translated', () => {
    expect(MN_TAX_GROUP_BY_XMLID.get('account_tax_group1')?.name.mn_MN).toBe('НӨАТ ногдох бараа');
    expect(MN_TAX_GROUP_BY_XMLID.get('account_tax_group1')?.countryCode).toBe('MN');
    const fp = MN_FISCAL_POSITION_BY_XMLID.get('fiscal_position_vat0');
    expect(fp?.autoApply).toBe(true);
    expect(fp?.countryCode).toBe('MN');
    expect(fp?.sequence).toBe(10);
    expect(MN_FISCAL_POSITION_BY_XMLID.get('fiscal_position_vat2')?.autoApply).toBe(false);
  });

  test('repartition lines keep their tags and accounts resolve', () => {
    const sale = MN_TAX_BY_XMLID.get('account_tax_sale_vat1');
    expect(sale?.taxGroupXmlid).toBe('account_tax_group1');
    expect(sale?.repartitionLines.map((l) => l.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
    expect(sale?.repartitionLines.map((l) => l.documentType)).toEqual([
      'invoice',
      'invoice',
      'refund',
      'refund',
    ]);
    expect(sale?.repartitionLines[0]?.tagNames).toEqual(['TT3a[5]']);
    expect(sale?.repartitionLines[0]?.factorPercent).toBe('100');
    for (const tax of MN_TAXES) {
      if (tax.taxGroupXmlid) expect(MN_TAX_GROUP_BY_XMLID.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) {
        expect(MN_FISCAL_POSITION_BY_XMLID.has(fp)).toBe(true);
      }
      for (const original of tax.originalTaxIds) expect(MN_TAX_BY_XMLID.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(MN_ACCOUNT_BY_XMLID.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('account tags carry applicability and the mn translation', () => {
    const tag = MN_ACCOUNT_TAG_BY_XMLID.get('account_cashflow_tag_111');
    expect(tag?.applicability).toBe('accounts');
    expect(tag?.countryCode).toBeNull();
    expect(tag?.name.en_US).toBe('CF:[1.1.1] Income from the sale of goods and services');
    expect(tag?.name.mn_MN).toBe('CF:[1.1.1] Бараа борлуулсан, үйлчилгээ үзүүлсний орлого');
  });

  test('demo company data', () => {
    expect(MN_COUNTRY_CODE).toBe('MN');
    expect(MN_DEMO_COMPANY.partner.countryCode).toBe('MN');
    expect(MN_DEMO_COMPANY.partner.stateXmlid).toBe('base.state_mn_35');
    expect(MN_DEMO_COMPANY.partner.city).toBe('Улаанбаатар');
    expect(MN_DEMO_COMPANY.partner.zip).toBe('16092');
    expect(MN_DEMO_COMPANY.company.name).toBe('MN Company');
  });
});

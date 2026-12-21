import { describe, expect, test } from 'bun:test';

import {
  FI_ACCOUNTS,
  FI_ACCOUNT_TAGS,
  FI_FISCAL_POSITIONS,
  FI_TAXES,
  FI_TAX_GROUPS,
  FI_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-fi';

describe('Finnish bundle counts', () => {
  test('pins every generated count', () => {
    expect(FI_ACCOUNTS).toHaveLength(971);
    expect(FI_ACCOUNT_TAGS).toHaveLength(134);
    expect(FI_TAX_GROUPS).toHaveLength(6);
    expect(FI_FISCAL_POSITIONS).toHaveLength(6);
    expect(FI_TAXES).toHaveLength(52);
    expect(FI_TAX_TAG_NAMES).toHaveLength(19);
  });

  test('pins the tax shape', () => {
    expect(FI_TAXES.filter((tax) => tax.amountType === 'group')).toHaveLength(0);
    expect(FI_TAXES.reduce((sum, tax) => sum + tax.repartitionLines.length, 0)).toBe(238);
    expect(FI_TAXES.filter((tax) => tax.repartitionLines.length === 4)).toHaveLength(34);
    expect(FI_TAXES.filter((tax) => tax.repartitionLines.length === 6)).toHaveLength(17);
    // tax_dom_purchase_0 has no repartition lines in the CSV; Odoo's runtime
    // default lines are not part of the source data.
    expect(FI_TAXES.filter((tax) => tax.repartitionLines.length === 0)).toHaveLength(1);
  });
});

describe('Finnish accounts', () => {
  test('maps the CSV columns of one full row', () => {
    const account = FI_ACCOUNTS.find((row) => row.xmlid === 'account_1501');
    expect(account).toEqual({
      xmlid: 'account_1501',
      code: '1501',
      name: { en_US: 'Raw materials and consumables', fi_FI: 'Aineet ja tarvikkeet' },
      accountType: 'asset_current',
      reconcile: false,
      nonTrade: null,
      tagXmlids: ['account_tag_materials_and_supplies_inventories'],
    });
  });

  test('every account tag resolves to a tag record', () => {
    const known = new Set(FI_ACCOUNT_TAGS.map((tag) => tag.xmlid));
    for (const account of FI_ACCOUNTS) {
      for (const tag of account.tagXmlids) expect(known.has(tag)).toBe(true);
    }
    expect(FI_ACCOUNTS.filter((a) => a.tagXmlids.length > 0)).toHaveLength(899);
  });

  test('keeps account codes unique', () => {
    expect(new Set(FI_ACCOUNTS.map((a) => a.code)).size).toBe(FI_ACCOUNTS.length);
  });
});

describe('Finnish tax groups and fiscal positions', () => {
  test('all tax groups declare Finland', () => {
    expect(FI_TAX_GROUPS.every((group) => group.countryCode === 'FI')).toBe(true);
    expect(FI_TAX_GROUPS.find((g) => g.xmlid === 'tax_group_25_5')).toEqual({
      xmlid: 'tax_group_25_5',
      name: { en_US: 'VAT 25.5%', fi_FI: 'ALV 25.5%' },
      countryCode: 'FI',
    });
  });

  test('maps the fiscal positions', () => {
    const finland = FI_FISCAL_POSITIONS.find((p) => p.xmlid === 'finland');
    expect(finland).toEqual({
      xmlid: 'finland',
      name: { en_US: 'Finland', fi_FI: 'Suomi' },
      countryCode: 'FI',
      autoApply: true,
      vatRequired: false,
      sequence: 20,
      countryGroupXmlid: null,
    });
    const eu = FI_FISCAL_POSITIONS.find((p) => p.xmlid === 'eu');
    expect(eu?.countryGroupXmlid).toBe('account.europe_vat');
    expect(eu?.vatRequired).toBe(true);
    expect(eu?.countryCode).toBeNull();
  });
});

describe('Finnish taxes', () => {
  test('maps one tax with its inline and continuation repartition lines', () => {
    const tax = FI_TAXES.find((row) => row.xmlid === 'tax_dom_sales_goods_25_5');
    expect(tax).toEqual({
      xmlid: 'tax_dom_sales_goods_25_5',
      name: { en_US: '25.5%' },
      description: null,
      invoiceLabel: { en_US: '25.5%', fi_FI: '25.5%' },
      amount: '25.5',
      amountType: 'percent',
      typeTaxUse: 'sale',
      active: true,
      includeBaseAmount: false,
      taxGroupXmlid: 'tax_group_25_5',
      childrenTaxXmlids: [],
      originalTaxXmlids: [],
      fiscalPositionXmlids: ['eu_no_vat', 'finland'],
      invoiceLegalNotes: null,
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          accountXmlid: null,
          tagNames: [],
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          accountXmlid: 'account_2930',
          tagNames: ['fi_320'],
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          accountXmlid: null,
          tagNames: [],
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          accountXmlid: 'account_2930',
          tagNames: ['fi_320'],
        },
      ],
    });
  });

  test('every tax reference resolves', () => {
    const taxIds = new Set(FI_TAXES.map((t) => t.xmlid));
    const groupIds = new Set(FI_TAX_GROUPS.map((g) => g.xmlid));
    const positionIds = new Set(FI_FISCAL_POSITIONS.map((p) => p.xmlid));
    for (const tax of FI_TAXES) {
      for (const id of tax.originalTaxXmlids) expect(taxIds.has(id)).toBe(true);
      for (const id of tax.childrenTaxXmlids) expect(taxIds.has(id)).toBe(true);
      for (const id of tax.fiscalPositionXmlids) expect(positionIds.has(id)).toBe(true);
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
    }
    expect(FI_TAXES.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0)).toBe(51);
    expect(FI_TAXES.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0)).toBe(78);
  });

  test('taxTagNames is the first-seen union of the repartition tags', () => {
    const seen: string[] = [];
    for (const tax of FI_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const name of line.tagNames) if (!seen.includes(name)) seen.push(name);
      }
    }
    expect(FI_TAX_TAG_NAMES).toEqual(seen);
  });

  test('keeps the inactive taxes the CSV marks False', () => {
    const inactive = FI_TAXES.filter((t) => !t.active).map((t) => t.xmlid);
    expect(inactive).toHaveLength(28);
    expect(inactive).toContain('tax_dom_sales_goods_14');
    expect(inactive).toContain('import_deduct25_5');
    expect(inactive).not.toContain('tax_dom_sales_goods_25_5');
  });
});

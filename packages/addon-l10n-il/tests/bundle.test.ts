import { describe, expect, test } from 'bun:test';

import {
  IL_ACCOUNTS,
  IL_ACCOUNT_TAGS,
  IL_COUNTS,
  IL_FISCAL_POSITIONS,
  IL_PROVENANCE,
  IL_TAXES,
  IL_TAX_GROUPS,
  IL_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-il';

describe('IL bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('provenance names the module, template and pinned commit', () => {
    expect(IL_PROVENANCE.module).toBe('l10n_il');
    expect(IL_PROVENANCE.template).toBe('il');
    expect(IL_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(IL_PROVENANCE.sources).toContain('data/template/account.tax-il.csv');
  });

  test('counts: 96 accounts (10 groups), 5 tags, 4 groups, 6 positions, 13 taxes, 58 lines', () => {
    expect(IL_COUNTS).toEqual({
      accounts: 96,
      accountGroups: 10,
      accountTags: 5,
      taxGroups: 4,
      fiscalPositions: 6,
      taxes: 13,
      percentTaxes: 12,
      divisionTaxes: 1,
      repartitionLines: 58,
      taxTagNames: 10,
      fiscalPositionLinks: 15,
      originalTaxLinks: 7,
    });
    expect(IL_ACCOUNTS).toHaveLength(96);
    expect(IL_ACCOUNT_TAGS).toHaveLength(5);
    expect(IL_TAX_GROUPS).toHaveLength(4);
    expect(IL_FISCAL_POSITIONS).toHaveLength(6);
    expect(IL_TAXES).toHaveLength(13);
    expect(new Set(IL_ACCOUNTS.map((row) => row.xmlid)).size).toBe(96);
    expect(new Set(IL_TAXES.map((row) => row.xmlid)).size).toBe(13);
  });

  test('the chart is a parent-before-child tree', () => {
    const position = new Map(IL_ACCOUNTS.map((row, index) => [row.xmlid, index]));
    for (const row of IL_ACCOUNTS) {
      if (row.parentXmlid === null) continue;
      const parent = position.get(row.parentXmlid);
      expect(parent).toBeDefined();
      expect(parent!).toBeLessThan(position.get(row.xmlid)!);
    }
    const groups = IL_ACCOUNTS.filter((row) => row.active === false);
    expect(groups).toHaveLength(10);
    expect(groups.every((row) => row.parentXmlid === null && row.code?.includes('-'))).toBe(true);
  });

  test('active accounts carry six-digit codes; the ten groups carry ranges', () => {
    const active = IL_ACCOUNTS.filter((row) => row.active === true);
    expect(active).toHaveLength(86);
    for (const row of active) expect(row.code).toMatch(/^\d{6}$/);
    expect(IL_ACCOUNTS.filter((row) => row.active === null)).toHaveLength(0);
  });

  test('representative accounts keep their Odoo types and flags', () => {
    const byXmlid = new Map(IL_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('il_account_101200')).toMatchObject({
      code: '101200',
      accountType: 'asset_receivable',
      reconcile: true,
      parentXmlid: 'il_group_101110',
    });
    expect(byXmlid.get('il_account_111100')).toMatchObject({
      code: '111100',
      accountType: 'liability_payable',
      reconcile: true,
    });
    expect(byXmlid.get('il_account_200000')).toMatchObject({
      accountType: 'income',
      tagXmlids: ['account.account_tag_operating'],
    });
    expect(byXmlid.get('il_account_212200')).toMatchObject({
      accountType: 'expense',
      tagXmlids: ['account.account_tag_investing'],
    });
  });

  test('Hebrew translations are kept next to the English source', () => {
    const receivable = IL_ACCOUNTS.find((row) => row.xmlid === 'il_account_101200');
    expect(receivable?.name).toEqual({ en_US: 'Account Receivable', he_IL: 'חשבון לקוחות' });
    const vendorTag = IL_ACCOUNT_TAGS.find(
      (row) => row.xmlid === 'account_tag_retention_tax_vendor_account',
    );
    expect(vendorTag?.name).toEqual({
      en_US: 'Withholding Vendor Tax Account',
      he_IL: 'ניכוי מס במקור- ספקים',
    });
    expect(IL_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_vat_18')?.name).toEqual({
      en_US: 'VAT 18%',
      he_IL: 'מע"מ 18%',
    });
  });

  test('every l10n_il account tag reference resolves to the tag XML', () => {
    const tagXmlids = new Set(IL_ACCOUNT_TAGS.map((row) => `l10n_il.${row.xmlid}`));
    const local = IL_ACCOUNTS.flatMap((row) =>
      row.tagXmlids.filter((tag) => tag.startsWith('l10n_il.')),
    );
    expect(local).toHaveLength(4);
    for (const tag of local) expect(tagXmlids.has(tag)).toBe(true);
    expect(IL_ACCOUNTS.find((row) => row.xmlid === 'il_account_111200')?.tagXmlids).toEqual([
      'l10n_il.account_tag_retention_tax_vendor_account',
    ]);
  });

  test('tax groups and fiscal positions keep their country and sequence', () => {
    expect(IL_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_vat_16',
      'tax_group_vat_18',
      'tax_group_vat_exempt',
      'tax_group_vat_exempt_purchase',
    ]);
    for (const group of IL_TAX_GROUPS) expect(group.countryCode).toBe('IL');
    expect(IL_FISCAL_POSITIONS.map((row) => [row.xmlid, row.sequence, row.autoApply])).toEqual([
      ['account_fiscal_position_israel', 10, true],
      ['account_fiscal_position_palestinian_authority', 20, true],
      ['account_fiscal_position_import_export', 30, true],
      ['account_fiscal_position_eilat', 0, false],
      ['account_fiscal_position_vat_zero', 0, false],
      ['account_fiscal_position_self_invoice', 0, false],
    ]);
    expect(IL_FISCAL_POSITIONS.map((row) => row.countryCode)).toEqual([
      'IL',
      'PS',
      null,
      null,
      null,
      null,
    ]);
  });

  test('taxes: 12 percent and one division import line, every link resolves', () => {
    const accountXmlids = new Set(IL_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(IL_TAX_GROUPS.map((row) => row.xmlid));
    const fiscalPositionXmlids = new Set(IL_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxXmlids = new Set(IL_TAXES.map((row) => row.xmlid));
    for (const tax of IL_TAXES) {
      expect(tax.typeTaxUse === 'sale' || tax.typeTaxUse === 'purchase').toBe(true);
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fiscalPositionXmlids.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    const division = IL_TAXES.filter((tax) => tax.amountType === 'division');
    expect(division.map((tax) => [tax.xmlid, tax.amount])).toEqual([
      ['il_vat_only_purchase_18', '100.0'],
    ]);
  });

  test('representative taxes keep amount, group, tags and repartition factors', () => {
    const tax = (xmlid: string) => {
      const found = IL_TAXES.find((row) => row.xmlid === xmlid);
      if (!found) throw new Error(`missing tax ${xmlid}`);
      return found;
    };
    expect(tax('il_vat_sales_18')).toMatchObject({
      amount: '18.0',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_18',
      fiscalPositionXmlids: ['account_fiscal_position_israel'],
    });
    expect(tax('il_vat_sales_18').repartitionLines).toHaveLength(4);
    expect(tax('il_vat_sales_18').repartitionLines.map((line) => line.tagNames)).toEqual([
      ['VAT SALES (BASE)'],
      ['VAT Sales'],
      ['VAT SALES (BASE)'],
      ['VAT Sales'],
    ]);
    expect(tax('il_vat_pa_sales_18').originalTaxXmlids).toEqual(['il_vat_sales_18']);
    expect(
      tax('il_vat_self_inv_purchase_18').repartitionLines.map((line) => line.factorPercent),
    ).toEqual(['100', '100', '-100', '100', '100', '-100']);
    expect(tax('il_vat_inputs_2_3_18').repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '66.67',
      '33.33',
      '100',
      '66.67',
      '33.33',
    ]);
    expect(tax('il_vat_pa_purchase_16').amount).toBe('16.0');
    expect(tax('il_vat_pa_purchase_16').taxGroupXmlid).toBe('tax_group_vat_16');
    expect(tax('il_vat_sales_exempt').priceIncludeOverride).toBe('tax_included');
  });

  test('the ten tax tag names are the distinct repartition tag names', () => {
    const names = new Set(
      IL_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...names].sort()).toEqual([...IL_TAX_TAG_NAMES]);
    expect(IL_TAX_TAG_NAMES).toEqual([
      'VAT Exempt Sales (BASE)',
      'VAT INPUTS (fixed assets)',
      'VAT Inputs 1/4',
      'VAT Inputs 18%',
      'VAT Inputs 2/3',
      'VAT Inputs PA 16%',
      'VAT PA Sales',
      'VAT SALES (BASE)',
      'VAT SALES (BASE) RC',
      'VAT Sales',
    ]);
  });
});

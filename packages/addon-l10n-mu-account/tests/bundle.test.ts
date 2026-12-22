import { describe, expect, test } from 'bun:test';

import {
  MU_ACCOUNTS,
  MU_FISCAL_POSITIONS,
  MU_TAG_NAMES,
  MU_TAXES,
  MU_TAX_GROUPS,
} from '@odoo/addon-l10n-mu-account';

const repartitionLines = MU_TAXES.flatMap((tax) => tax.repartitionLines);
const accountXmlids = new Set(MU_ACCOUNTS.map((account) => account.xmlid));
const taxXmlids = new Set(MU_TAXES.map((tax) => tax.xmlid));
const groupXmlids = new Set(MU_TAX_GROUPS.map((group) => group.xmlid));
const positionXmlids = new Set(MU_FISCAL_POSITIONS.map((position) => position.xmlid));

describe('MU chart bundle (l10n_mu_account data/template)', () => {
  test('pins the CSV counts', () => {
    expect(MU_ACCOUNTS).toHaveLength(42);
    expect(MU_TAX_GROUPS).toHaveLength(2);
    expect(MU_FISCAL_POSITIONS).toHaveLength(2);
    expect(MU_TAXES).toHaveLength(12);
    expect(repartitionLines).toHaveLength(48);
    expect(MU_TAG_NAMES).toHaveLength(17);
    expect(repartitionLines.flatMap((line) => line.tagNames)).toHaveLength(34);
    expect(MU_TAXES.flatMap((tax) => tax.fiscalPositionXmlids)).toHaveLength(12);
    expect(MU_TAXES.flatMap((tax) => tax.originalTaxXmlids)).toHaveLength(4);
  });

  test('every xmlid is unique across the four data files', () => {
    const all = [
      ...MU_ACCOUNTS.map((row) => row.xmlid),
      ...MU_TAX_GROUPS.map((row) => row.xmlid),
      ...MU_FISCAL_POSITIONS.map((row) => row.xmlid),
      ...MU_TAXES.map((row) => row.xmlid),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  test('accounts keep the CSV codes, types and flags verbatim', () => {
    expect(new Set(MU_ACCOUNTS.map((account) => account.code)).size).toBe(42);
    for (const account of MU_ACCOUNTS) {
      expect(account.code).toMatch(/^[0-9A-Z]{4}$/);
      expect(account.accountType.length).toBeGreaterThan(0);
      expect(account.reconcile).not.toBeNull();
      expect(account.name.length).toBeGreaterThan(0);
    }
    expect(MU_ACCOUNTS.find((account) => account.xmlid === 'mu_pos_receivable')).toMatchObject({
      code: '122O',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(
      MU_ACCOUNTS.filter((account) => account.nonTrade).map((account) => account.xmlid),
    ).toEqual(['mu_tax_receivable', 'mu_tax_payable']);
    expect(MU_ACCOUNTS.filter((account) => account.tagXmlids.length > 0)).toHaveLength(13);
    expect(
      MU_ACCOUNTS.find((account) => account.xmlid === 'mu_cost_of_goods_sold')?.tagXmlids,
    ).toEqual(['account.account_tag_operating']);
  });

  test('tax groups and fiscal positions carry their country links', () => {
    expect(MU_TAX_GROUPS.map((group) => group.countryCode)).toEqual(['MU', 'MU']);
    expect(MU_TAX_GROUPS.map((group) => group.name)).toEqual(['VAT 15%', 'VAT 0%']);
    expect(MU_FISCAL_POSITIONS.map((position) => position.sequence)).toEqual([10, 20]);
    expect(MU_FISCAL_POSITIONS.map((position) => position.countryCode)).toEqual(['MU', null]);
    expect(MU_FISCAL_POSITIONS.map((position) => position.name)).toEqual([
      'Domestic',
      'Import/Export (EX)',
    ]);
    for (const position of MU_FISCAL_POSITIONS) {
      expect(position.autoApply).toBe(true);
      expect(position.vatRequired).toBe(false);
      expect(position.active).toBe(true);
      expect(position.countryGroupXmlid).toBeNull();
    }
  });

  test('taxes keep the CSV amount text, use and group', () => {
    expect(MU_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(4);
    expect(MU_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(8);
    for (const tax of MU_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(tax.active).toBe(true);
      expect(tax.includeBaseAmount).toBe(false);
      expect(tax.sequence).toBe(1);
      expect(tax.repartitionLines.map((line) => line.repartitionType)).toEqual([
        'base',
        'tax',
        'base',
        'tax',
      ]);
      expect(tax.repartitionLines.map((line) => line.documentType)).toEqual([
        'invoice',
        'invoice',
        'refund',
        'refund',
      ]);
      for (const line of tax.repartitionLines) expect(line.factorPercent).toBe('100');
    }
    expect(MU_TAXES.filter((tax) => tax.taxGroupXmlid === 'mu_tax_group_vat_15')).toHaveLength(5);
    expect(MU_TAXES.filter((tax) => tax.taxGroupXmlid === 'mu_tax_group_vat_0')).toHaveLength(7);
  });

  test('every bundle reference resolves', () => {
    for (const tax of MU_TAXES) {
      if (tax.taxGroupXmlid !== null) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(MU_TAG_NAMES).toContain(tag);
      }
    }
  });

  test('pins one sale tax and one purchase tax', () => {
    expect(MU_TAXES.find((tax) => tax.xmlid === 'mu_tax_sale_15')).toMatchObject({
      name: '15%',
      description: '15% Standard rate',
      invoiceLabel: '15%',
      amount: '15',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'mu_tax_group_vat_15',
      fiscalPositionXmlids: ['mu_fp_domestic'],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          tagNames: ['T1_4_value'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          tagNames: ['T1_4_vat'],
          accountXmlid: 'mu_tax_received',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          tagNames: ['T1_4_value'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          tagNames: ['T1_4_vat'],
          accountXmlid: 'mu_tax_received',
        },
      ],
    });
    expect(MU_TAXES.find((tax) => tax.xmlid === 'mu_tax_purchase_15_import')).toMatchObject({
      amount: '15',
      typeTaxUse: 'purchase',
      fiscalPositionXmlids: ['mu_fp_ex'],
      originalTaxXmlids: ['mu_tax_purchase_15'],
    });
    expect(MU_TAXES.find((tax) => tax.xmlid === 'mu_tax_sale_0_export')).toMatchObject({
      fiscalPositionXmlids: ['mu_fp_ex'],
      originalTaxXmlids: ['mu_tax_sale_15'],
    });
  });
});

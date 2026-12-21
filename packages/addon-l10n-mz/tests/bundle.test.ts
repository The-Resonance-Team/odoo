import { describe, expect, test } from 'bun:test';

import {
  MZ_ACCOUNTS,
  MZ_COUNTS,
  MZ_FISCAL_POSITIONS,
  MZ_TAXES,
  MZ_TAX_GROUPS,
} from '@odoo/addon-l10n-mz';

const accountXmlids = new Set(MZ_ACCOUNTS.map((row) => row.xmlid));
const taxXmlids = new Set(MZ_TAXES.map((row) => row.xmlid));

describe('MZ bundle (l10n_mz template data)', () => {
  test('pins the generated counts', () => {
    expect(MZ_COUNTS).toEqual({
      accountRows: 411,
      inactiveAccounts: 100,
      taxGroups: 3,
      fiscalPositions: 2,
      taxes: 11,
      repartitionLines: 44,
      distinctTagNames: 8,
      fiscalPositionLinks: 11,
      originalTaxLinks: 6,
    });
  });

  test('account xmlids are unique, coded and every parent resolves', () => {
    expect(new Set(MZ_ACCOUNTS.map((row) => row.xmlid)).size).toBe(MZ_ACCOUNTS.length);
    for (const account of MZ_ACCOUNTS) {
      expect(account.code).not.toBe('');
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
    }
    expect(MZ_ACCOUNTS.filter((row) => row.active === false).length).toBe(100);
  });

  test('tax groups declare the MZ country', () => {
    expect(MZ_TAX_GROUPS.map((group) => [group.xmlid, group.countryCode])).toEqual([
      ['tax_group_vat_0', 'MZ'],
      ['tax_group_vat_5', 'MZ'],
      ['tax_group_vat_16', 'MZ'],
    ]);
  });

  test('fiscal positions keep the CSV values', () => {
    expect(MZ_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_dom',
        sequence: 10,
        name: { en_US: 'Domestic regime' },
        autoApply: true,
        countryCode: 'MZ',
      },
      {
        xmlid: 'fiscal_position_import_export',
        sequence: 20,
        name: { en_US: 'Import/Export' },
        autoApply: true,
        countryCode: null,
      },
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const groupXmlids = new Set(MZ_TAX_GROUPS.map((row) => row.xmlid));
    const fpXmlids = new Set(MZ_FISCAL_POSITIONS.map((row) => row.xmlid));
    expect(MZ_TAXES.length).toBe(11);
    for (const tax of MZ_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fpXmlids.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('spot-checks the 16% sale tax and its repartition lines', () => {
    const tax = MZ_TAXES.find((row) => row.xmlid === 'vat_sale_16');
    expect(tax?.name).toEqual({ en_US: '16%' });
    expect(tax?.description).toEqual({ en_US: '16%' });
    expect(tax?.amount).toBe('16.0');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.taxGroupXmlid).toBe('tax_group_vat_16');
    expect(tax?.fiscalPositionXmlids).toEqual(['fiscal_position_template_dom']);
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['1'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['2'],
        accountXmlid: 'l10n_mz_account_44331',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['1'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['2'],
        accountXmlid: 'l10n_mz_account_44331',
      },
    ]);
  });

  test('the export and exempt-import taxes map their originals', () => {
    const exportTax = MZ_TAXES.find((row) => row.xmlid === 'vat_export');
    expect(exportTax?.originalTaxXmlids).toEqual(['vat_sale_5', 'vat_sale_16']);
    const exemptImport = MZ_TAXES.find((row) => row.xmlid === 'vat_exempt_import');
    expect(exemptImport?.originalTaxXmlids).toEqual([
      'vat_purch_16_inventories',
      'vat_purch_16_fixed',
      'vat_purchase_5',
      'vat_purch_16_other',
    ]);
    expect(exemptImport?.fiscalPositionXmlids).toEqual(['fiscal_position_import_export']);
  });

  test('account rows keep their Odoo account types and flags', () => {
    const receivable = MZ_ACCOUNTS.find((row) => row.xmlid === 'l10n_mz_account_411');
    expect(receivable).toMatchObject({
      name: { en_US: 'Trade receivables - current account' },
      code: '411',
      accountType: 'asset_receivable',
      active: true,
      reconcile: true,
    });
    const taxPayable = MZ_ACCOUNTS.find((row) => row.xmlid === 'l10n_mz_account_4437');
    expect(taxPayable).toMatchObject({
      accountType: 'liability_payable',
      reconcile: true,
      nonTrade: true,
    });
    const group = MZ_ACCOUNTS.find((row) => row.xmlid === 'l10n_mz_account_group_44');
    expect(group).toMatchObject({ code: '44', active: false, accountType: 'liability_current' });
  });
});

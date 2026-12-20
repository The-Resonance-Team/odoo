import { describe, expect, test } from 'bun:test';

import {
  CR_ACCOUNTS,
  CR_COUNTS,
  CR_PROVENANCE,
  CR_TAXES,
  CR_TAX_GROUPS,
} from '@odoo/addon-l10n-cr';

describe('CR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts match the generated rows', () => {
    expect(CR_ACCOUNTS).toHaveLength(CR_COUNTS.accounts);
    expect(CR_TAX_GROUPS).toHaveLength(CR_COUNTS.taxGroups);
    expect(CR_TAXES).toHaveLength(CR_COUNTS.taxes);
    expect(CR_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(
      CR_COUNTS.repartitionLines,
    );
    expect(CR_COUNTS).toEqual({
      accounts: 98,
      accountTypes: 9,
      accountTaxLinks: 1,
      taxGroups: 1,
      taxes: 2,
      percentTaxes: 2,
      repartitionLines: 8,
      repartitionAccountLinks: 4,
    });
  });

  test('provenance names the addon and the pinned commit', () => {
    expect(CR_PROVENANCE.module).toBe('l10n_cr');
    expect(CR_PROVENANCE.template).toBe('cr');
    expect(CR_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(CR_PROVENANCE.sources).toContain('data/template/account.account-cr.csv');
  });

  test('accounts keep their Odoo codes, types and translated names', () => {
    expect(new Set(CR_ACCOUNTS.map((row) => row.code)).size).toBe(CR_ACCOUNTS.length);
    expect(CR_ACCOUNTS.every((row) => /^0\.\d{6}$/.test(row.code))).toBe(true);
    expect(CR_ACCOUNTS.every((row) => row.name.en_US !== undefined)).toBe(true);
    expect(CR_ACCOUNTS.filter((row) => row.name.es !== undefined)).toHaveLength(98);
    expect(CR_ACCOUNTS.find((row) => row.code === '0.112001')).toEqual({
      xmlid: 'account_account_template_0_112001',
      name: {
        en_US: '0-Trade accounts receivable',
        es: '0-Cuentas por cobrar comerciales',
      },
      code: '0.112001',
      accountType: 'asset_receivable',
      reconcile: true,
      taxXmlids: [],
    });
    const typeCounts = new Map<string, number>();
    for (const row of CR_ACCOUNTS) {
      typeCounts.set(row.accountType, (typeCounts.get(row.accountType) ?? 0) + 1);
    }
    expect(Object.fromEntries(typeCounts)).toEqual({
      asset_cash: 1,
      asset_current: 26,
      asset_receivable: 10,
      liability_payable: 4,
      liability_current: 4,
      equity: 11,
      income_other: 1,
      income: 5,
      expense: 36,
    });
    expect(CR_ACCOUNTS.filter((row) => row.reconcile === true)).toHaveLength(18);
    expect(CR_ACCOUNTS.filter((row) => row.reconcile === false)).toHaveLength(80);
  });

  test('the single account tax_ids link is IVA on the income account', () => {
    const linked = CR_ACCOUNTS.filter((row) => row.taxXmlids.length > 0);
    expect(linked.map((row) => [row.code, row.taxXmlids])).toEqual([
      ['0.410001', ['account_tax_template_IV_0']],
    ]);
  });

  test('the 13% IVA sale and purchase taxes keep the Odoo values', () => {
    const sale = CR_TAXES.find((tax) => tax.xmlid === 'account_tax_template_IV_0');
    expect(sale).toMatchObject({
      name: { en_US: '13%' },
      description: { en_US: 'Sales Tax', es: 'Impuesto sobre las ventas' },
      invoiceLabel: { en_US: 'IV - sales', es: 'IV - ventas' },
      sequence: 10,
      amount: '13.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_13',
      fiscalPositionXmlids: [],
      originalTaxXmlids: [],
    });
    const purchase = CR_TAXES.find((tax) => tax.xmlid === 'account_tax_template_IV_1');
    expect(purchase).toMatchObject({
      description: { en_US: 'Purchase Tax', es: 'Impuesto de compra' },
      invoiceLabel: { en_US: 'IV - purchases', es: 'IV - compra' },
      sequence: 10,
      amount: '13.0',
      amountType: 'percent',
      typeTaxUse: 'purchase',
      taxGroupXmlid: 'tax_group_13',
    });
    expect(CR_TAXES.every((tax) => tax.amount === '13.0')).toBe(true);
  });

  test('each tax has base/tax invoice and refund repartition lines', () => {
    for (const tax of CR_TAXES) {
      expect(tax.repartitionLines).toEqual([
        { repartitionType: 'base', documentType: 'invoice', accountXmlid: null },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          accountXmlid: 'account_account_template_0_212101',
        },
        { repartitionType: 'base', documentType: 'refund', accountXmlid: null },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          accountXmlid: 'account_account_template_0_212101',
        },
      ]);
    }
  });

  test('the only tax group is Costa Rican and 13%', () => {
    expect(CR_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_13', name: { en_US: 'Tax 13%', es: 'Impuesto 13' }, countryCode: 'CR' },
    ]);
  });

  test('every tax cross-reference resolves inside the bundle', () => {
    const accounts = new Set(CR_ACCOUNTS.map((row) => row.xmlid));
    const groups = new Set(CR_TAX_GROUPS.map((row) => row.xmlid));
    const taxes = new Set(CR_TAXES.map((row) => row.xmlid));
    for (const account of CR_ACCOUNTS) {
      for (const taxXmlid of account.taxXmlids) expect(taxes.has(taxXmlid)).toBe(true);
    }
    for (const tax of CR_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the xmlid column follows the account template code convention', () => {
    for (const row of CR_ACCOUNTS) {
      expect(row.xmlid).toBe('account_account_template_' + row.code.replaceAll('.', '_'));
    }
  });
});

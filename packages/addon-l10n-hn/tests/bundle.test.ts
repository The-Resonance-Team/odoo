import { describe, expect, test } from 'bun:test';

import {
  HN_ACCOUNTS,
  HN_BUNDLE_COUNTS,
  HN_PROVENANCE,
  HN_TAXES,
  HN_TAX_GROUPS,
} from '@odoo/addon-l10n-hn';

describe('HN bundle (l10n_hn data/template)', () => {
  test('pins the Odoo 20 counts', () => {
    expect(HN_BUNDLE_COUNTS).toEqual({
      accountRows: 34,
      taxGroups: 1,
      taxes: 2,
      percentTaxes: 2,
      repartitionLines: 8,
      taxAccountRefs: 4,
      uniqueTaxAccounts: 2,
      tagNames: 0,
      fiscalPositionLinks: 0,
      originalTaxLinks: 0,
      priceIncludedTaxes: 1,
    });
  });

  test('names the pinned source of every row', () => {
    expect(HN_PROVENANCE).toEqual({
      module: 'l10n_hn',
      template: 'hn',
      odooCommit: '67611077d3ee',
      sources: [
        'data/template/account.account-hn.csv',
        'data/template/account.tax.group-hn.csv',
        'data/template/account.tax-hn.csv',
        'models/template_hn.py',
      ],
    });
  });

  test('carries the 34 account rows with unique, 9-character codes', () => {
    expect(HN_ACCOUNTS).toHaveLength(34);
    expect(HN_ACCOUNTS[0]).toEqual({
      xmlid: 'cta110201',
      name: { en_US: 'General Accounts Receivable', es: 'Cuentas por Cobrar Generales' },
      code: '1.1.02.01',
      accountType: 'asset_receivable',
      reconcile: true,
      parentXmlid: null,
    });
    expect(new Set(HN_ACCOUNTS.map((row) => row.xmlid)).size).toBe(34);
    expect(new Set(HN_ACCOUNTS.map((row) => row.code)).size).toBe(34);
    for (const row of HN_ACCOUNTS) expect(row.code).toHaveLength(9);
  });

  test('keeps the English and Spanish names of the source CSV', () => {
    const byXmlid = new Map(HN_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('cta110205')?.name).toEqual({
      en_US: 'General Accounts Receivable (PoS)',
      es: 'Cuentas por Cobrar Generales (PoS)',
    });
    expect(byXmlid.get('cta410103')?.name).toEqual({
      en_US: 'Earn an account',
      es: 'Ganar cuenta',
    });
    expect(byXmlid.get('cta710101')?.name).toEqual({
      en_US: 'Other Financial Expenses',
      es: 'Otros Gastos Financieros',
    });
  });

  test('carries the one 15% ISV tax group, declared for Honduras', () => {
    expect(HN_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_iva_15', name: { en_US: 'VAT 15%', es: 'IVA 15%' }, countryCode: 'HN' },
    ]);
  });

  test('carries the purchase ISV receivable tax', () => {
    const tax = HN_TAXES.find((row) => row.xmlid === 'impuestos_plantilla_isv_por_cobrar');
    expect(tax).toEqual({
      xmlid: 'impuestos_plantilla_isv_por_cobrar',
      name: { en_US: '15%' },
      description: { en_US: 'ISV receivable', es: 'ISV por Cobrar' },
      invoiceLabel: { en_US: 'ISV receivable', es: 'ISV por Cobrar' },
      amount: '15.0',
      amountType: 'percent',
      typeTaxUse: 'purchase',
      taxGroupXmlid: 'tax_group_iva_15',
      priceIncludeOverride: null,
      includeBaseAmount: false,
      fiscalPositionXmlids: [],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: [],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: [],
          accountXmlid: 'cta110301',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: [],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: [],
          accountXmlid: 'cta110301',
        },
      ],
    });
  });

  test('carries the sale ISV payable tax, price included', () => {
    const tax = HN_TAXES.find((row) => row.xmlid === 'impuestos_plantilla_isv_por_pagar');
    expect(tax?.amount).toBe('15.0');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.priceIncludeOverride).toBe('tax_included');
    expect(
      tax?.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.accountXmlid,
      ]),
    ).toEqual([
      ['base', 'invoice', null],
      ['tax', 'invoice', 'cta210201'],
      ['base', 'refund', null],
      ['tax', 'refund', 'cta210201'],
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const accountXmlids = new Set(HN_ACCOUNTS.map((row) => row.xmlid));
    const groupXmlids = new Set(HN_TAX_GROUPS.map((row) => row.xmlid));
    for (const tax of HN_TAXES) {
      expect(tax.taxGroupXmlid === null || groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        expect(line.accountXmlid === null || accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

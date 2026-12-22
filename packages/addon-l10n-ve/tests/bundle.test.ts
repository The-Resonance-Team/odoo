import { describe, expect, test } from 'bun:test';

import { VE_ACCOUNTS, VE_PROVENANCE, VE_TAX_GROUPS, VE_TAXES } from '@odoo/addon-l10n-ve';

const account = (xmlid: string) => {
  const row = VE_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`unknown account ${xmlid}`);
  return row;
};
const tax = (xmlid: string) => {
  const row = VE_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`unknown tax ${xmlid}`);
  return row;
};

describe('VE bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('provenance names the pinned commit and the three template files', () => {
    expect(VE_PROVENANCE).toEqual({
      module: 'l10n_ve',
      template: 've',
      odooCommit: '67611077d3ee',
      sources: [
        'data/template/account.account-ve.csv',
        'data/template/account.tax.group-ve.csv',
        'data/template/account.tax-ve.csv',
      ],
    });
  });

  test('counts: 266 accounts, 4 groups, 8 taxes, 32 lines, 12 account refs', () => {
    expect(VE_ACCOUNTS).toHaveLength(266);
    expect(VE_TAX_GROUPS).toHaveLength(4);
    expect(VE_TAXES).toHaveLength(8);
    expect(VE_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(8);
    const lines = VE_TAXES.flatMap((t) => t.repartitionLines);
    expect(lines).toHaveLength(32);
    expect(lines.filter((l) => l.accountXmlid !== null)).toHaveLength(12);
    for (const row of VE_TAXES) expect(row.repartitionLines).toHaveLength(4);
  });

  test('account xmlids and codes are unique, and every code has 7 digits', () => {
    expect(new Set(VE_ACCOUNTS.map((a) => a.xmlid)).size).toBe(266);
    expect(new Set(VE_ACCOUNTS.map((a) => a.code)).size).toBe(266);
    for (const row of VE_ACCOUNTS) expect(/^\d{7}$/.test(row.code)).toBe(true);
  });

  test('account rows keep the CSV values, including the Spanish names', () => {
    expect(account('account_activa_account_1131002')).toEqual({
      xmlid: 'account_activa_account_1131002',
      name: {
        en_US: 'INVENTORIES OF DOMESTIC MERCHANDISE',
        es: 'INVENTARIOS DE MERCANCIA NACIONAL',
      },
      code: '1131002',
      accountType: 'asset_current',
      reconcile: false,
    });
    expect(account('account_activa_account_1122001').accountType).toBe('asset_receivable');
    expect(account('account_activa_account_1122001').reconcile).toBe(true);
    expect(account('account_activa_account_7151001').accountType).toBe('expense');
    expect(account('account_activa_account_6121000').accountType).toBe('expense');
    // The CSV marks exactly these three accounts reconcile=False.
    expect(VE_ACCOUNTS.filter((a) => a.reconcile === false).map((a) => a.xmlid)).toEqual([
      'account_activa_account_1131002',
      'account_activa_account_1151004',
      'account_activa_account_2172003',
    ]);
  });

  test('tax groups are the four IVA brackets, all declaring the VE country', () => {
    expect(VE_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.name.es, g.countryCode])).toEqual([
      ['tax_group_iva_0', 'VAT 0%', 'IVA 0%', 'VE'],
      ['tax_group_iva_8', 'VAT 8%', 'IVA 8%', 'VE'],
      ['tax_group_iva_12', 'VAT 12%', 'IVA 12%', 'VE'],
      ['tax_group_iva_22', 'VAT 22%', 'IVA 22%', 'VE'],
    ]);
  });

  test('the 22% sale and purchase taxes stay separate records with Odoo accounts', () => {
    const sale = tax('tax3sale');
    expect(sale.amount).toBe('22.0');
    expect(sale.typeTaxUse).toBe('sale');
    expect(sale.taxGroupXmlid).toBe('tax_group_iva_22');
    expect(sale.name).toEqual({ en_US: '22%' });
    expect(sale.description).toEqual({ en_US: 'VAT (22.0%) sales', es: 'IVA (22.0%) ventas' });
    expect(
      sale.repartitionLines.map((l) => [l.repartitionType, l.documentType, l.accountXmlid]),
    ).toEqual([
      ['base', 'invoice', null],
      ['tax', 'invoice', 'account_activa_account_2172003'],
      ['base', 'refund', null],
      ['tax', 'refund', 'account_activa_account_2172003'],
    ]);

    const purchase = tax('tax3purchase');
    expect(purchase.amount).toBe('22.0');
    expect(purchase.typeTaxUse).toBe('purchase');
    expect(purchase.taxGroupXmlid).toBe('tax_group_iva_22');
    expect(
      purchase.repartitionLines.map((l) => [l.repartitionType, l.documentType, l.accountXmlid]),
    ).toEqual([
      ['base', 'invoice', null],
      ['tax', 'invoice', 'account_activa_account_1151004'],
      ['base', 'refund', null],
      ['tax', 'refund', 'account_activa_account_1151004'],
    ]);
    expect(sale.xmlid).not.toBe(purchase.xmlid);
  });

  test('every rate has a sale and a purchase tax; the zero rates have no tax account', () => {
    const summary = VE_TAXES.map((t) => [t.xmlid, t.amount, t.typeTaxUse, t.taxGroupXmlid]);
    expect(summary).toEqual([
      ['tax0sale', '0.0', 'sale', 'tax_group_iva_0'],
      ['tax1sale', '12.0', 'sale', 'tax_group_iva_12'],
      ['tax2sale', '8.0', 'sale', 'tax_group_iva_8'],
      ['tax3sale', '22.0', 'sale', 'tax_group_iva_22'],
      ['tax0purchase', '0.0', 'purchase', 'tax_group_iva_0'],
      ['tax1purchase', '12.0', 'purchase', 'tax_group_iva_12'],
      ['tax2purchase', '8.0', 'purchase', 'tax_group_iva_8'],
      ['tax3purchase', '22.0', 'purchase', 'tax_group_iva_22'],
    ]);
    for (const zero of [tax('tax0sale'), tax('tax0purchase')]) {
      expect(zero.repartitionLines.map((l) => l.accountXmlid)).toEqual([null, null, null, null]);
    }
    // tax0sale has no @es name; its description and label do.
    expect(tax('tax0sale').name).toEqual({ en_US: '0% EXEMPT' });
    expect(tax('tax0sale').description).toEqual({
      en_US: 'Exempt (sales)',
      es: 'Exento (ventas)',
    });
  });

  test('every tax group and repartition account reference resolves in the bundle', () => {
    const accountXmlids = new Set(VE_ACCOUNTS.map((a) => a.xmlid));
    const groupXmlids = new Set(VE_TAX_GROUPS.map((g) => g.xmlid));
    for (const row of VE_TAXES) {
      if (row.taxGroupXmlid !== null) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

import { describe, expect, test } from 'bun:test';

import {
  DO_ACCOUNTS,
  DO_COUNTS,
  DO_FISCAL_POSITIONS,
  DO_TAXES,
  DO_TAX_GROUPS,
  doAccount,
  doTax,
  doTaxAccountClosure,
  doTaxGroup,
  doTaxTagNames,
} from '@odoo/addon-l10n-do';

describe('DO chart bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 377 accounts, 15 groups, 11 positions, 46 taxes, 156 lines', () => {
    expect(DO_ACCOUNTS).toHaveLength(377);
    expect(DO_TAX_GROUPS).toHaveLength(15);
    expect(DO_FISCAL_POSITIONS).toHaveLength(11);
    expect(DO_TAXES).toHaveLength(46);
    expect(DO_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(39);
    expect(DO_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(7);
    expect(DO_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(156);
    expect(DO_COUNTS.taxes).toBe(46);
  });

  test('every percent tax has the four invoice/refund base/tax lines', () => {
    for (const tax of DO_TAXES.filter((t) => t.amountType === 'percent')) {
      expect(tax.repartitionLines.map((l) => [l.repartitionType, l.documentType])).toEqual([
        ['base', 'invoice'],
        ['tax', 'invoice'],
        ['base', 'refund'],
        ['tax', 'refund'],
      ]);
      expect(tax.repartitionLines.every((l) => l.factorPercent === '100')).toBe(true);
    }
    for (const tax of DO_TAXES.filter((t) => t.amountType === 'group')) {
      expect(tax.repartitionLines).toHaveLength(0);
    }
  });

  test('exact decimal amounts are carried as text', () => {
    expect(doTax('tax_18_sale')!.amount).toBe('18.0');
    expect(doTax('tax_0015_bank')!.amount).toBe('0.0015');
    expect(doTax('ret_30_tax_moral')!.amount).toBe('-5.4');
  });

  test('translations: Spanish names for accounts and groups, descriptions for taxes', () => {
    expect(doAccount('l10n_do_11030201')!.name).toEqual({
      en_US: 'Accounts Receivable from Customers',
      es: 'Cuentas por Cobrar a Clientes',
    });
    expect(doTaxGroup('tax_group_itbis_18')!.name.es).toBe('ITBIS 18%');
    expect(doTax('tax_0_sale')!.description!.es).toBe('Exento ITBIS Ventas');
    // The tax CSV has no name@es column: the name keeps only the English msgid.
    expect(doTax('tax_0_sale')!.name).toEqual({ en_US: 'ITBIS Exempt' });
  });

  test('the DO country is declared by every tax group', () => {
    expect(DO_TAX_GROUPS.every((g) => g.countryCode === 'DO')).toBe(true);
  });

  test('tax 18% references its group, fiscal positions and originals', () => {
    const tax = doTax('tax_18_sale')!;
    expect(tax.taxGroupXmlid).toBe('tax_group_itbis_18');
    expect(tax.fiscalPositionXmlids).toEqual([
      'l10n_do_domestic_fiscal_position',
      'position_restaurant_takeout',
    ]);
    expect(tax.originalTaxXmlids).toEqual(['tax_group_restaurant_sale']);
    expect(tax.repartitionLines[0]!.tagNames).toEqual(['base.18%']);
    expect(tax.repartitionLines[1]!.accountXmlid).toBe('l10n_do_21030102');
  });

  test('the telecom group tax is a group of three children', () => {
    const tax = doTax('tax_group_telco')!;
    expect(tax.amountType).toBe('group');
    expect(tax.childrenTaxXmlids).toEqual(['tax_18_purch', 'tax_10_telco', 'tax_2_telco']);
  });

  test('fiscal positions carry their account remaps', () => {
    const exterior = DO_FISCAL_POSITIONS.find((p) => p.xmlid === 'position_exterior')!;
    expect(exterior.countryCode).toBeNull();
    expect(exterior.accountLinks).toEqual([
      { sourceXmlid: 'l10n_do_21010200', destinationXmlid: 'l10n_do_21010300' },
    ]);
    const domestic = DO_FISCAL_POSITIONS.find(
      (p) => p.xmlid === 'l10n_do_domestic_fiscal_position',
    )!;
    expect(domestic.countryCode).toBe('DO');
    expect(domestic.accountLinks).toEqual([]);
  });

  test('every account parent and tax reference resolves inside the bundle', () => {
    const accounts = new Set(DO_ACCOUNTS.map((a) => a.xmlid));
    const taxes = new Set(DO_TAXES.map((t) => t.xmlid));
    const groups = new Set(DO_TAX_GROUPS.map((g) => g.xmlid));
    for (const account of DO_ACCOUNTS) {
      if (account.parentXmlid) expect(accounts.has(account.parentXmlid)).toBe(true);
    }
    for (const tax of DO_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const child of tax.childrenTaxXmlids) expect(taxes.has(child)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});

describe('bundle accessors', () => {
  test('doAccount/doTax/doTaxGroup return the row or null', () => {
    expect(doAccount('missing')).toBeNull();
    expect(doTax('missing')).toBeNull();
    expect(doTaxGroup('missing')).toBeNull();
    expect(doTaxGroup('tax_group_isr')!.name.en_US).toBe('ISR');
  });

  test('doTaxAccountClosure is the 22-account repartition closure', () => {
    const closure = doTaxAccountClosure();
    expect(closure).toHaveLength(22);
    expect(closure.map((a) => a.xmlid)).toContain('l10n_do_11080101');
    expect(closure.map((a) => a.xmlid)).toContain('l10n_do_51010500');
    expect(closure.every((a) => a.accountType !== '')).toBe(true);
  });

  test('doTaxTagNames is the 12 distinct tag names, sorted', () => {
    expect(doTaxTagNames()).toEqual([
      'A.39',
      'A.50',
      'base.16%',
      'base.18%',
      'base.untaxed.sales.services',
      'tax.16%',
      'tax.18%',
      'tax.cost.purchase',
      'tax.isr.purchase',
      'tax.paid.imports',
      'tax.paid.purchase',
      'tax.paid.service',
    ]);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  IT_ACCOUNT_TAGS,
  IT_ACCOUNTS,
  IT_BUNDLE_COUNTS,
  IT_FISCAL_POSITIONS,
  IT_TAXES,
  IT_TAX_GROUPS,
} from '@odoo/addon-l10n-it';

describe('Italian chart bundle (l10n_it CSV and XML data)', () => {
  test('pins the generated row counts', () => {
    expect(IT_BUNDLE_COUNTS).toEqual({
      accountTags: 17,
      accounts: 189,
      taxGroups: 14,
      fiscalPositions: 6,
      taxes: 110,
      repartitionLines: 526,
    });
  });

  test('every local xmlid is unique', () => {
    const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;
    expect(unique(IT_ACCOUNT_TAGS.map((row) => row.xmlid))).toBe(true);
    expect(unique(IT_ACCOUNTS.map((row) => row.xmlid))).toBe(true);
    expect(unique(IT_TAX_GROUPS.map((row) => row.xmlid))).toBe(true);
    expect(unique(IT_FISCAL_POSITIONS.map((row) => row.xmlid))).toBe(true);
    expect(unique(IT_TAXES.map((row) => row.xmlid))).toBe(true);
  });

  test('every cross reference resolves inside the bundle', () => {
    const accountIds = new Set(IT_ACCOUNTS.map((row) => row.xmlid));
    const taxIds = new Set(IT_TAXES.map((row) => row.xmlid));
    const tagIds = new Set(IT_ACCOUNT_TAGS.map((row) => row.xmlid));
    const groupIds = new Set(IT_TAX_GROUPS.map((row) => row.xmlid));
    const positionIds = new Set(IT_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const account of IT_ACCOUNTS) {
      for (const tag of account.tagXmlids) expect(tagIds.has(tag)).toBe(true);
    }
    for (const tax of IT_TAXES) {
      if (tax.taxGroupXmlid !== null) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const child of tax.childrenTaxXmlids) expect(taxIds.has(child)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) expect(positionIds.has(position)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the 22% sale tax keeps its fields and four repartition lines', () => {
    const tax = IT_TAXES.find((row) => row.xmlid === '22v');
    expect(tax).toMatchObject({
      amount: '22.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_iva_22',
      active: null,
      exemptReason: null,
      originalTaxXmlids: ['22vs'],
      fiscalPositionXmlids: ['intra_private', 'it'],
    });
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['02'],
        accountXmlid: null,
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['4v'],
        accountXmlid: '2601',
        factorPercent: null,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        tagNames: ['02'],
        accountXmlid: null,
        factorPercent: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['4v'],
        accountXmlid: '2601',
        factorPercent: null,
      },
    ]);
  });

  test('a group tax carries children and no repartition lines', () => {
    const group = IT_TAXES.find((row) => row.xmlid === '22vsp_group');
    expect(group).toMatchObject({
      amount: null,
      amountType: 'group',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_split_payment',
      childrenTaxXmlids: ['22v', '22vsp_storno'],
      repartitionLines: [],
    });
    expect(IT_TAXES.filter((row) => row.amountType === 'group')).toHaveLength(4);
  });

  test('withholding taxes keep their negative factor', () => {
    const lines = IT_TAXES.filter((row) =>
      row.repartitionLines.some((line) => line.factorPercent === '-100'),
    );
    expect(lines).toHaveLength(51);
  });

  test('fiscal positions keep sequence, auto-apply and translated notes', () => {
    expect(IT_FISCAL_POSITIONS.map((row) => row.xmlid)).toEqual([
      'it',
      'extra',
      'intra_private',
      'intra',
      'split_payment_fiscal_position',
      'construction_fiscal_position',
    ]);
    expect(IT_FISCAL_POSITIONS[0]).toEqual({
      xmlid: 'it',
      name: { en_US: 'Domestic', it_IT: 'Nazionale' },
      sequence: 10,
      autoApply: true,
      vatRequired: null,
      countryXmlid: 'base.it',
      countryGroupXmlid: null,
      note: null,
    });
    const intra = IT_FISCAL_POSITIONS.find((row) => row.xmlid === 'intra');
    expect(intra?.vatRequired).toBe(true);
    expect(intra?.countryGroupXmlid).toBe('account.europe_vat');
    expect(intra?.note?.en_US?.startsWith('Invoice issued in accordance')).toBe(true);
    expect(IT_FISCAL_POSITIONS.filter((row) => row.autoApply)).toHaveLength(4);
  });

  test('accounts keep their Odoo type, flags and balance-sheet tags', () => {
    expect(IT_ACCOUNTS.find((row) => row.xmlid === '1501')).toMatchObject({
      code: '1501',
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: null,
      tagXmlids: ['account_tag_C_ATT'],
    });
    expect(IT_ACCOUNTS.find((row) => row.xmlid === '1404')).toMatchObject({
      code: '1404',
      accountType: 'asset_current',
      reconcile: false,
    });
    expect(IT_ACCOUNTS.filter((row) => row.nonTrade === true)).toHaveLength(10);
    expect(IT_ACCOUNT_TAGS.find((row) => row.xmlid === 'account_tag_B_ATT')).toEqual({
      xmlid: 'account_tag_B_ATT',
      name: { en_US: 'Fixed assets', it_IT: 'Immobilizzazioni' },
      applicability: 'accounts',
    });
  });

  test('tax groups are Italian with translated subtotal labels', () => {
    expect(new Set(IT_TAX_GROUPS.map((row) => row.countryXmlid))).toEqual(new Set(['base.it']));
    expect(IT_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_iva_22')).toEqual({
      xmlid: 'tax_group_iva_22',
      name: { en_US: '22% VAT', it_IT: 'IVA 22%' },
      countryXmlid: 'base.it',
      precedingSubtotal: { en_US: 'Taxable', it_IT: 'Imponibile' },
      posReceiptLabel: '1',
    });
    expect(
      IT_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_split_payment')?.precedingSubtotal,
    ).toEqual({
      en_US: 'Split Payments Excluded',
      it_IT: 'Scissione dei Pagamenti Esclusa',
    });
  });

  test('the repartition tags are the 20 names the CSV declares', () => {
    const names = new Set(
      IT_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(names.size).toBe(20);
    expect(names.has('ve38')).toBe(true);
    expect(names.has('vj17')).toBe(true);
    expect(names.has('02')).toBe(true);
  });
});

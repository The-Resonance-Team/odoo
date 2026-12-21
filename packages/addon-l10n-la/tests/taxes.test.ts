import { describe, expect, test } from 'bun:test';

import {
  LA_ACCOUNTS,
  LA_FISCAL_POSITIONS,
  LA_TAG_NAMES,
  LA_TAXES,
  LA_TAX_GROUPS,
  type LaTaxBundleRow,
} from '@odoo/addon-l10n-la';

const tax = (xmlid: string): LaTaxBundleRow => {
  const found = LA_TAXES.find((t) => t.xmlid === xmlid);
  if (!found) throw new Error(`missing ${xmlid}`);
  return found;
};

describe('LA taxes (account.tax-la.csv)', () => {
  test('pins the 10% sale tax with its four repartition lines', () => {
    expect(tax('l10n_la_tax_sale_vat_10')).toEqual({
      xmlid: 'l10n_la_tax_sale_vat_10',
      name: { en_US: '10%' },
      description: {
        en_US:
          'Sales of goods at 10%; 0% for exports and special economic zones (fiscal positions).',
        lo_LA: 'ການຂາຍສິນຄ້າ ທີ່ຖືກ ອມພ 10%; 0% ສຳລັບການສົ່ງອອກ ແລະ ເຂດເສດຖະກິດພິເສດ.',
      },
      invoiceLabel: { en_US: 'VAT 10%', lo_LA: 'ອມພ 10%' },
      amount: '10',
      amountType: 'percent',
      typeTaxUse: 'sale',
      sequence: 1,
      active: true,
      taxExigibility: 'on_invoice',
      cashBasisTransitionAccountXmlid: null,
      taxGroupXmlid: 'l10n_la_tax_group_vat_10',
      childrenTaxXmlids: [],
      fiscalPositionXmlids: ['l10n_la_fiscal_position_domestic'],
      originalTaxXmlids: [],
      includeBaseAmount: false,
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['ຂາຍ 10% ພື້ນຖານ'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: true,
          tagNames: ['ຂາຍ 10% ອມພ'],
          accountXmlid: 'l10n_la_account_432',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['ຂາຍ 10% ພື້ນຖານ'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: true,
          tagNames: ['ຂາຍ 10% ອມພ'],
          accountXmlid: 'l10n_la_account_432',
        },
      ],
    });
  });

  test('the two group taxes carry children and no repartition lines', () => {
    const groups = LA_TAXES.filter((t) => t.amountType === 'group');
    expect(groups.map((t) => t.xmlid)).toEqual([
      'l10n_la_tax_import_vat_10',
      'l10n_la_tax_import_vat_10_not_deductible',
    ]);
    for (const group of groups) {
      expect(group.amount).toBeNull();
      expect(group.childrenTaxXmlids).toHaveLength(2);
      expect(group.repartitionLines).toHaveLength(0);
    }
    expect(tax('l10n_la_tax_import_vat_10').childrenTaxXmlids).toEqual([
      'l10n_la_tax_subtract_base',
      'l10n_la_tax_import_vat_10_component',
    ]);
    // The CSV marks this one inactive.
    expect(tax('l10n_la_tax_import_vat_10_not_deductible').active).toBe(false);
  });

  test('sequences are 1..19 and every amount is exact CSV text', () => {
    expect(LA_TAXES.map((t) => t.sequence)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    expect(LA_TAXES.filter((t) => t.amountType === 'percent').every((t) => t.amount !== null)).toBe(
      true,
    );
    expect(new Set(LA_TAXES.map((t) => t.amount))).toEqual(new Set(['10', '0', '-100', null]));
    expect(tax('l10n_la_tax_subtract_base').amount).toBe('-100');
  });

  test('non-resident taxes are cash basis with a transition account', () => {
    for (const xmlid of [
      'l10n_la_tax_non_resident_vat_10',
      'l10n_la_tax_non_resident_vat_10_not_deductible',
    ]) {
      expect(tax(xmlid).taxExigibility).toBe('on_payment');
      expect(tax(xmlid).cashBasisTransitionAccountXmlid).toBe('l10n_la_account_168');
      expect(tax(xmlid).repartitionLines).toHaveLength(6);
    }
    expect(tax('l10n_la_tax_non_resident_vat_10').repartitionLines[2]).toMatchObject({
      repartitionType: 'tax',
      factorPercent: '-100',
      useInTaxClosing: false,
      accountXmlid: 'l10n_la_account_4301',
    });
  });

  test('every reference resolves inside the bundle', () => {
    const accountXmlids = new Set(LA_ACCOUNTS.map((a) => a.xmlid));
    const groupXmlids = new Set(LA_TAX_GROUPS.map((g) => g.xmlid));
    const positionXmlids = new Set(LA_FISCAL_POSITIONS.map((f) => f.xmlid));
    const taxXmlids = new Set(LA_TAXES.map((t) => t.xmlid));
    const tagNames = new Set(LA_TAG_NAMES);
    for (const row of LA_TAXES) {
      if (row.taxGroupXmlid !== null) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const xmlid of row.fiscalPositionXmlids) expect(positionXmlids.has(xmlid)).toBe(true);
      for (const xmlid of row.childrenTaxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
      for (const xmlid of row.originalTaxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
      if (row.cashBasisTransitionAccountXmlid !== null) {
        expect(accountXmlids.has(row.cashBasisTransitionAccountXmlid)).toBe(true);
      }
      for (const line of row.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const name of line.tagNames) expect(tagNames.has(name)).toBe(true);
      }
    }
  });

  test('the nine tag names are the distinct repartition tags', () => {
    expect([...LA_TAG_NAMES]).toEqual([
      'ຂາຍ 10% ພື້ນຖານ',
      'ຂາຍ 10% ອມພ',
      'ຂາຍ 0%',
      'ຂາຍ ຍົກເວັ້ນ',
      'ຂາຍ ບໍ່ຖືກເກັບ',
      'ຊື້ 10% ພື້ນຖານ',
      'ຊື້ 10% ອມພ',
      'ຊື້ ອມພ ບໍ່ໃຫ້ຫັກ',
      'ຊື້ ບໍ່ມີ ອມພ',
    ]);
  });

  test('only the two 0% sale taxes name their 10% originals', () => {
    const linked = LA_TAXES.filter((t) => t.originalTaxXmlids.length > 0);
    expect(linked.map((t) => [t.xmlid, t.originalTaxXmlids])).toEqual([
      ['l10n_la_tax_sale_vat_0', ['l10n_la_tax_sale_vat_10']],
      ['l10n_la_tax_sale_vat_0_services', ['l10n_la_tax_sale_vat_10_services']],
    ]);
  });
});

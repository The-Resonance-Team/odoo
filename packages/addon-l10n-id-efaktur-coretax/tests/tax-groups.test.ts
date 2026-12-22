import { describe, expect, test } from 'bun:test';

import {
  TAX_GROUP,
  validateTaxGroups,
  type EfakturTax,
  type EfakturTaxGroupInvoice,
  type EfakturTaxGroupLine,
} from '@odoo/addon-l10n-id-efaktur-coretax';

function line(
  taxes: EfakturTax[],
  productDisplayName = 'Product',
  displayType = 'product',
): EfakturTaxGroupLine {
  return { displayType, productDisplayName, taxes };
}

function invoice(
  kodeTransaksi: string | null,
  lines: EfakturTaxGroupLine[],
  name: string | null = 'INV/2019/00001',
): EfakturTaxGroupInvoice {
  return { name, kodeTransaksi, lines };
}

const nonLuxury = (amount = 11): EfakturTax => ({ amount, taxGroupId: TAX_GROUP.nonLuxuryGoods });
const luxury = (amount = 12): EfakturTax => ({ amount, taxGroupId: TAX_GROUP.luxuryGoods });
const stlg = (amount = 20): EfakturTax => ({ amount, taxGroupId: TAX_GROUP.stlg });
const zero = (amount = 0): EfakturTax => ({ amount, taxGroupId: TAX_GROUP.zeroRated });

describe('tax group validation', () => {
  test('a regular non-luxury PPN invoice is valid', () => {
    expect(validateTaxGroups(invoice('04', [line([nonLuxury()])]))).toEqual([]);
  });

  test('one PPN group at most, excluding STLG', () => {
    expect(validateTaxGroups(invoice('04', [line([luxury(), nonLuxury()])]))).toEqual([
      'Invoice INV/2019/00001: can only have one PPN tax group (excluding STLG).',
      "Invoice INV/2019/00001: line 'Product' contains both Luxury-Goods and Non-Luxury-Goods taxes.",
    ]);
  });

  test('STLG needs luxury goods and cannot share a line with non-luxury', () => {
    expect(validateTaxGroups(invoice('04', [line([nonLuxury(), stlg()])]))).toEqual([
      "Invoice INV/2019/00001: line 'Product' contains both Non-Luxury-Goods and STLG taxes.",
      "Invoice INV/2019/00001: line 'Product' has STLG tax but missing the required Luxury-Goods tax.",
    ]);
  });

  test('STLG with luxury goods is accepted', () => {
    expect(validateTaxGroups(invoice('04', [line([luxury(), stlg()])]))).toEqual([]);
  });

  test('at least one PPN or STLG group is required', () => {
    expect(
      validateTaxGroups(invoice('04', [line([{ amount: -5, taxGroupId: 'pph_group' }])])),
    ).toEqual(['Invoice INV/2019/00001: need to have at least one PPN or STLG tax group.']);
    expect(validateTaxGroups(invoice(null, []))).toEqual([
      'Invoice INV/2019/00001: need to have at least one PPN or STLG tax group.',
    ]);
  });

  test('regular codes reject 0% and zero-rated or exempt groups', () => {
    expect(validateTaxGroups(invoice('04', [line([zero()])]))).toEqual([
      'Invoice INV/2019/00001: transaction code 04 does not allow 0% (Zero-rated or Exempt) taxes.',
    ]);
    expect(
      validateTaxGroups(invoice('04', [line([{ amount: 11, taxGroupId: TAX_GROUP.exempt }])])),
    ).toEqual([
      'Invoice INV/2019/00001: transaction code 04 does not allow 0% (Zero-rated or Exempt) taxes.',
    ]);
  });

  test('codes 07 and 08 only allow 0% taxes', () => {
    expect(validateTaxGroups(invoice('07', [line([nonLuxury()])]))).toEqual([
      'Invoice INV/2019/00001: transaction code 07 must always have tax amount 0%.',
    ]);
    expect(validateTaxGroups(invoice('08', [line([luxury(12)])]))).toEqual([
      'Invoice INV/2019/00001: transaction code 08 must always have tax amount 0%.',
    ]);
    // A zero-rated tax passes the 07/08 branch.
    expect(validateTaxGroups(invoice('07', [line([zero()])]))).toEqual([]);
  });

  test('non-product lines are ignored by the line rules and the group count', () => {
    expect(validateTaxGroups(invoice('04', [line([zero()], 'Discount', 'discount')]))).toEqual([
      'Invoice INV/2019/00001: need to have at least one PPN or STLG tax group.',
    ]);
  });

  test('a missing invoice name renders as the empty string', () => {
    expect(validateTaxGroups(invoice('04', [], null))).toEqual([
      'Invoice : need to have at least one PPN or STLG tax group.',
    ]);
  });

  test('two STLG taxes cannot produce the STLG-group count error, the groups are a set', () => {
    expect(validateTaxGroups(invoice('04', [line([luxury(), stlg(), stlg()])]))).toEqual([]);
  });
});

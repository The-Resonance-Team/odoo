import { describe, expect, test } from 'bun:test';

import {
  NG_COUNTS,
  NG_FISCAL_POSITIONS,
  NG_TAG_NAMES,
  NG_TAXES,
  NG_TAX_GROUPS,
  ngTaxAccountXmlids,
} from '@odoo/addon-l10n-ng';

describe('NG bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 4 groups, 2 positions, 12 taxes, 48 lines, 42 tag refs', () => {
    expect(NG_TAX_GROUPS).toHaveLength(4);
    expect(NG_FISCAL_POSITIONS).toHaveLength(2);
    expect(NG_TAXES).toHaveLength(12);
    expect(NG_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(NG_TAXES.reduce((n, tax) => n + tax.repartitionLines.length, 0)).toBe(48);
    expect(NG_TAXES.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0)).toBe(8);
    expect(NG_TAXES.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0)).toBe(1);
    expect(NG_COUNTS).toMatchObject({
      taxGroups: 4,
      fiscalPositions: 2,
      taxes: 12,
      repartitionLines: 48,
      tagNames: 42,
      fiscalPositionLinks: 8,
      originalTaxLinks: 1,
    });
  });

  test('sequences are the CSV values 10..120 and both tax uses are present', () => {
    expect(NG_TAXES.map((tax) => tax.sequence)).toEqual([
      10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120,
    ]);
    expect(NG_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(5);
    expect(NG_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(7);
  });

  test('exact decimal amounts are carried as text', () => {
    const amounts = NG_TAXES.map((tax) => tax.amount);
    expect(amounts.filter((amount) => amount === '7.5')).toHaveLength(5);
    expect(amounts.filter((amount) => amount === '0')).toHaveLength(3);
    expect(amounts.filter((amount) => amount === '-5')).toHaveLength(2);
    expect(amounts.filter((amount) => amount === '-10')).toHaveLength(2);
  });

  test('tax groups are the four NG groups', () => {
    expect(NG_TAX_GROUPS.map((group) => [group.xmlid, group.name.en_US])).toEqual([
      ['l10n_ng_tax_group_vat_0', 'VAT 0%'],
      ['l10n_ng_tax_group_vat_7_5', 'VAT 7.5%'],
      ['l10n_ng_tax_group_wh_5', 'Withholding 5%'],
      ['l10n_ng_tax_group_wh_10', 'Withholding 10%'],
    ]);
    expect(NG_TAX_GROUPS.every((group) => group.countryCode === 'NG')).toBe(true);
  });

  test('fiscal positions: Domestic has NG, Import has no country; sequences 10 and 20', () => {
    expect(NG_FISCAL_POSITIONS.map((fp) => fp.xmlid)).toEqual([
      'l10n_ng_fp_domestic',
      'l10n_ng_fp_import',
    ]);
    expect(NG_FISCAL_POSITIONS.map((fp) => fp.sequence)).toEqual([10, 20]);
    expect(NG_FISCAL_POSITIONS.map((fp) => fp.countryCode)).toEqual(['NG', null]);
    expect(NG_FISCAL_POSITIONS.every((fp) => fp.autoApply && !fp.vatRequired)).toBe(true);
  });

  test('the 12-15% import tax is an alternative of the domestic purchase tax', () => {
    const imported = NG_TAXES.find((tax) => tax.xmlid === 'l10n_ng_vat_in_7_5_import');
    expect(imported?.originalTaxXmlids).toEqual(['l10n_ng_vat_in_7_5']);
    expect(imported?.fiscalPositionXmlids).toEqual(['l10n_ng_fp_import']);
  });

  test('withholding purchase taxes are on payment with a transition account', () => {
    for (const xmlid of ['l10n_ng_vat_in_5_wh', 'l10n_ng_vat_in_10_wh']) {
      const tax = NG_TAXES.find((row) => row.xmlid === xmlid);
      expect(tax?.taxExigibility).toBe('on_payment');
      expect(tax?.cashBasisTransitionAccountXmlid).toBe('l10n_ng_withholding_transitional');
      expect(tax?.repartitionLines.map((line) => line.accountXmlid)).toEqual([
        null,
        'l10n_ng_withholding',
        null,
        'l10n_ng_withholding',
      ]);
    }
    expect(
      NG_TAXES.every(
        (tax) => tax.taxExigibility === 'on_invoice' || tax.taxExigibility === 'on_payment',
      ),
    ).toBe(true);
  });

  test('tag names: 42 references over 12 distinct names', () => {
    expect(NG_TAG_NAMES).toEqual([
      '20',
      '45',
      '30',
      '25',
      '35',
      '50',
      '75',
      '55',
      '65',
      '85',
      '90',
      '10',
    ]);
    expect(
      NG_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    ).toHaveLength(42);
  });

  test('tax accounts are the two generic tax accounts plus the withholding pair', () => {
    expect(ngTaxAccountXmlids()).toEqual([
      'l10n_ng_tax_received',
      'l10n_ng_tax_paid',
      'l10n_ng_withholding_transitional',
      'l10n_ng_withholding',
    ]);
  });

  test('the VAT exempt tax uses the 7.5% group, as in the CSV', () => {
    const exempt = NG_TAXES.find((tax) => tax.xmlid === 'l10n_ng_vat_out_exempt');
    expect(exempt?.taxGroupXmlid).toBe('l10n_ng_tax_group_vat_7_5');
    expect(exempt?.amount).toBe('0');
  });
});

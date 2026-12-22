import { describe, expect, test } from 'bun:test';

import {
  MR_ACCOUNTS,
  MR_COUNTS,
  MR_DEPRECIATION_MODELS,
  MR_FISCAL_POSITIONS,
  MR_TAG_NAMES,
  MR_TAXES,
  MR_TAX_GROUPS,
} from '@odoo/addon-l10n-mr';

const byXmlid = <T extends { xmlid: string }>(rows: readonly T[], xmlid: string): T => {
  const found = rows.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing ${xmlid}`);
  return found;
};

describe('MR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 613 accounts, 4 groups, 15 taxes, 60 lines, 2 positions, 4 models, 9 tags', () => {
    expect(MR_ACCOUNTS).toHaveLength(613);
    expect(MR_TAX_GROUPS).toHaveLength(4);
    expect(MR_TAXES).toHaveLength(15);
    expect(MR_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(60);
    expect(MR_FISCAL_POSITIONS).toHaveLength(2);
    expect(MR_DEPRECIATION_MODELS).toHaveLength(4);
    expect(MR_TAG_NAMES).toHaveLength(9);
    expect(MR_COUNTS).toMatchObject({
      accountRows: 613,
      taxGroups: 4,
      fiscalPositions: 2,
      depreciationModels: 4,
      taxes: 15,
      percentTaxes: 15,
      groupTaxes: 0,
      repartitionLines: 60,
      tagNames: 9,
      alternativeLinks: 7,
      fiscalPositionLinks: 14,
      accountsWithDepreciationModel: 15,
    });
  });

  test('every tax has four repartition lines: invoice/refund x base/tax', () => {
    for (const tax of MR_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(
        tax.repartitionLines.map((line) => `${line.documentType}:${line.repartitionType}`),
      ).toEqual(['invoice:base', 'invoice:tax', 'refund:base', 'refund:tax']);
      expect(tax.repartitionLines.every((line) => line.factorPercent === '100')).toBe(true);
    }
  });

  test('the tag names are exactly the repartition tags, in first-seen order', () => {
    const seen: string[] = [];
    for (const tax of MR_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(MR_TAG_NAMES).toEqual(seen);
    expect([...MR_TAG_NAMES]).toEqual([
      'S_16 (base)',
      'S_16 (tax)',
      'S_S_16 (base)',
      'S_18 (base)',
      'S_18 (tax)',
      'EXP_0',
      'P_DET (tax)',
      'P_ASSET_DET (tax)',
      'P_OTHER_DET (tax)',
    ]);
  });

  test('all tax groups, accounts and model references resolve inside the bundle', () => {
    const groupXmlids = new Set(MR_TAX_GROUPS.map((group) => group.xmlid));
    const accountXmlids = new Set(MR_ACCOUNTS.map((account) => account.xmlid));
    const modelXmlids = new Set(MR_DEPRECIATION_MODELS.map((model) => model.xmlid));
    const taxXmlids = new Set(MR_TAXES.map((tax) => tax.xmlid));
    const positionXmlids = new Set(MR_FISCAL_POSITIONS.map((position) => position.xmlid));
    for (const group of MR_TAX_GROUPS) expect(group.countryCode).toBe('MR');
    for (const tax of MR_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    const withModel = MR_ACCOUNTS.filter((account) => account.depreciationModelXmlid !== null);
    expect(withModel).toHaveLength(15);
    for (const account of withModel) {
      expect(modelXmlids.has(account.depreciationModelXmlid as string)).toBe(true);
    }
    expect(new Set(MR_ACCOUNTS.map((account) => account.code)).size).toBe(MR_ACCOUNTS.length);
  });

  test('VAT 16% sale keeps the Odoo base/tax tag asymmetry', () => {
    const sale = byXmlid(MR_TAXES, 'vat_out_10_16');
    expect(sale.amount).toBe('16.0');
    expect(sale.typeTaxUse).toBe('sale');
    expect(sale.taxGroupXmlid).toBe('tax_group_vat_16');
    expect(sale.repartitionLines[0]?.tagNames).toEqual(['S_16 (base)']);
    expect(sale.repartitionLines[1]?.tagNames).toEqual(['S_16 (tax)']);
    expect(sale.repartitionLines[1]?.accountXmlid).toBe('mr_4355');
    const service = byXmlid(MR_TAXES, 'vat_out_15_16');
    expect(service.repartitionLines[0]?.tagNames).toEqual(['S_S_16 (base)']);
    expect(service.repartitionLines[1]?.tagNames).toEqual(['S_16 (tax)']);
  });

  test('VAT on service purchases posts to the collected-VAT account, like Odoo', () => {
    expect(byXmlid(MR_TAXES, 'vat_in_60_16').repartitionLines[1]?.accountXmlid).toBe('mr_4350');
    expect(byXmlid(MR_TAXES, 'vat_in_62_16').repartitionLines[1]?.accountXmlid).toBe('mr_4355');
    expect(byXmlid(MR_TAXES, 'vat_in_80_16').repartitionLines[1]?.tagNames).toEqual([
      'P_ASSET_DET (tax)',
    ]);
  });

  test('the export 0% tax carries the seven domestic alternatives', () => {
    const exported = byXmlid(MR_TAXES, 'vat_out_50_0');
    expect(exported.amount).toBe('0.0');
    expect(exported.fiscalPositionXmlids).toEqual(['fiscal_position_mr_export']);
    expect(exported.originalTaxXmlids).toEqual([
      'vat_out_40_0',
      'vat_in_60_16',
      'vat_in_80_16',
      'vat_in_70_0',
      'vat_out_20_16',
      'vat_out_30_0',
      'vat_out_10_16',
    ]);
    expect(exported.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['EXP_0'],
      [],
      ['EXP_0'],
      [],
    ]);
    expect(
      MR_TAXES.filter((tax) => tax.originalTaxXmlids.length > 0).map((tax) => tax.xmlid),
    ).toEqual(['vat_out_50_0']);
  });

  test('withholding taxes are purchase/service taxes of the withholding group', () => {
    const withholding = MR_TAXES.filter((tax) => tax.taxGroupXmlid === 'tax_group_withholding');
    expect(withholding.map((tax) => [tax.xmlid, tax.amount, tax.taxScope])).toEqual([
      ['wh_in_100_25', '2.5', 'service'],
      ['wh_in_110_15', '15.0', 'service'],
    ]);
    expect(MR_TAXES.filter((tax) => tax.taxScope !== null)).toHaveLength(2);
  });

  test('fiscal positions: domestic by country, export by VAT without a country', () => {
    expect(
      MR_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.countryCode,
        position.autoApply,
        position.vatRequired,
      ]),
    ).toEqual([
      ['fiscal_position_mr_national', 'MR', true, true],
      ['fiscal_position_mr_export', null, true, true],
    ]);
  });

  test('the depreciation models are the Odoo chart models', () => {
    expect(
      MR_DEPRECIATION_MODELS.map((model) => [
        model.xmlid,
        model.method,
        model.methodNumber,
        model.methodPeriod,
      ]),
    ).toEqual([
      ['asset_no_depreciation', 'no_depreciation', '0', '12'],
      ['asset_5_year_linear', 'linear', '5', '12'],
      ['asset_10_year_linear', 'linear', '10', '12'],
      ['asset_30_year_linear', 'linear', '30', '12'],
    ]);
  });
});

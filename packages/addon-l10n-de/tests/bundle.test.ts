import { describe, expect, test } from 'bun:test';

import {
  DE_BUNDLES,
  DE_PROVENANCE,
  DE_TEMPLATE_CODES,
  deTemplateBundle,
} from '@odoo/addon-l10n-de';

describe('German chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('has both German chart templates', () => {
    expect(DE_TEMPLATE_CODES).toEqual(['de_skr03', 'de_skr04']);
    expect(Object.keys(DE_BUNDLES).sort()).toEqual(['de_skr03', 'de_skr04']);
    expect(deTemplateBundle('de_skr03')).toBe(DE_BUNDLES.de_skr03);
    expect(DE_PROVENANCE['module']).toBe('l10n_de');
  });

  test('SKR03 counts: 1304 accounts, 49 taxes, 6 groups, 6 positions, 16 models', () => {
    const counts = DE_BUNDLES.de_skr03.counts;
    expect(counts.accounts).toBe(1304);
    expect(counts.accountTagLinks).toBe(1272);
    expect(counts.accountTaxLinks).toBe(176);
    expect(counts.taxGroups).toBe(6);
    expect(counts.fiscalPositions).toBe(6);
    expect(counts.fiscalPositionAccountMappings).toBe(24);
    expect(counts.taxes).toBe(49);
    expect(counts.percentTaxes).toBe(49);
    expect(counts.groupTaxes).toBe(0);
    expect(counts.repartitionLines).toBe(242);
    expect(counts.repartitionTagNames).toBe(164);
    expect(counts.fiscalPositionLinks).toBe(59);
    expect(counts.originalTaxLinks).toBe(15);
    expect(counts.datevCodes).toBe(4);
    expect(counts.depreciationModels).toBe(16);
  });

  test('SKR04 counts: 1222 accounts and the same tax structure', () => {
    const counts = DE_BUNDLES.de_skr04.counts;
    expect(counts.accounts).toBe(1222);
    expect(counts.accountTagLinks).toBe(1194);
    expect(counts.accountTaxLinks).toBe(147);
    expect(counts.taxes).toBe(49);
    expect(counts.repartitionLines).toBe(242);
    expect(counts.repartitionTagNames).toBe(162);
    expect(counts.fiscalPositionLinks).toBe(63);
    expect(counts.originalTaxLinks).toBe(15);
    expect(counts.datevCodes).toBe(4);
    expect(counts.depreciationModels).toBe(16);
  });

  test('every tax is a percent tax with a tax group and German group country', () => {
    for (const template of DE_TEMPLATE_CODES) {
      const bundle = DE_BUNDLES[template];
      expect(bundle.taxes.every((tax) => tax.amountType === 'percent')).toBe(true);
      // The CSV marks 37 taxes inactive (tax_free, farmer, 13b, ... variants).
      expect(bundle.taxes.filter((tax) => !tax.active)).toHaveLength(37);
      expect(bundle.taxes.every((tax) => tax.taxGroupXmlid !== null)).toBe(true);
      expect(bundle.taxGroups.every((group) => group.countryCode === 'DE')).toBe(true);
    }
  });

  test('a sale tax keeps its amount, group, repartition and tags', () => {
    const tax = DE_BUNDLES.de_skr03.taxes.find((row) => row.xmlid === 'tax_ust_19_skr03');
    expect(tax).toBeDefined();
    expect(tax?.amount).toBe('19.0');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.taxGroupXmlid).toBe('tax_group_19');
    expect(tax?.datevCode).toBe('3');
    expect(tax?.fiscalPositionXmlids).toEqual(['fiscal_position_domestic_skr03']);
    expect(tax?.repartitionLines.map((line) => line.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
    expect(tax?.repartitionLines[0]?.tagNames).toEqual(['81_BASE']);
    expect(tax?.repartitionLines[1]?.tagNames).toEqual(['81_TAX']);
    expect(tax?.repartitionLines[1]?.accountXmlid).toBe('account_1776');
  });

  test('a purchase tax is typed purchase and carries its original tax', () => {
    const tax = DE_BUNDLES.de_skr03.taxes.find((row) => row.xmlid === 'tax_eu_19_purchase_skr03');
    expect(tax?.typeTaxUse).toBe('purchase');
    expect(tax?.originalTaxXmlids).toEqual(['tax_vst_19_skr03']);
  });

  test('the four DATEV codes are the 19/7 sale and purchase taxes', () => {
    for (const template of DE_TEMPLATE_CODES) {
      expect(
        DE_BUNDLES[template].taxes
          .filter((tax) => tax.datevCode !== null)
          .map((tax) => [tax.xmlid, tax.datevCode]),
      ).toEqual(
        [
          ['tax_ust_19_skr03', '3'],
          ['tax_ust_7_skr03', '2'],
          ['tax_vst_19_skr03', '9'],
          ['tax_vst_7_skr03', '8'],
        ].map(([xmlid, code]) => [
          template === 'de_skr03' ? xmlid : String(xmlid).replace('skr03', 'skr04'),
          code,
        ]),
      );
    }
  });

  test('an account keeps its code, type, tag and German name', () => {
    const account = DE_BUNDLES.de_skr03.accounts.find((row) => row.xmlid === 'account_0005');
    expect(account).toEqual({
      xmlid: 'account_0005',
      code: '0005',
      name: {
        en_US: 'Unpaid and due shares in co-operatives',
        de_DE: 'Rückständige fällige Einzahlungen auf Geschäftsanteile',
      },
      tagXmlids: ['l10n_de.tag_de_asset_bs_A_I_2'],
      accountType: 'asset_non_current',
      reconcile: false,
      nonTrade: null,
      taxXmlids: [],
    });
  });

  test('a fiscal position maps source to destination accounts', () => {
    const position = DE_BUNDLES.de_skr03.fiscalPositions.find(
      (row) => row.xmlid === 'fiscal_position_domestic_skr03',
    );
    expect(position?.autoApply).toBe(true);
    expect(position?.countryCode).toBe('DE');
    expect(position?.accountMappings).toEqual([]);
    const withMappings = DE_BUNDLES.de_skr03.fiscalPositions.find(
      (row) => row.accountMappings.length > 0,
    );
    expect(withMappings?.accountMappings[0]).toEqual({
      sourceXmlid: 'account_8400',
      destXmlid: 'account_8338',
    });
  });

  test('depreciation models keep their numbers', () => {
    const first = DE_BUNDLES.de_skr03.depreciationModels[0];
    expect(first).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(DE_BUNDLES.de_skr04.depreciationModels.map((model) => model.methodNumber)).toContain(50);
  });
});

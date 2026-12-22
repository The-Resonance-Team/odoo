import { describe, expect, test } from 'bun:test';

import {
  ML_CHART_BUNDLE,
  ML_FISCAL_POSITIONS,
  ML_SYSCEBNL_CHART_BUNDLE,
  ML_SYSCEBNL_FISCAL_POSITIONS,
  ML_SYSCEBNL_TAX_GROUPS,
  ML_SYSCEBNL_TAXES,
  ML_TAX_GROUPS,
  ML_TAXES,
  MlBundleError,
  verifyMlChartBundle,
  type MlChartBundle,
} from '@odoo/addon-l10n-ml';

const taxNames = ML_TAXES.map((tax) => tax.xmlid);

describe('Mali tax bundle (l10n_ml data/template/*.csv)', () => {
  test('pins the row counts of both charts', () => {
    expect(ML_CHART_BUNDLE.counts).toEqual({
      taxes: 11,
      taxGroups: 3,
      fiscalPositions: 2,
      repartitionLines: 52,
      tagNames: 14,
    });
    expect(ML_SYSCEBNL_CHART_BUNDLE.counts).toEqual(ML_CHART_BUNDLE.counts);
    expect(ML_TAXES).toHaveLength(11);
    expect(ML_SYSCEBNL_TAXES).toHaveLength(11);
    expect(ML_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_0',
      'tax_group_5',
      'tax_group_18',
    ]);
    expect(ML_SYSCEBNL_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_5',
      'syscebnl_tax_group_18',
    ]);
  });

  test('tax ids are exactly the CSV tax heads, in file order', () => {
    expect(taxNames).toEqual([
      'tva_sale_18',
      'tva_purchase_18',
      'tva_sale_5',
      'tva_purchase_5',
      'tva_export_0',
      'tva_import_18',
      'tva_self_delivery_18',
      'tva_self_delivery_5',
      'tva_import_5',
      'tva_exempt_0',
      'tva_purchase_exempt_0',
    ]);
  });

  test('tax groups carry the English and French names', () => {
    expect(ML_TAX_GROUPS.map((group) => group.name)).toEqual([
      { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' },
      { en_US: 'VAT 5%', fr_FR: 'T.V.A. 5%' },
      { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' },
    ]);
  });

  test('fiscal positions are the National and International ones', () => {
    expect(ML_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.ml',
        countryGroupRef: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
        countryGroupRef: null,
      },
    ]);
    expect(ML_SYSCEBNL_FISCAL_POSITIONS.map((position) => position.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('every tax starts with a base invoice line and mirrors invoice on refund', () => {
    for (const tax of [...ML_TAXES, ...ML_SYSCEBNL_TAXES]) {
      const types = tax.repartitionLines.map((line) => line.repartitionType);
      expect(types[0]).toBe('base');
      expect(tax.repartitionLines[0]?.documentType).toBe('invoice');
      const invoice = tax.repartitionLines
        .filter((line) => line.documentType === 'invoice')
        .map((line) => line.repartitionType);
      const refund = tax.repartitionLines
        .filter((line) => line.documentType === 'refund')
        .map((line) => line.repartitionType);
      expect(refund).toEqual(invoice);
      expect(invoice.filter((type) => type === 'base')).toHaveLength(1);
    }
  });

  test('the 18% sale tax keeps its exact amounts, accounts and tags', () => {
    const sale18 = ML_TAXES[0]!;
    expect(sale18).toMatchObject({
      xmlid: 'tva_sale_18',
      name: { en_US: '18%' },
      description: null,
      invoiceLabel: null,
      amount: '18.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_18',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      originalTaxXmlids: [],
    });
    expect(sale18.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: ['base_18'],
        factorPercent: 100,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'pcg_4431',
        tagNames: ['tax_18'],
        factorPercent: 100,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: ['base_18'],
        factorPercent: 100,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'pcg_4431',
        tagNames: ['tax_18'],
        factorPercent: 100,
      },
    ]);
  });

  test('amounts are exact CSV decimals and empty amount types are kept raw', () => {
    expect(ML_TAXES.map((tax) => tax.amount)).toEqual([
      '18.0',
      '18.0',
      '5.0',
      '5.0',
      '0.0',
      '18.0',
      '18.0',
      '5.0',
      '5.0',
      '0.0',
      '0.0',
    ]);
    expect(ML_TAXES.filter((tax) => tax.amountType === '').map((tax) => tax.xmlid)).toEqual([
      'tva_export_0',
      'tva_import_18',
      'tva_self_delivery_18',
      'tva_self_delivery_5',
      'tva_import_5',
      'tva_exempt_0',
      'tva_purchase_exempt_0',
    ]);
  });

  test('|| in tag_ids splits into several tag names', () => {
    const byXmlid = new Map(ML_TAXES.map((tax) => [tax.xmlid, tax]));
    const tagsOf = (xmlid: string): readonly string[] =>
      byXmlid.get(xmlid)!.repartitionLines[0]!.tagNames;
    expect(tagsOf('tva_import_18')).toEqual(['base_18_rc', 'purc_base']);
    expect(tagsOf('tva_import_5')).toEqual(['base_5_rc', 'purc_base']);
    expect(tagsOf('tva_self_delivery_18')).toEqual(['base_lasm_18', 'purc_base']);
    expect(tagsOf('tva_self_delivery_5')).toEqual(['base_lasm_5', 'purc_base']);
  });

  test('the reverse-charge taxes carry the -100% tax line', () => {
    const byXmlid = new Map(ML_TAXES.map((tax) => [tax.xmlid, tax]));
    for (const xmlid of [
      'tva_import_18',
      'tva_self_delivery_18',
      'tva_self_delivery_5',
      'tva_import_5',
    ]) {
      const negatives = byXmlid
        .get(xmlid)!
        .repartitionLines.filter((line) => line.factorPercent === -100);
      expect(negatives.map((line) => line.accountXmlid)).toEqual(['pcg_4431', 'pcg_4431']);
      expect(negatives.map((line) => line.documentType)).toEqual(['invoice', 'refund']);
    }
    expect(
      ML_TAXES.flatMap((tax) => tax.repartitionLines).filter((line) => line.factorPercent !== 100),
    ).toHaveLength(8);
  });

  test('export and import taxes name the taxes they replace', () => {
    const originals = Object.fromEntries(ML_TAXES.map((tax) => [tax.xmlid, tax.originalTaxXmlids]));
    expect(originals.tva_export_0).toEqual(['tva_sale_5', 'tva_sale_18']);
    expect(originals.tva_import_18).toEqual(['tva_purchase_18']);
    expect(originals.tva_import_5).toEqual(['tva_purchase_5']);
    expect(originals.tva_sale_18).toEqual([]);
  });

  test('the tag names are the 14 tags the report reads', () => {
    expect(ML_CHART_BUNDLE.tagNames).toEqual([
      'base_18',
      'base_18_rc',
      'base_5',
      'base_5_rc',
      'base_lasm_18',
      'base_lasm_5',
      'export',
      'purc_base',
      'purc_tax',
      'sale_exempt',
      'tax_18',
      'tax_5',
      'tax_lasm_18',
      'tax_lasm_5',
    ]);
  });

  test('the syscebnl chart mirrors the company chart with prefixed ids', () => {
    expect(ML_SYSCEBNL_TAXES.map((tax) => tax.xmlid)).toEqual(
      taxNames.map((xmlid) => `syscebnl_${xmlid}`),
    );
    const accounts = new Set(
      ML_SYSCEBNL_TAXES.flatMap((tax) =>
        tax.repartitionLines.flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : [])),
      ),
    );
    expect([...accounts].sort()).toEqual(['syscebnl_443', 'syscebnl_445']);
  });

  test('both shipped bundles pass the reference check', () => {
    expect(() => verifyMlChartBundle(ML_CHART_BUNDLE)).not.toThrow();
    expect(() => verifyMlChartBundle(ML_SYSCEBNL_CHART_BUNDLE)).not.toThrow();
  });

  test('a duplicate tax xmlid is rejected', () => {
    const duplicated = {
      ...ML_CHART_BUNDLE,
      taxes: [...ML_CHART_BUNDLE.taxes, ML_CHART_BUNDLE.taxes[0]!],
    } satisfies MlChartBundle;
    expect(() => verifyMlChartBundle(duplicated)).toThrow(MlBundleError);
    try {
      verifyMlChartBundle(duplicated);
    } catch (error) {
      expect((error as MlBundleError).code).toBe('duplicate_xmlid');
    }
  });

  test('an unknown tax group is rejected', () => {
    const broken = {
      ...ML_CHART_BUNDLE,
      taxes: ML_CHART_BUNDLE.taxes.map((tax, index) =>
        index === 0 ? { ...tax, taxGroupXmlid: 'missing_group' } : tax,
      ),
    } satisfies MlChartBundle;
    try {
      verifyMlChartBundle(broken);
      throw new Error('expected the check to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MlBundleError);
      expect((error as MlBundleError).code).toBe('unknown_tax_group');
    }
  });

  test('an unknown fiscal position is rejected', () => {
    const broken = {
      ...ML_CHART_BUNDLE,
      taxes: ML_CHART_BUNDLE.taxes.map((tax, index) =>
        index === 0 ? { ...tax, fiscalPositionXmlids: ['missing_position'] } : tax,
      ),
    } satisfies MlChartBundle;
    try {
      verifyMlChartBundle(broken);
      throw new Error('expected the check to throw');
    } catch (error) {
      expect((error as MlBundleError).code).toBe('unknown_fiscal_position');
    }
  });
});

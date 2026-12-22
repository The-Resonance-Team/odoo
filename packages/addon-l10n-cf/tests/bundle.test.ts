import { describe, expect, test } from 'bun:test';

import {
  CF_CHART_BUNDLES,
  CF_CHART_CODES,
  CF_COUNTRY_CODE,
  CF_PROVENANCE,
  CfDataError,
  cfBundleCounts,
  cfChartBundle,
  cfFiscalPosition,
  cfTax,
  cfTaxesForFiscalPosition,
  cfTaxGroup,
} from '@odoo/addon-l10n-cf';

const thrown = (run: () => unknown): CfDataError => {
  try {
    run();
  } catch (error) {
    return error as CfDataError;
  }
  throw new Error('expected the lookup to throw');
};

describe('l10n_cf bundle (pinned odoo-old 67611077d3ee)', () => {
  test('carries both chart templates', () => {
    expect(CF_CHART_CODES).toEqual(['cf', 'cf_syscebnl']);
    expect(Object.keys(CF_CHART_BUNDLES)).toEqual(['cf', 'cf_syscebnl']);
    expect(CF_COUNTRY_CODE).toBe('CF');
    expect(CF_PROVENANCE.odooCommit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(CF_PROVENANCE.sources).toHaveLength(6);
  });

  test('pins the source census of each chart', () => {
    // account.tax.group-*.csv: 3 rows; account.fiscal.position-*.csv: 2 rows;
    // account.tax-*.csv: 8 taxes with 4 repartition lines each.
    for (const code of CF_CHART_CODES) {
      expect(cfBundleCounts(code)).toEqual({
        taxGroups: 3,
        fiscalPositions: 2,
        taxes: 8,
        repartitionLines: 32,
        tagNames: 10,
        fiscalPositionLinks: 8,
        originalTaxLinks: 4,
      });
    }
  });

  test('pins the tax groups with their French names', () => {
    expect(cfChartBundle('cf').taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_5', name: { en_US: 'VAT 5%', fr: 'T.V.A. 5%' } },
      { xmlid: 'tax_group_19', name: { en_US: 'VAT 19%', fr: 'T.V.A. 19%' } },
    ]);
    expect(cfChartBundle('cf_syscebnl').taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_5',
      'syscebnl_tax_group_19',
    ]);
  });

  test('pins the fiscal positions', () => {
    expect(cfChartBundle('cf').fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.cf',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
        countryGroupXmlid: null,
      },
    ]);
    expect(cfChartBundle('cf_syscebnl').fiscalPositions.map((row) => row.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('pins a whole tax row with its repartition lines', () => {
    expect(cfTax('tva_sale_19')).toEqual({
      xmlid: 'tva_sale_19',
      name: { en_US: '19%' },
      description: null,
      invoiceLabel: null,
      active: true,
      amount: '19.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_19',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['base_sale_19'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['tax_sale_19'],
          accountXmlid: 'pcg_4431',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['base_sale_19'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['tax_sale_19'],
          accountXmlid: 'pcg_4431',
        },
      ],
    });
  });

  test('applies the Odoo defaults of empty CSV columns', () => {
    // amount_type is empty for the 0% taxes: the account.tax default percent.
    expect(cfTax('tva_export_0')).toMatchObject({
      amount: '0.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_0',
      originalTaxXmlids: ['tva_sale_5', 'tva_sale_19'],
    });
    expect(cfTax('tva_import_0').originalTaxXmlids).toEqual(['tva_purchase_19', 'tva_purchase_5']);
    // The CSV has no active column: the account.tax default is True.
    for (const tax of cfChartBundle('cf').taxes) {
      expect(tax.active).toBe(true);
      expect(tax.repartitionLines.map((line) => line.factorPercent)).toEqual([
        '100',
        '100',
        '100',
        '100',
      ]);
    }
  });

  test('pins the translated descriptions', () => {
    expect(cfTax('tva_export_0').description).toEqual({
      en_US: '0% (export)',
      fr: '0% (exportation)',
    });
    expect(cfTax('tva_exempt_0').description).toEqual({
      en_US: '0% (exempt)',
      fr: '0% (exonéré)',
    });
    // The tax names have no name@fr cell, so only the English msgid is carried.
    expect(cfTax('tva_sale_19').name).toEqual({ en_US: '19%' });
  });

  test('the tag names are the distinct repartition tags', () => {
    expect(cfChartBundle('cf').tagNames).toEqual([
      'base_sale_19',
      'tax_sale_19',
      'purc_base',
      'purc_tax',
      'base_sale_5',
      'tax_sale_5',
      'export',
      'import_base',
      'sale_exempt',
      'purc_exempt',
    ]);
    expect(cfChartBundle('cf_syscebnl').tagNames).toEqual(cfChartBundle('cf').tagNames);
  });

  test('looks up groups, positions and taxes by xmlid', () => {
    expect(cfTaxGroup('tax_group_0').name.en_US).toBe('VAT 0%');
    expect(cfFiscalPosition('fiscal_position_template_1').countryRef).toBe('base.cf');
    const error = thrown(() => cfTax('missing'));
    expect(error).toBeInstanceOf(CfDataError);
    expect(error.code).toBe('unknown_tax');
    expect(error.message).toBe('unknown_tax: missing');
    expect(thrown(() => cfTaxGroup('missing')).code).toBe('unknown_tax_group');
    expect(thrown(() => cfFiscalPosition('missing')).code).toBe('unknown_fiscal_position');
  });

  test('every tax reference resolves inside its chart', () => {
    for (const code of CF_CHART_CODES) {
      const chart = cfChartBundle(code);
      const groups = new Set(chart.taxGroups.map((row) => row.xmlid));
      const positions = new Set(chart.fiscalPositions.map((row) => row.xmlid));
      const taxes = new Set(chart.taxes.map((row) => row.xmlid));
      for (const tax of chart.taxes) {
        expect(tax.taxGroupXmlid === null || groups.has(tax.taxGroupXmlid)).toBe(true);
        for (const position of tax.fiscalPositionXmlids) expect(positions.has(position)).toBe(true);
        for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      }
    }
  });

  test('the two charts do not share tax xmlids', () => {
    const cf = new Set(cfChartBundle('cf').taxes.map((row) => row.xmlid));
    expect(cfChartBundle('cf_syscebnl').taxes.filter((row) => cf.has(row.xmlid))).toEqual([]);
  });

  test('maps a fiscal position to the taxes that declare it', () => {
    expect(cfTaxesForFiscalPosition('fiscal_position_template_1').map((tax) => tax.xmlid)).toEqual([
      'tva_sale_19',
      'tva_purchase_19',
      'tva_sale_5',
      'tva_purchase_5',
      'tva_exempt_0',
      'tva_purchase_exempt_0',
    ]);
    expect(cfTaxesForFiscalPosition('fiscal_position_template_2').map((tax) => tax.xmlid)).toEqual([
      'tva_export_0',
      'tva_import_0',
    ]);
    expect(thrown(() => cfTaxesForFiscalPosition('missing')).code).toBe('unknown_fiscal_position');
  });
});

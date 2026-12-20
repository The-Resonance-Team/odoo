import { describe, expect, test } from 'bun:test';

import {
  CM_CHART_BUNDLES,
  CM_CHART_CODES,
  CM_COUNTRY_CODE,
  CM_PROVENANCE,
  CmDataError,
  cmBundleCounts,
  cmChartBundle,
  cmFiscalPosition,
  cmTax,
  cmTaxesForFiscalPosition,
  cmTaxGroup,
} from '@odoo/addon-l10n-cm';

const thrown = (run: () => unknown): CmDataError => {
  try {
    run();
  } catch (error) {
    return error as CmDataError;
  }
  throw new Error('expected the lookup to throw');
};

describe('l10n_cm bundle (pinned odoo-old 67611077d3ee)', () => {
  test('carries both chart templates', () => {
    expect(CM_CHART_CODES).toEqual(['cm', 'cm_syscebnl']);
    expect(Object.keys(CM_CHART_BUNDLES)).toEqual(['cm', 'cm_syscebnl']);
    expect(CM_COUNTRY_CODE).toBe('CM');
    expect(CM_PROVENANCE.odooCommit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(CM_PROVENANCE.sources).toHaveLength(6);
  });

  test('pins the source census of each chart', () => {
    // account.tax.group-*.csv: 2 rows; account.fiscal.position-*.csv: 2 rows;
    // account.tax-*.csv: 7 taxes with 4 repartition lines each.
    for (const code of CM_CHART_CODES) {
      expect(cmBundleCounts(code)).toEqual({
        taxGroups: 2,
        fiscalPositions: 2,
        taxes: 7,
        repartitionLines: 28,
        tagNames: 6,
        fiscalPositionLinks: 7,
        originalTaxLinks: 3,
      });
    }
  });

  test('pins the tax groups with their French names', () => {
    expect(cmChartBundle('cm').taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_19_25', name: { en_US: 'VAT 19.25%', fr: 'T.V.A. 19.25%' } },
    ]);
    expect(cmChartBundle('cm_syscebnl').taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_19_25',
    ]);
  });

  test('pins the fiscal positions', () => {
    expect(cmChartBundle('cm').fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.cm',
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
    expect(cmChartBundle('cm_syscebnl').fiscalPositions.map((row) => row.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('pins a whole tax row with its repartition lines', () => {
    expect(cmTax('tva_sale_19_25')).toEqual({
      xmlid: 'tva_sale_19_25',
      name: { en_US: '19.25%' },
      description: null,
      invoiceLabel: null,
      active: true,
      amount: '19.25',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_19_25',
      fiscalPositionXmlids: ['fiscal_position_template_1'],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['CM_10_base'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          tagNames: ['CM_10_tax'],
          accountXmlid: 'pcg_4431',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['CM_10_base'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          tagNames: ['CM_10_tax'],
          accountXmlid: 'pcg_4431',
        },
      ],
    });
  });

  test('applies the Odoo defaults of empty CSV columns', () => {
    // amount_type and amount are empty for the 0% taxes: percent and 0.0.
    expect(cmTax('tva_export_0')).toMatchObject({
      amount: '0.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_0',
      originalTaxXmlids: ['tva_sale_19_25'],
    });
    expect(cmTax('tva_import_0').originalTaxXmlids).toEqual([
      'tva_purchase_services_19_25',
      'tva_purchase_good_19_25',
    ]);
    for (const tax of cmChartBundle('cm').taxes) {
      expect(tax.repartitionLines.map((line) => line.factorPercent)).toEqual([
        '100',
        '100',
        '100',
        '100',
      ]);
    }
  });

  test('pins the translated descriptions', () => {
    expect(cmTax('tva_purchase_good_19_25').description).toEqual({
      en_US: '19.25% local goods',
      fr: '19.25% sur les achats locaux',
    });
    expect(cmTax('tva_exempt_0').description).toEqual({
      en_US: '0% (exempt)',
      fr: '0% (exonéré)',
    });
  });

  test('the tag names are the distinct repartition tags', () => {
    expect(cmChartBundle('cm').tagNames).toEqual([
      'CM_10_base',
      'CM_10_tax',
      'CM_18',
      'CM_19',
      'CM_13',
      'CM_14',
    ]);
    expect(cmChartBundle('cm_syscebnl').tagNames).toEqual(cmChartBundle('cm').tagNames);
  });

  test('looks up groups, positions and taxes by xmlid', () => {
    expect(cmTaxGroup('tax_group_0').name.en_US).toBe('VAT 0%');
    expect(cmFiscalPosition('fiscal_position_template_1').countryRef).toBe('base.cm');
    const error = thrown(() => cmTax('missing'));
    expect(error).toBeInstanceOf(CmDataError);
    expect(error.code).toBe('unknown_tax');
    expect(error.message).toBe('unknown_tax: missing');
    expect(thrown(() => cmTaxGroup('missing')).code).toBe('unknown_tax_group');
    expect(thrown(() => cmFiscalPosition('missing')).code).toBe('unknown_fiscal_position');
  });

  test('every tax reference resolves inside its chart', () => {
    for (const code of CM_CHART_CODES) {
      const chart = cmChartBundle(code);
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
    const cm = new Set(cmChartBundle('cm').taxes.map((row) => row.xmlid));
    expect(cmChartBundle('cm_syscebnl').taxes.filter((row) => cm.has(row.xmlid))).toEqual([]);
  });

  test('maps a fiscal position to the taxes that declare it', () => {
    expect(cmTaxesForFiscalPosition('fiscal_position_template_1').map((tax) => tax.xmlid)).toEqual([
      'tva_sale_19_25',
      'tva_purchase_good_19_25',
      'tva_purchase_services_19_25',
      'tva_exempt_0',
      'tva_purchase_exempt_0',
    ]);
    expect(cmTaxesForFiscalPosition('fiscal_position_template_2').map((tax) => tax.xmlid)).toEqual([
      'tva_export_0',
      'tva_import_0',
    ]);
    expect(thrown(() => cmTaxesForFiscalPosition('missing')).code).toBe('unknown_fiscal_position');
  });
});

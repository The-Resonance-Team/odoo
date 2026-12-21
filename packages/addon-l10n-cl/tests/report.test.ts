import { describe, expect, test } from 'bun:test';

import { CL_TAX_REPORT, CL_TAXES, hierarchyLevels, reportTagReferences } from '@odoo/addon-l10n-cl';

describe('F29 tax report structure (l10n_cl/data/account_tax_report_data.xml)', () => {
  test('the report header keeps the XML values', () => {
    expect(CL_TAX_REPORT.xmlid).toBe('tax_report');
    expect(CL_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', es_419: 'Informe Fiscal' });
    expect(CL_TAX_REPORT.countryRef).toBe('base.cl');
    expect(CL_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(CL_TAX_REPORT.allowForeignVat).toBe(true);
    expect(CL_TAX_REPORT.availabilityCondition).toBe('country');
    expect(CL_TAX_REPORT.sequence).toBe(10);
  });

  test('one balance column and 32 lines with 32 tax_tags expressions', () => {
    expect(CL_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', es_419: 'Saldo' },
        expressionLabel: 'balance',
        // account.report.column.figure_type default (account_report.py:1051).
        figureType: 'monetary',
      },
    ]);
    expect(CL_TAX_REPORT.lines).toHaveLength(32);
    const expressions = CL_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions).toHaveLength(32);
    for (const expression of expressions) {
      expect(expression.engine).toBe('tax_tags');
      expect(expression.label).toBe('balance');
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.subformula).toBeNull();
      expect(expression.carryoverTarget).toBeNull();
    }
  });

  test('sequences follow the XML loader auto_sequence in document order', () => {
    expect(CL_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 32 }, (_, index) => 30 + index * 10),
    );
  });

  test('children keep their parent link and Odoo depth-first order', () => {
    const byXmlid = new Map(CL_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    expect(byXmlid.get('tax_report_base_imponible_ventas')?.parentXmlid).toBeNull();
    expect(byXmlid.get('tax_report_ventas_exentas')?.parentXmlid).toBe(
      'tax_report_base_imponible_ventas',
    );
    expect(byXmlid.get('tax_report_impuestos_renta')?.parentXmlid).toBe(
      'tax_report_base_imponible_ventas',
    );
    // Depth-first document order: the first line, then its two children.
    expect(CL_TAX_REPORT.lines[0]?.xmlid).toBe('tax_report_base_imponible_ventas');
    expect(CL_TAX_REPORT.lines[1]?.xmlid).toBe('tax_report_ventas_exentas');
    expect(CL_TAX_REPORT.lines[2]?.xmlid).toBe('tax_report_impuestos_renta');
  });

  test('_compute_hierarchy_level: roots are 1 and children 2 deeper', () => {
    const levels = hierarchyLevels();
    expect(levels.get('tax_report_base_imponible_ventas')).toBe(1);
    expect(levels.get('tax_report_ventas_exentas')).toBe(3);
    expect(levels.get('tax_report_impuestos_renta')).toBe(3);
    for (const line of CL_TAX_REPORT.lines) {
      expect(levels.get(line.xmlid)).toBeGreaterThan(0);
    }
  });

  test('each expression reference is its formula without the leading sign', () => {
    for (const line of CL_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        expect(expression.references).toEqual([expression.formula.trim().replace(/^-/, '').trim()]);
      }
    }
    expect(
      CL_TAX_REPORT.lines.find((l) => l.xmlid === 'tax_report_iva_debito_fiscal')?.expressions[0]
        ?.formula,
    ).toBe('-IVA Debito Fiscal');
  });

  test('32 distinct referenced tag names; 25 exist as tax repartition tags and 7 are report-only', () => {
    const references = reportTagReferences();
    expect(references).toHaveLength(32);
    const taxTags = new Set(
      CL_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    const reportOnly = references.filter((name) => !taxTags.has(name)).sort();
    expect(reportOnly).toEqual([
      'Base Imponible Ventas',
      'Compras No Gravadas Con IVA',
      'Impuesto Originado por la Venta',
      'Impuesto a la Renta Primera Categoría a Pagar',
      'Impuestos Pagados en la Compra',
      'PPM',
      'Ventas Exentas',
    ]);
  });
});

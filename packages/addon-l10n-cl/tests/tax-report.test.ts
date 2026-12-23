import { describe, expect, test } from 'bun:test';

import {
  CL_TAG_NAMES,
  CL_TAX_REPORT,
  CL_TAX_REPORT_COUNTS,
  clReportChildren,
  clReportLineByXmlid,
  clTaxTagReferences,
} from '@odoo/addon-l10n-cl';

describe('Chile tax report structure (account_tax_report_data.xml)', () => {
  test('pins the generated counts', () => {
    expect(CL_TAX_REPORT_COUNTS).toEqual({
      reports: 1,
      columns: 1,
      lines: 32,
      expressions: 32,
    });
    expect(CL_TAX_REPORT.lines).toHaveLength(32);
  });

  test('the report extends the generic tax report for Chile', () => {
    expect(CL_TAX_REPORT.xmlid).toBe('tax_report');
    expect(CL_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', es_419: 'Informe Fiscal' });
    expect(CL_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(CL_TAX_REPORT.countryXmlid).toBe('base.cl');
    expect(CL_TAX_REPORT.allowForeignVat).toBeNull();
    expect(CL_TAX_REPORT.availabilityCondition).toBe('country');
    expect(CL_TAX_REPORT.sequence).toBe(10);
  });

  test('the balance column is the only column', () => {
    expect(CL_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        name: { en_US: 'Balance', es_419: 'Saldo' },
        expressionLabel: 'balance',
        sequence: 20,
      },
    ]);
  });

  test('auto_sequence numbers the lines in document order, parents before children', () => {
    expect(CL_TAX_REPORT.lines[0]?.sequence).toBe(30);
    expect(CL_TAX_REPORT.lines[0]?.xmlid).toBe('tax_report_base_imponible_ventas');
    expect(CL_TAX_REPORT.lines[1]?.sequence).toBe(40);
    expect(CL_TAX_REPORT.lines[1]?.parentXmlid).toBe('tax_report_base_imponible_ventas');
    expect(CL_TAX_REPORT.lines[2]?.parentXmlid).toBe('tax_report_base_imponible_ventas');
    expect(CL_TAX_REPORT.lines.at(-1)?.sequence).toBe(340);
    expect(CL_TAX_REPORT.lines.at(-1)?.xmlid).toBe('tax_report_tax_compras_combustibles');
    expect(clReportChildren('tax_report_base_imponible_ventas').map((line) => line.xmlid)).toEqual([
      'tax_report_ventas_exentas',
      'tax_report_impuestos_renta',
    ]);
    expect(clReportLineByXmlid('tax_report_iva_debito_fiscal')?.name?.es_419).toBe(
      'IVA Débito Fiscal',
    );
    expect(clReportLineByXmlid('missing')).toBeUndefined();
  });

  test('every expression is a tax_tags formula over one tag name', () => {
    const references = clTaxTagReferences();
    expect(references).toHaveLength(32);
    expect(
      references.filter((reference) => reference.negated).map((reference) => reference.tagName),
    ).toEqual([
      'Ventas Netas Gravadas con IVA',
      'IVA Debito Fiscal',
      'Base Retenciones ILA (ventas)',
      'Retenciones ILA (ventas)',
    ]);
    for (const line of CL_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        expect(expression.engine).toBe('tax_tags');
        expect(expression.label).toBe('balance');
        expect(expression.formula).not.toBe('');
      }
    }
  });

  test('25 referenced tag names come from the Chile tag data; 7 are report-only', () => {
    const referenced = new Set(clTaxTagReferences().map((reference) => reference.tagName));
    expect(referenced).toHaveLength(32);
    const missing = [...referenced].filter((name) => !CL_TAG_NAMES.has(name));
    expect(missing.sort()).toEqual(
      [
        'Base Imponible Ventas',
        'Compras No Gravadas Con IVA',
        'Impuesto Originado por la Venta',
        'Impuesto a la Renta Primera Categoría a Pagar',
        'Impuestos Pagados en la Compra',
        'PPM',
        'Ventas Exentas',
      ].sort(),
    );
  });
});

import { describe, expect, test } from 'bun:test';

import { BE_TAX_REPORT, BE_TAXES, type BeReportLine } from '@odoo/addon-l10n-be';

// odoo-old/addons/l10n_be/data/account_tax_report_data.xml (Odoo 20 @
// 67611077d3ee), read through the generated report bundle.
const line = (code: string): BeReportLine => {
  const found = BE_TAX_REPORT.lines.find((row) => row.code === code);
  if (!found) throw new Error(`missing report line ${code}`);
  return found;
};

const expressions = BE_TAX_REPORT.lines.flatMap((row) => row.expressions);

describe('Belgium VAT Return header (tax_report_vat)', () => {
  test('pins the report fields', () => {
    expect(BE_TAX_REPORT.xmlid).toBe('tax_report_vat');
    expect(BE_TAX_REPORT.name).toEqual({
      en_US: 'VAT Return',
      fr: 'Déclaration de TVA',
      nl: 'Btw-aangifte',
      de: 'MwSt.-Erklärung',
    });
    expect(BE_TAX_REPORT.countryRef).toBe('base.be');
    expect(BE_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(BE_TAX_REPORT.allowForeignVat).toBe(true);
    expect(BE_TAX_REPORT.availabilityCondition).toBe('country');
    expect(BE_TAX_REPORT.sequence).toBe(10);
  });

  test('one balance column', () => {
    expect(BE_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_vat_balance',
        sequence: 20,
        name: { en_US: 'Balance', fr: 'Solde', nl: 'Saldo', de: 'Saldo' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
  });
});

describe('Belgium VAT Return lines', () => {
  test('pins the counts and the auto_sequence order', () => {
    expect(BE_TAX_REPORT.lines.length).toBe(41);
    expect(expressions.length).toBe(58);
    // convert.py auto_sequence: report 10, column 20, then lines 30..430.
    expect(BE_TAX_REPORT.lines.map((row) => row.sequence)).toEqual(
      Array.from({ length: 41 }, (_, index) => 30 + index * 10),
    );
    expect(new Set(BE_TAX_REPORT.lines.map((row) => row.xmlid)).size).toBe(41);
  });

  test('keeps the parent hierarchy', () => {
    expect(line('c00').parentXmlid).toBe('tax_report_title_operations_sortie');
    expect(line('c46L').parentXmlid).toBe('tax_report_title_operations_sortie_46');
    expect(line('c81').parentXmlid).toBe('tax_report_title_operations_entree');
    const title = BE_TAX_REPORT.lines.find((row) => row.xmlid === 'tax_report_title_operations');
    expect(title?.parentXmlid).toBeNull();
    expect(title?.code).toBeNull();
  });

  test('foldability follows the XML value or _compute_foldability', () => {
    expect(line('c00').foldability).toBe('always_unfolded');
    expect(line('c46').foldability).toBe('foldable');
    expect(line('c48').foldability).toBe('foldable');
    expect(line('c81').foldability).toBe('never_unfolded');
    expect(
      BE_TAX_REPORT.lines.find((row) => row.xmlid === 'tax_report_title_operations')?.foldability,
    ).toBe('always_unfolded');
  });

  test('the balance lines have no code and aggregate the due and deductible grids', () => {
    const line71 = BE_TAX_REPORT.lines.find((row) => row.xmlid === 'tax_report_line_71');
    const line72 = BE_TAX_REPORT.lines.find((row) => row.xmlid === 'tax_report_line_72');
    expect(line71?.code).toBeNull();
    expect(line72?.code).toBeNull();
    expect(line71?.expressions[0]?.engine).toBe('aggregation');
    expect(line71?.expressions[0]?.references.lineCodes).toEqual([
      'c54',
      'c55',
      'c56',
      'c57',
      'c61',
      'c63',
      'c59',
      'c62',
      'c64',
    ]);
    expect(line72?.expressions[0]?.references.lineCodes).toEqual([
      'c59',
      'c62',
      'c64',
      'c54',
      'c55',
      'c56',
      'c57',
      'c61',
      'c63',
    ]);
  });
});

describe('Belgium VAT Return expressions', () => {
  test('every aggregation reference names an existing line code', () => {
    const codes = new Set(BE_TAX_REPORT.lines.flatMap((row) => (row.code ? [row.code] : [])));
    for (const expression of expressions) {
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
  });

  test('every tax tag is carried by the tax data except the report-only 61', () => {
    const reportTags = new Set(expressions.flatMap((e) => e.references.tags));
    const taxTags = new Set(
      BE_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((row) => row.tagNames ?? [])),
    );
    expect(reportTags.size).toBe(30);
    expect(taxTags.size).toBe(29);
    expect([...reportTags].filter((tag) => !taxTags.has(tag)).sort()).toEqual(['61']);
    expect(line('c61').expressions[0]?.references.tags).toEqual(['61']);
  });

  test('the carryover block of c81', () => {
    expect(line('c81').expressions.map((e) => [e.label, e.engine, e.formula])).toEqual([
      ['tag', 'tax_tags', '81'],
      ['_applied_carryover_balance', 'external', 'most_recent'],
      ['balance_unbound', 'aggregation', 'c81._applied_carryover_balance + c81.tag'],
      ['_carryover_balance', 'aggregation', 'c81.balance_unbound'],
      ['balance', 'aggregation', 'c81.balance_unbound'],
    ]);
    expect(line('c81').expressions[3]?.subformula).toBe('if_below(EUR(0))');
  });

  test('the aggregation_formula shortcut has no XML id', () => {
    expect(line('c46').expressions).toHaveLength(1);
    expect(line('c46').expressions[0]).toMatchObject({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: 'c46L.balance + c46T.balance',
    });
    expect(line('c48').expressions[0]?.xmlid).toBeNull();
  });

  test('only the external expressions leave the strict date range', () => {
    const carryovers = expressions.filter((e) => e.dateScope === 'previous_return_period');
    expect(carryovers).toHaveLength(6);
    expect(carryovers.every((e) => e.engine === 'external')).toBe(true);
    expect(
      expressions
        .filter((e) => e.engine !== 'external')
        .every((e) => e.dateScope === 'strict_range'),
    ).toBe(true);
  });
});

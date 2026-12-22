import { describe, expect, test } from 'bun:test';

import {
  aggregationLineCodes,
  computeFoldability,
  computeHierarchyLevel,
  SN_TAXES,
  SN_TAX_REPORT,
  taxTagOfFormula,
  type SnReportExpression,
} from '@odoo/addon-l10n-sn';

const expressions: readonly SnReportExpression[] = SN_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(SN_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): SnReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly SnReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('SN VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 20 lines, 31 expressions', () => {
    expect(SN_TAX_REPORT.columns).toHaveLength(2);
    expect(SN_TAX_REPORT.lines).toHaveLength(20);
    expect(expressions).toHaveLength(31);
    expect(byEngine('tax_tags')).toHaveLength(16);
    expect(byEngine('aggregation')).toHaveLength(12);
    expect(byEngine('external')).toHaveLength(3);
  });

  test('the line tree is complete and follows document order', () => {
    const lineXmlids = new Set(SN_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of SN_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(SN_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(5);
    // The XML root has no auto_sequence, so every record keeps the default 0.
    expect(SN_TAX_REPORT.sequence).toBe(0);
    expect(SN_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([0, 0]);
    expect(SN_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
  });

  test('hierarchy levels follow _compute_hierarchy_level, not depth', () => {
    const level = (code: string): number =>
      SN_TAX_REPORT.lines.find((line) => line.code === code)?.hierarchyLevel ?? 0;
    expect(level('SN_OPE')).toBe(1);
    expect(level('SN_Export')).toBe(4);
    expect(level('SN_TAXABLE')).toBe(4);
    expect(level('SN_TAXABLE_18')).toBe(6);
    expect(level('SN_VAT_DEDUCT')).toBe(1);
    expect(level('SN_PREPAY')).toBe(4);
    expect(level('SN_WITHHOLDING')).toBe(6);
    expect(level('SN_DUE')).toBe(1);
    expect(computeHierarchyLevel(null)).toBe(1);
    expect(computeHierarchyLevel(1)).toBe(4);
    expect(computeHierarchyLevel(4)).toBe(6);
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(
      SN_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(15);
    expect(
      SN_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual([
      'SN_REIMBURSEMENT_ACCEPTED',
      'SN_CREDIT',
      'SN_DUE',
      'SN_REPORT',
      'SN_REIMBURSEMENT_REVIEW',
    ]);
    expect(computeFoldability(true, ['tax_tags'])).toBe('always_unfolded');
    expect(computeFoldability(false, ['tax_tags'])).toBe('always_unfolded');
    expect(computeFoldability(false, ['external'])).toBe('never_unfolded');
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_sn_operations_base').formula).toBe(
      'SN_Export.base + SN_NON_TAXED.base + SN_SUSPENSION.base + SN_EXEMPT.base + SN_SELF.base + SN_TAXABLE.base',
    );
    expect(expr('account_tax_report_line_sn_due_tax').formula).toBe(
      'SN_OPE.tax - SN_VAT_DEDUCT.tax',
    );
    expect(expr('account_tax_report_line_sn_exportation_base').formula).toBe('-export');
    expect(expr('account_tax_report_line_reimbursement_accepted_tax').formula).toBe('sum');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('account_tax_report_line_sn_tva_credit_tax_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expr('account_tax_report_line_sn_due_tax').subformula).toBe('if_above(XOF(0))');
    expect(expr('account_tax_report_line_reimbursement_accepted_tax').subformula).toBe('editable');
    expect(
      expressions
        .filter((expression) => expression.carryoverTarget !== null)
        .map((expression) => expression.carryoverTarget),
    ).toEqual(['SN_CREDIT._applied_carryover_tax']);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([taxTagOfFormula(expression.formula)]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(16);
    const bundleTags = new Set(
      SN_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...tags].filter((tag) => bundleTags.has(tag))).toHaveLength(10);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'base_import',
      'base_withholding',
      'ddi',
      'suspension',
      'tax_import',
      'tax_withholding',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_sn_operations_base').references.lineCodes).toEqual([
      'SN_Export',
      'SN_NON_TAXED',
      'SN_SUSPENSION',
      'SN_EXEMPT',
      'SN_SELF',
      'SN_TAXABLE',
    ]);
    expect(expr('account_tax_report_line_sn_due_tax').references.lineCodes).toEqual([
      'SN_OPE',
      'SN_VAT_DEDUCT',
    ]);
  });

  test('the reference parsers follow the model code', () => {
    expect(taxTagOfFormula('--base_sale_18')).toBe('base_sale_18');
    expect(taxTagOfFormula(' export ')).toBe(' export ');
    expect(aggregationLineCodes('A.balance + B.balance - A.other')).toEqual(['A', 'B']);
    expect(() => aggregationLineCodes('A')).toThrow('invalid aggregation term: A');
  });

  test('the header keeps the XML configuration', () => {
    expect(SN_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_sn',
      countryRef: 'base.sn',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(SN_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr_FR: 'Déclaration TVA' });
  });
});

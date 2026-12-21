import { describe, expect, test } from 'bun:test';

import {
  EG_REPORT_COUNTS,
  EG_REPORT_PROVENANCE,
  EG_TAG_NAMES,
  EG_TAX_REPORTS,
  type EgReportExpression,
} from '@odoo/addon-l10n-eg';

const vat = EG_TAX_REPORTS[0];
const withholding = EG_TAX_REPORTS[1];
if (!vat || !withholding) throw new Error('missing reports');
const lines = EG_TAX_REPORTS.flatMap((report) => report.lines);
const expressions: readonly EgReportExpression[] = lines.flatMap((line) => line.expressions);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): EgReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error('missing expression ' + xmlid);
  return found;
};
const byEngine = (engine: string): readonly EgReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('Egypt tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 reports, 4 columns, 26 lines, 39 expressions', () => {
    expect(EG_REPORT_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(EG_REPORT_COUNTS).toEqual({ reports: 2, columns: 4, lines: 26, expressions: 39 });
    expect(EG_TAX_REPORTS.map((report) => report.xmlid)).toEqual([
      'tax_report_vat_return',
      'tax_report_withholding_tax',
    ]);
    expect(byEngine('tax_tags')).toHaveLength(24);
    expect(byEngine('aggregation')).toHaveLength(15);
    expect(byEngine('text')).toHaveLength(0);
    expect(byEngine('external')).toHaveLength(0);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('the header keeps the XML configuration', () => {
    for (const report of EG_TAX_REPORTS) {
      expect(report.countryRef).toBe('base.eg');
      expect(report.rootReportRef).toBe('account.generic_tax_report');
      expect(report.allowForeignVat).toBe(true);
      expect(report.availabilityCondition).toBe('country');
      expect(report.columns.map((column) => [column.expressionLabel, column.figureType])).toEqual([
        ['base', 'monetary'],
        ['tax', 'monetary'],
      ]);
    }
    expect(vat.name).toEqual({ en_US: 'VAT Return Report' });
    expect(withholding.name).toEqual({ en_US: 'Withholding Report' });
  });

  test('the auto_sequence counter is shared across models in document order', () => {
    expect(EG_TAX_REPORTS.map((report) => report.sequence)).toEqual([10, 200]);
    expect(vat.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(vat.lines.map((line) => line.sequence)).toEqual([
      40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190,
    ]);
    expect(withholding.columns.map((column) => column.sequence)).toEqual([210, 220]);
    expect(withholding.lines.map((line) => line.sequence)).toEqual([
      230, 240, 250, 260, 270, 280, 290, 300, 310, 320,
    ]);
  });

  test('the line tree is complete and keeps the computed hierarchy levels', () => {
    const lineXmlids = new Set(lines.map((line) => line.xmlid));
    for (const line of lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(lines.filter((line) => line.parentXmlid === null)).toHaveLength(7);
    const level = (xmlid: string): number | undefined =>
      lines.find((line) => line.xmlid === xmlid)?.hierarchyLevel;
    expect(level('tax_report_vat_return_sale')).toBe(0);
    expect(level('tax_report_vat_return_sale_fourteen')).toBe(3);
    expect(level('tax_report_withholding_tax_contract_supply')).toBe(1);
    expect(level('tax_report_withholding_tax_contract_supply_gross')).toBe(3);
    expect(level('tax_report_withholding_total')).toBe(1);
  });

  test('foldability is explicit where the XML sets it, computed otherwise', () => {
    const explicit = lines.filter((line) => line.foldability === 'foldable');
    expect(explicit.map((line) => line.code)).toEqual(['EG_1W', 'EG_2W', 'EG_3W']);
    expect(
      lines.filter((line) => line.foldability === 'never_unfolded').map((line) => line.code),
    ).toEqual(['EG_5', 'EG_10', null, null, null, null]);
    expect(lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(17);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_vat_return_sale_fourteen_base').formula).toBe('-1b');
    expect(expr('tax_report_vat_return_sale_totals_base').formula).toBe(
      'EG_1.base + EG_2.base + EG_3.base + EG_4.base',
    );
    expect(expr('tax_report_net_vat_due').formula).toBe('EG_5.tax - EG_10.tax');
    expect(expr('tax_report_withholding_tax_commissions_tax').formula).toBe(
      'EG_3W_G.tax + EG_3W_D.tax',
    );
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(0);
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(0);
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(0);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect([...tags].sort()).toEqual([...EG_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(lines.flatMap((line) => (line.code === null ? [] : [line.code])));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('tax_report_withholding_total_tax').references.lineCodes).toEqual([
      'EG_1W',
      'EG_2W',
      'EG_3W',
    ]);
  });

  test('line codes are unique and expressions are unique per line', () => {
    const codes = lines.filter((line) => line.code !== null).map((line) => line.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(19);
    for (const line of lines) {
      const labels = line.expressions.map((expression) => expression.label);
      expect(new Set(labels).size).toBe(labels.length);
    }
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(
      expressions.length,
    );
  });

  test('the withholding parents aggregate their gross and deducted children', () => {
    expect(expr('tax_report_withholding_tax_contract_supply_base').references.lineCodes).toEqual([
      'EG_1W_G',
      'EG_1W_D',
    ]);
    expect(expr('tax_report_withholding_tax_all_services_tax').references.lineCodes).toEqual([
      'EG_2W_G',
      'EG_2W_D',
    ]);
    expect(expr('tax_report_withholding_tax_commissions_base').references.lineCodes).toEqual([
      'EG_3W_G',
      'EG_3W_D',
    ]);
  });
});

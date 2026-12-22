import { describe, expect, test } from 'bun:test';

import {
  ZA_TAXES,
  ZA_TAX_REPORT,
  type ZaReportExpression,
  type ZaReportLine,
} from '@odoo/addon-l10n-za';

const expressions: readonly ZaReportExpression[] = ZA_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineByXmlid = new Map<string, ZaReportLine>(
  ZA_TAX_REPORT.lines.map((line) => [line.xmlid, line]),
);
const expressionByXmlid = new Map<string, ZaReportExpression>(
  expressions.map((expression) => [expression.xmlid, expression]),
);
const line = (xmlid: string): ZaReportLine => {
  const found = lineByXmlid.get(xmlid);
  if (!found) throw new Error(`missing line ${xmlid}`);
  return found;
};
const expression = (xmlid: string): ZaReportExpression => {
  const found = expressionByXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('ZA Tax Report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 28 lines, 21 expressions, 7 aggregation shortcuts', () => {
    expect(ZA_TAX_REPORT.columns).toHaveLength(1);
    expect(ZA_TAX_REPORT.lines).toHaveLength(28);
    expect(expressions).toHaveLength(21);
    expect(ZA_TAX_REPORT.lines.filter((row) => row.aggregationFormula !== null)).toHaveLength(7);
    expect(expressions.every((row) => row.engine === 'tax_tags')).toBe(true);
  });

  test('the line tree is complete, has one root and the auto_sequence order', () => {
    expect(ZA_TAX_REPORT.lines.filter((row) => row.parentXmlid === null)).toHaveLength(1);
    for (const row of ZA_TAX_REPORT.lines) {
      if (row.parentXmlid !== null) expect(lineByXmlid.has(row.parentXmlid)).toBe(true);
    }
    expect(ZA_TAX_REPORT.sequence).toBe(10);
    expect(ZA_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(ZA_TAX_REPORT.lines.map((row) => row.sequence)).toEqual(
      ZA_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('hierarchy levels follow the XML value and _compute_hierarchy_level', () => {
    expect(line('total_vat_payable').hierarchyLevel).toBe(0);
    expect(line('total_output_tax').hierarchyLevel).toBe(3);
    expect(line('total_input_tax').hierarchyLevel).toBe(3);
    expect(line('standard_rate_exclude_capital_goods_service').hierarchyLevel).toBe(5);
    expect(line('vat_on_accomodation_exceeding_28_days').hierarchyLevel).toBe(7);
    for (const row of ZA_TAX_REPORT.lines) {
      if (row.parentXmlid === null) continue;
      const parent = line(row.parentXmlid);
      expect(row.hierarchyLevel).toBe(
        parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2),
      );
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      ZA_TAX_REPORT.lines.flatMap((row) => (row.parentXmlid === null ? [] : [row.parentXmlid])),
    );
    for (const row of ZA_TAX_REPORT.lines) {
      const aggregates =
        row.aggregationFormula !== null ||
        row.expressions.some((expr) => expr.engine === 'aggregation' || expr.engine === 'external');
      expect(row.foldability).toBe(
        parents.has(row.xmlid)
          ? 'always_unfolded'
          : aggregates
            ? 'never_unfolded'
            : 'always_unfolded',
      );
    }
    expect(
      ZA_TAX_REPORT.lines
        .filter((row) => row.foldability === 'never_unfolded')
        .map((row) => row.xmlid),
    ).toEqual(['accomodation_exceeding_28_days_60_percent', 'accomodation_28_days']);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expression('vat_on_accomodation_exceeding_28_days_tag').formula).toBe(
      '-VAT on Accomodation exceeding 28 days',
    );
    expect(expression('second_hand_goods_export_tag').formula).toBe(
      '-[10] Change in use and export of second-hand goods',
    );
    expect(line('vat_on_accomodation_28_days').aggregationFormula).toBe(
      'SEC6.balance * 0.6 + SEC7.balance ',
    );
    expect(line('total_vat_payable').aggregationFormula).toBe('TotalA.balance - TotalB.balance');
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const row of expressions) {
      const normalized = row.formula.trim().replace(/\s+/g, ' ');
      expect(row.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(row.references.lineCodes).toEqual([]);
      expect(row.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((row) => row.references.tags));
    expect(tags.size).toBe(21);
    // Exactly the tags the tax bundle's repartition lines reference.
    const taxTags = new Set(
      ZA_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((row) => row.tagNames)),
    );
    expect([...tags].sort()).toEqual([...taxTags].sort());
  });

  test('aggregation formulas reference existing report line codes', () => {
    const codes = new Set<string>();
    for (const row of ZA_TAX_REPORT.lines) if (row.code !== null) codes.add(row.code);
    for (const row of ZA_TAX_REPORT.lines.filter(
      (candidate) => candidate.aggregationFormula !== null,
    )) {
      expect(row.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of row.references.lineCodes) expect(codes.has(code)).toBe(true);
      expect(row.references.tags).toEqual([]);
    }
    expect(line('total_output_tax').references.lineCodes).toEqual([
      'VAT4',
      'VAT4A',
      'SEC6',
      'SEC7',
      'VAT11',
      'VAT12',
    ]);
    expect(line('total_input_tax').references.lineCodes).toEqual([
      'VAT14',
      'VAT14A',
      'VAT15',
      'VAT15A',
      'VAT16',
      'VAT17',
      'VAT18',
    ]);
  });

  test('the header keeps the XML configuration', () => {
    expect(ZA_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.za',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(ZA_TAX_REPORT.name.en_US).toBe('Tax Report');
    expect(ZA_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_balance',
      sequence: 20,
      name: { en_US: 'Balance' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });
});

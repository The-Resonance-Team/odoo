import { describe, expect, test } from 'bun:test';

import {
  GA_TAX_REPORT,
  gaReportLineByCode,
  gaReportTagNames,
  gaTaxTagNames,
} from '@odoo/addon-l10n-ga';

const expressions = GA_TAX_REPORT.lines.flatMap((line) =>
  line.expressions.map((expression) => ({ line, expression })),
);

describe('Gabon VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('report header: GA country, generic tax report root, no auto sequence', () => {
    expect(GA_TAX_REPORT.xmlid).toBe('account_tax_report_ga');
    expect(GA_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr_FR: 'Déclaration TVA' });
    expect(GA_TAX_REPORT.countryRef).toBe('base.ga');
    expect(GA_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(GA_TAX_REPORT.allowForeignVat).toBe(true);
    expect(GA_TAX_REPORT.availabilityCondition).toBe('country');
    // No auto_sequence on the XML root: the Integer default applies.
    expect(GA_TAX_REPORT.sequence).toBe(0);
  });

  test('two columns: Base and Tax, monetary, default sequence', () => {
    expect(GA_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_ga_base',
        sequence: 0,
        name: { en_US: 'Base', fr_FR: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_ga_tax',
        sequence: 0,
        name: { en_US: 'Tax', fr_FR: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('78 lines and 75 expressions, every line code unique', () => {
    expect(GA_TAX_REPORT.lines).toHaveLength(78);
    expect(expressions).toHaveLength(75);
    const codes = GA_TAX_REPORT.lines.map((line) => line.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('two top-level lines, both pinned at hierarchy level 0', () => {
    const top = GA_TAX_REPORT.lines.filter((line) => line.parentXmlid === null);
    expect(top.map((line) => [line.code, line.hierarchyLevel])).toEqual([
      ['GA_VAT', 0],
      ['GA_CSS', 0],
    ]);
  });

  test('hierarchy levels follow the parent compute (0, 3, 5, 7, 9)', () => {
    expect([...new Set(GA_TAX_REPORT.lines.map((line) => line.hierarchyLevel))].sort()).toEqual([
      0, 3, 5, 7, 9,
    ]);
    const byXmlid = new Map(GA_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    for (const line of GA_TAX_REPORT.lines) {
      if (line.parentXmlid === null) continue;
      const parent = byXmlid.get(line.parentXmlid);
      expect(parent).toBeDefined();
      if (line.hierarchyLevel === 0) continue; // explicit XML value
      const expected = parent?.hierarchyLevel === 0 ? 3 : (parent?.hierarchyLevel ?? 0) + 2;
      expect(line.hierarchyLevel).toBe(expected);
    }
  });

  test('foldability: children always unfolded, aggregation/external never unfolded', () => {
    const parentIds = new Set(
      GA_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid ? [line.parentXmlid] : [])),
    );
    for (const line of GA_TAX_REPORT.lines) {
      if (parentIds.has(line.xmlid)) {
        expect(line.foldability).toBe('always_unfolded');
        continue;
      }
      const opaque = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      expect(line.foldability).toBe(opaque ? 'never_unfolded' : 'always_unfolded');
    }
    expect(GA_TAX_REPORT.lines.filter((line) => line.foldability === 'foldable')).toEqual([]);
  });

  test('every aggregation formula reads existing report line codes', () => {
    const codes = new Set(GA_TAX_REPORT.lines.map((line) => line.code));
    const aggregationCodes = new Set<string>();
    for (const { expression } of expressions) {
      if (expression.engine !== 'aggregation') continue;
      for (const code of expression.references.lineCodes) {
        expect(codes.has(code)).toBe(true);
        aggregationCodes.add(code);
      }
    }
    expect(aggregationCodes.size).toBe(54);
  });

  test('tax_tags formulas reference 38 tags: all 23 tax tags plus 15 report-only tags', () => {
    const referenced = new Set(gaReportTagNames());
    expect(referenced.size).toBe(38);
    const producedByTaxes = new Set(gaTaxTagNames('ga'));
    expect(producedByTaxes.size).toBe(23);
    for (const tag of producedByTaxes) expect(referenced.has(tag)).toBe(true);
    // Referenced by the report but created by no tax in l10n_ga (or anywhere
    // in odoo-old): they only exist if a deployment creates them by hand.
    expect([...referenced].filter((tag) => !producedByTaxes.has(tag)).sort()).toEqual([
      'GA_10a',
      'GA_10b',
      'GA_8a_10',
      'GA_8a_18',
      'GA_8a_5',
      'GA_8b_10',
      'GA_8b_18',
      'GA_8b_5',
      'GA_base_5a_10',
      'GA_base_5a_18',
      'GA_base_5a_5',
      'GA_css_state',
      'GA_tax_5a_10',
      'GA_tax_5a_18',
      'GA_tax_5a_5',
    ]);
  });

  test('engines: 47 tax_tags, 27 aggregation, 1 external', () => {
    const counts = new Map<string, number>();
    for (const { expression } of expressions) {
      counts.set(expression.engine, (counts.get(expression.engine) ?? 0) + 1);
    }
    expect(Object.fromEntries(counts)).toEqual({
      tax_tags: 47,
      aggregation: 27,
      external: 1,
    });
  });

  test('date scope, subformulas and carryover targets', () => {
    const previous = expressions.filter(
      ({ expression }) => expression.dateScope === 'previous_return_period',
    );
    expect(previous.map(({ expression }) => expression.xmlid)).toEqual([
      'account_tax_report_line_ga_report_credit_tax_carryover',
    ]);
    expect(previous[0]?.expression.formula).toBe('most_recent');

    const subformulas = expressions.filter(({ expression }) => expression.subformula !== null);
    expect(subformulas.map(({ line }) => line.code)).toEqual([
      'GA_NET_TO_PAY',
      'GA_CREDIT_TO_REPORT',
    ]);
    for (const { expression } of subformulas)
      expect(expression.subformula).toBe('if_above(XAF(0))');

    const carryovers = expressions.filter(({ expression }) => expression.carryoverTarget !== null);
    expect(
      carryovers.map(({ line, expression }) => [line.code, expression.carryoverTarget]),
    ).toEqual([['GA_CREDIT_TO_REPORT', 'GA_REPORT_CREDIT._applied_carryover_tax']]);
    expect(gaReportLineByCode('GA_CREDIT_TO_REPORT')).toBeDefined();
    expect(gaReportLineByCode('NOPE')).toBeUndefined();
  });
});

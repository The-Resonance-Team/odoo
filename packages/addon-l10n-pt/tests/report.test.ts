import { describe, expect, test } from 'bun:test';

import {
  PT_TAXES,
  PT_TAX_REPORT,
  ptAggregationLineCodes,
  ptReportExpressions,
  ptReportLines,
  ptTaxTagNames,
  type PtReportExpression,
  type PtReportLine,
} from '@odoo/addon-l10n-pt';

const line = (xmlid: string): PtReportLine => {
  const found = ptReportLines().find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing line ${xmlid}`);
  return found;
};

const expression = (xmlid: string): PtReportExpression => {
  const found = ptReportExpressions().find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('Portugal VAT report header (account_tax_report.xml)', () => {
  test('pins the account.report values', () => {
    expect(PT_TAX_REPORT.xmlid).toBe('tax_report_pt');
    expect(PT_TAX_REPORT.name).toEqual({
      en_US: 'Tax Report',
      pt_PT: 'Declaração Periódica de IVA',
    });
    expect(PT_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(PT_TAX_REPORT.countryXmlid).toBe('base.pt');
    expect(PT_TAX_REPORT.allowForeignVat).toBe(true);
    expect(PT_TAX_REPORT.availabilityCondition).toBe('country');
    expect(PT_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        name: { en_US: 'Balance', pt_PT: 'Balanço' },
        expressionLabel: 'balance',
      },
    ]);
  });

  test('has five top-level lines, each at hierarchy level 0', () => {
    expect(PT_TAX_REPORT.lines.map((row) => row.xmlid)).toEqual([
      'trp_base',
      'trp_tax_favor_company',
      'trp_tax_favor_state',
      'trp_totais',
      'trp_quadro_06A',
    ]);
    expect(
      ptReportLines()
        .filter((row) => row.hierarchyLevel !== null)
        .map((row) => row.xmlid),
    ).toEqual([
      'trp_base',
      'trp_tax_favor_company',
      'trp_tax_favor_state',
      'trp_totais',
      'trp_quadro_06A',
    ]);
    expect(PT_TAX_REPORT.lines.map((row) => row.children.length)).toEqual([5, 6, 8, 2, 5]);
  });
});

describe('Portugal VAT report structure counts', () => {
  test('pins lines, expressions and engines', () => {
    expect(ptReportLines()).toHaveLength(57);
    expect(ptReportExpressions()).toHaveLength(41);
    expect(ptReportExpressions().filter((row) => row.engine === 'tax_tags')).toHaveLength(39);
    expect(ptReportExpressions().filter((row) => row.engine === 'aggregation')).toHaveLength(2);
    expect(ptReportExpressions().filter((row) => row.subformula !== null)).toHaveLength(2);
    expect(ptReportLines().filter((row) => row.aggregationFormula !== null)).toHaveLength(6);
    const codes = ptReportLines().flatMap((row) => (row.code === null ? [] : [row.code]));
    expect(codes).toHaveLength(43);
    expect(new Set(codes).size).toBe(43);
  });

  test('every aggregation formula term resolves to a line code', () => {
    const codes = new Set(ptReportLines().flatMap((row) => (row.code === null ? [] : [row.code])));
    const referenced = ptAggregationLineCodes();
    expect(referenced).toHaveLength(41);
    for (const code of referenced) expect(codes.has(code)).toBe(true);
  });
});

describe('Portugal VAT report rows', () => {
  test('a tax_tags line keeps its verbatim formula', () => {
    expect(line('trp_base_3')).toEqual({
      xmlid: 'trp_base_3',
      name: { en_US: '[3] Normal rate', pt_PT: '[3] Taxa normal' },
      code: 'trp_base_3',
      hierarchyLevel: null,
      aggregationFormula: null,
      expressions: [
        {
          xmlid: 'trp_base_3_tag',
          label: 'balance',
          engine: 'tax_tags',
          formula: '-trp_base_3',
          subformula: null,
        },
      ],
      children: [],
    });
    expect(expression('trp_tax_favor_state_19_tag').formula).toBe('trp_tax_favor_state_19');
  });

  test('an aggregation line references its child code', () => {
    const row = line('trp_tax_favor_state_11');
    expect(row.aggregationFormula).toBe('trp_tax_favor_state_13.balance');
    expect(row.children.map((child) => child.xmlid)).toEqual(['trp_tax_favor_state_13']);
  });

  test('the two conditional aggregation expressions keep if_above(EUR(0))', () => {
    expect(expression('trp_tax_favor_state_total_93_formula')).toEqual({
      xmlid: 'trp_tax_favor_state_total_93_formula',
      label: 'balance',
      engine: 'aggregation',
      formula: 'trp_tax_favor_state_total_92.balance - trp_tax_favor_company_total_91.balance',
      subformula: 'if_above(EUR(0))',
    });
    expect(expression('trp_tax_favor_state_total_94_formula').formula).toBe(
      'trp_tax_favor_company_total_91.balance - trp_tax_favor_state_total_92.balance',
    );
  });
});

describe('Portugal VAT report tax tags', () => {
  test('collects the 39 distinct tag names in reference order', () => {
    const names = ptTaxTagNames();
    expect(names).toHaveLength(39);
    expect(new Set(names).size).toBe(39);
    expect(names[0]).toBe('trp_base_1');
    expect(names).toContain('trp_tax_favor_state_100');
  });

  test('every tag the tax template uses is read by the report', () => {
    const bundleTags = new Set(
      PT_TAXES.flatMap((row) =>
        row.repartitionLines.flatMap((repartition) => repartition.tagNames),
      ),
    );
    const reportTags = new Set(ptTaxTagNames());
    expect(bundleTags.size).toBe(16);
    for (const tag of bundleTags) expect(reportTags.has(tag)).toBe(true);
  });
});

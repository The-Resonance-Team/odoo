import { describe, expect, test } from 'bun:test';

import {
  TW_TAG_NAMES,
  TW_TAX_REPORTS,
  twAccountCodeTerms,
  twAggregationTermDetails,
  twAllReportReferences,
  twReportReferences,
  twTaxTagName,
  twUnmatchedTaxTags,
  TwDataError,
} from '@odoo/addon-l10n-tw';

describe('TW report reference helpers', () => {
  test('tax tag names keep everything but a leading minus', () => {
    expect(twTaxTagName('-T VAT 1')).toBe('T VAT 1');
    expect(twTaxTagName('--T VAT 1')).toBe('T VAT 1');
    expect(twTaxTagName(' P VAT EX 73')).toBe(' P VAT EX 73');
    expect(twTaxTagName('T VAT 2')).toBe('T VAT 2');
  });

  test('aggregation terms follow _get_aggregation_terms_details', () => {
    expect(twAggregationTermDetails('A.balance + B.other + A.extra')).toEqual([
      { lineCode: 'A', expressionLabels: ['balance', 'extra'] },
      { lineCode: 'B', expressionLabels: ['other'] },
    ]);
    expect(twAggregationTermDetails('(TW_401_23.balance * 0.05) + TW_401_47.tax')).toEqual([
      { lineCode: 'TW_401_23', expressionLabels: ['balance'] },
      { lineCode: 'TW_401_47', expressionLabels: ['tax'] },
    ]);
    expect(twAggregationTermDetails('A.balance', 'if_other_expr_above(B.tax, C.balance)')).toEqual([
      { lineCode: 'A', expressionLabels: ['balance'] },
      { lineCode: 'B', expressionLabels: ['tax'] },
    ]);
  });

  test('an aggregation term with no expression label fails closed', () => {
    try {
      twAggregationTermDetails('TW_401_21');
      throw new Error('expected the parser to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TwDataError);
      expect((error as TwDataError).code).toBe('invalid_report_formula');
    }
  });

  test('account code terms follow ACCOUNT_CODES_ENGINE_TERM_REGEX', () => {
    expect(twAccountCodeTerms('1486')).toEqual([
      { sign: '', prefix: '1486', excludedPrefixes: [], balanceCharacter: '' },
    ]);
    expect(twAccountCodeTerms('+1100-2200D')).toEqual([
      { sign: '+', prefix: '1100', excludedPrefixes: [], balanceCharacter: '' },
      { sign: '-', prefix: '2200', excludedPrefixes: [], balanceCharacter: 'D' },
    ]);
    expect(twAccountCodeTerms('1100(200,300)C')).toEqual([
      { sign: '', prefix: '1100', excludedPrefixes: ['200', '300'], balanceCharacter: 'C' },
    ]);
    // Odoo's alternation tries the plain prefix first: 'tag' plus excluded '11'.
    expect(twAccountCodeTerms('tag(11)')).toEqual([
      { sign: '', prefix: 'tag', excludedPrefixes: ['11'], balanceCharacter: '' },
    ]);
    expect(twAccountCodeTerms('tag(11.2)')).toEqual([
      { sign: '', prefix: 'tag(11.2)', excludedPrefixes: [], balanceCharacter: '' },
    ]);
  });

  test('an empty account code prefix fails closed', () => {
    expect(() => twAccountCodeTerms('+')).toThrow(TwDataError);
  });

  test('pins what the 401 report reads', () => {
    const report = TW_TAX_REPORTS.find((row) => row.xmlid === 'l10n_tw_tax_report_401');
    if (!report) throw new Error('missing 401');
    const references = twReportReferences(report);
    expect(references.accountCodes).toEqual(['1486']);
    expect(references.taxTags).toContain('T VAT 1');
    expect(references.taxTags).toContain(' P VAT EX 73');
    expect(references.lineCodes).toContain('TW_401_21');
    expect(references.lineCodes).toContain('TW_401_112');
  });

  test('all aggregation references resolve inside their own report', () => {
    for (const report of TW_TAX_REPORTS) {
      const codes = new Set(report.lines.map((line) => line.code));
      for (const line of report.lines) {
        for (const expression of line.expressions) {
          if (expression.engine !== 'aggregation') continue;
          for (const term of twAggregationTermDetails(expression.formula, expression.subformula)) {
            expect(codes.has(term.lineCode)).toBe(true);
          }
        }
      }
    }
  });

  test('pins the report tag references no TW tax produces', () => {
    // Odoo ships these formulas without a matching tax tag; " P VAT EX 73"
    // exists only with its leading space, so the space-less formula misses it.
    expect(twUnmatchedTaxTags().map((row) => [row.reportXmlid.slice(-3), row.tagName])).toEqual([
      ['401', 'NI VAT 15'],
      ['401', 'P VAT EX 73'],
      ['401', 'P VAT EX 74'],
      ['403', 'T VAT 6'],
      ['403', 'NI VAT 15'],
      ['403', 'T VAT LD 26'],
      ['403', 'P VAT EX 73'],
      ['403', 'P VAT EX 74'],
    ]);
    // 44 + 62 + 20 tax_tags expressions, all unmatched when no tag exists.
    expect(twUnmatchedTaxTags(TW_TAX_REPORTS, [])).toHaveLength(126);
  });

  test('pins the merged reference surface', () => {
    const all = twAllReportReferences();
    expect(all.taxTags).toHaveLength(71);
    expect(all.lineCodes).toHaveLength(107);
    expect(all.accountCodes).toEqual(['1486']);
    expect(TW_TAG_NAMES).toHaveLength(68);
  });
});

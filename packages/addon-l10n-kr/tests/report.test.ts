import { describe, expect, test } from 'bun:test';

import {
  formatKrDomainLiteral,
  KR_GENERAL_VAT_REPORT,
  KR_SIMPLIFIED_VAT_REPORT,
  KR_TAX_REPORTS,
  krAggregationTerms,
  krDomainFilterValues,
  krExternalFormula,
  krIssuanceTagDomain,
  krReportExpressions,
  krTaxTagFormula,
  parseKrDomainLiteral,
} from '@odoo/addon-l10n-kr';

const allExpressions = KR_TAX_REPORTS.flatMap(krReportExpressions);

describe('KR VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('two reports with the audited record counts', () => {
    expect(KR_TAX_REPORTS).toHaveLength(2);
    expect(KR_GENERAL_VAT_REPORT.columns).toHaveLength(3);
    expect(KR_GENERAL_VAT_REPORT.lines).toHaveLength(118);
    expect(krReportExpressions(KR_GENERAL_VAT_REPORT)).toHaveLength(195);
    expect(KR_SIMPLIFIED_VAT_REPORT.columns).toHaveLength(4);
    expect(KR_SIMPLIFIED_VAT_REPORT.lines).toHaveLength(105);
    expect(krReportExpressions(KR_SIMPLIFIED_VAT_REPORT)).toHaveLength(154);
    expect(allExpressions).toHaveLength(349);
  });

  test('the report headers carry the country, root report and filters', () => {
    expect(KR_GENERAL_VAT_REPORT.name).toEqual({
      en_US: 'VAT Report - General Taxpayer (Jan 2026 Rev.)',
      ko_KR: '일반과세자 부가가치세 신고서 (2026년 1월 개정안)',
    });
    expect(KR_GENERAL_VAT_REPORT.countryRef).toBe('base.kr');
    expect(KR_GENERAL_VAT_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(KR_GENERAL_VAT_REPORT.filterMultiCompany).toBe('tax_units');
    expect(KR_GENERAL_VAT_REPORT.allowForeignVat).toBe(true);
    expect(KR_GENERAL_VAT_REPORT.defaultOpeningDateFilter).toBe('previous_return_period');
    expect(KR_GENERAL_VAT_REPORT.onlyTaxExigible).toBe(true);
    expect(KR_GENERAL_VAT_REPORT.activeFallback).toBeNull();
    expect(KR_SIMPLIFIED_VAT_REPORT.activeFallback).toBe(false);
  });

  test('auto_sequence: report explicit, then one shared counter for columns and lines', () => {
    expect(KR_GENERAL_VAT_REPORT.sequence).toBe(5);
    expect(KR_GENERAL_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([10, 20, 30]);
    expect(KR_GENERAL_VAT_REPORT.lines.slice(0, 3).map((line) => line.sequence)).toEqual([
      40, 50, 60,
    ]);
    expect(KR_SIMPLIFIED_VAT_REPORT.sequence).toBe(10);
    expect(KR_SIMPLIFIED_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([
      10, 20, 30, 40,
    ]);
    expect(KR_SIMPLIFIED_VAT_REPORT.lines[0]?.sequence).toBe(50);
  });

  test('the columns default figure_type to monetary', () => {
    expect(KR_GENERAL_VAT_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'balance',
      'rate',
      'tax',
    ]);
    expect(KR_GENERAL_VAT_REPORT.columns.map((column) => column.figureType)).toEqual([
      'monetary',
      'string',
      'monetary',
    ]);
  });

  test('engines total 58 domain, 88 aggregation, 127 external, 4 tax_tags, 72 text', () => {
    const count = (engine: string) =>
      allExpressions.filter((expression) => expression.engine === engine).length;
    expect(count('domain')).toBe(58);
    expect(count('aggregation')).toBe(88);
    expect(count('external')).toBe(127);
    expect(count('tax_tags')).toBe(4);
    expect(count('text')).toBe(72);
  });

  test('foldability follows _compute_foldability', () => {
    const byCode = (report: typeof KR_GENERAL_VAT_REPORT, code: string) =>
      report.lines.find((line) => line.code === code)!;
    expect(byCode(KR_GENERAL_VAT_REPORT, 'KR_OTVTTII').foldability).toBe('always_unfolded');
    expect(byCode(KR_GENERAL_VAT_REPORT, 'KR_OTT').foldability).toBe('never_unfolded');
    expect(byCode(KR_GENERAL_VAT_REPORT, 'KR_OTUR').foldability).toBe('never_unfolded');
    expect(byCode(KR_GENERAL_VAT_REPORT, 'KR_OTBD').foldability).toBe('never_unfolded');
    expect(
      KR_TAX_REPORTS.flatMap((report) => report.lines).filter(
        (line) => line.foldability === 'never_unfolded',
      ),
    ).toHaveLength(138);
  });

  test('every domain formula round-trips through the literal parser and formatter', () => {
    const domains = allExpressions.filter((expression) => expression.engine === 'domain');
    for (const expression of domains) {
      const reparsed = parseKrDomainLiteral(formatKrDomainLiteral(expression.domain));
      expect(reparsed).toEqual(expression.domain);
      for (const filter of expression.domain) {
        expect(['move_id.l10n_kr_issuance_type', 'tax_tag_ids']).toContain(filter.field);
        expect(krDomainFilterValues(filter).length).toBeGreaterThan(0);
      }
    }
  });

  test('the issuance/tag domain builder reproduces report boxes', () => {
    const box = allExpressions.find(
      (expression) => expression.xmlid === 'l10n_kr_general_tp_vat_otvttii_balance',
    )!;
    expect(box.domain).toEqual(krIssuanceTagDomain(['tax_invoice'], ['[매출] 공급가액 - 10%']));
    const cardCash = allExpressions.find(
      (expression) => expression.xmlid === 'l10n_kr_general_tp_vat_otvtc_balance',
    )!;
    expect(cardCash.domain).toEqual(
      krIssuanceTagDomain(['card_payment', 'cash_receipt'], ['[매출] 공급가액 - 10%']),
    );
    const tagsOnly = allExpressions.find(
      (expression) => expression.xmlid === 'l10n_kr_general_tp_vat_dit_balance',
    )!;
    expect(tagsOnly.domain).toEqual(
      krIssuanceTagDomain([], ['[매입] 공급가액 - 의제', '[매입] 세액 - 의제']),
    );
    // Every issuance value of the move selection appears somewhere in a box.
    const used = new Set(
      allExpressions
        .flatMap((expression) => expression.domain)
        .filter((filter) => filter.field === 'move_id.l10n_kr_issuance_type')
        .flatMap(krDomainFilterValues),
    );
    expect([...used].sort()).toEqual([
      'card_payment',
      'cash_receipt',
      'other',
      'purchaser_tax_invoice',
      'tax_exempt_invoice',
      'tax_invoice',
    ]);
  });

  test('aggregation terms resolve to existing lines and labels', () => {
    for (const report of KR_TAX_REPORTS) {
      const lines = new Map(report.lines.map((line) => [line.code, line]));
      for (const expression of krReportExpressions(report)) {
        for (const term of expression.aggregationTerms) {
          const line = lines.get(term.lineCode);
          expect(line).toBeDefined();
          expect(line!.expressions.map((expr) => expr.label)).toContain(term.expressionLabel);
        }
      }
    }
    expect(
      allExpressions.reduce((total, expression) => total + expression.aggregationTerms.length, 0),
    ).toBe(277);
  });

  test('tax_tags formulas name KR tags and keep their sign', () => {
    const taxTagExpressions = allExpressions.filter(
      (expression) => expression.engine === 'tax_tags',
    );
    expect(taxTagExpressions.map((expression) => expression.taxTag)).toEqual([
      { name: '[매입] 세액 - 의제', negated: false },
      { name: '[매입] 세액 - 재활용', negated: false },
      { name: '[매출] 공급가액 - 면세', negated: true },
      { name: '[매출] 공급가액 - 면세', negated: true },
    ]);
  });

  test('external formulas are editable inputs rounded to zero decimals', () => {
    const externals = allExpressions.filter((expression) => expression.engine === 'external');
    expect(externals).toHaveLength(127);
    for (const expression of externals) {
      expect(expression.formula).toBe('sum');
      expect(expression.external).toEqual({ editable: true, rounding: 0 });
    }
  });

  test('text formulas keep the printed rate and Korean markers', () => {
    const texts = new Set(
      allExpressions
        .filter((expression) => expression.engine === 'text')
        .map((expression) => expression.formula),
    );
    expect(texts.has('10/100')).toBe(true);
    expect(texts.has('0/100')).toBe(true);
    expect(texts.has('(가)')).toBe(true);
  });
});

describe('formula parsers', () => {
  test('domain literal: scalar, tuple, escapes and trailing input', () => {
    expect(
      parseKrDomainLiteral(
        "[('move_id.l10n_kr_issuance_type', 'in', ('card_payment', 'cash_receipt')), ('tax_tag_ids', 'in', '[매출] 공급가액 - 10%')]",
      ),
    ).toEqual([
      {
        field: 'move_id.l10n_kr_issuance_type',
        operator: 'in',
        value: ['card_payment', 'cash_receipt'],
      },
      { field: 'tax_tag_ids', operator: 'in', value: '[매출] 공급가액 - 10%' },
    ]);
    expect(parseKrDomainLiteral('[]')).toEqual([]);
    expect(parseKrDomainLiteral("[('a', '=', 'it\\'s')]")).toEqual([
      { field: 'a', operator: '=', value: "it's" },
    ]);
    expect(() => parseKrDomainLiteral("[('a', '=', 'b')] trailing")).toThrow(/trailing input/);
    expect(() => parseKrDomainLiteral("[('a', '=', 'b'")).toThrow();
  });

  test('aggregation: coefficients, signs, duplicates and reject bad terms', () => {
    expect(krAggregationTerms('A.balance + B.tax - A.balance')).toEqual([
      { lineCode: 'A', expressionLabel: 'balance' },
      { lineCode: 'B', expressionLabel: 'tax' },
    ]);
    expect(krAggregationTerms('KR_STICRA.balance * 0.005')).toEqual([
      { lineCode: 'KR_STICRA', expressionLabel: 'balance' },
    ]);
    expect(krAggregationTerms('(A.balance + B.balance) / 2')).toEqual([
      { lineCode: 'A', expressionLabel: 'balance' },
      { lineCode: 'B', expressionLabel: 'balance' },
    ]);
    expect(() => krAggregationTerms('A')).toThrow(/bad term/);
  });

  test('tax_tags: leading minus is the sign', () => {
    expect(krTaxTagFormula('[매출] 세액')).toEqual({ name: '[매출] 세액', negated: false });
    expect(krTaxTagFormula('-[매출] 공급가액 - 면세')).toEqual({
      name: '[매출] 공급가액 - 면세',
      negated: true,
    });
  });

  test('external subformula options', () => {
    expect(krExternalFormula('editable;rounding=0')).toEqual({ editable: true, rounding: 0 });
    expect(krExternalFormula('editable')).toEqual({ editable: true, rounding: null });
    expect(krExternalFormula('sum')).toEqual({ editable: false, rounding: null });
    expect(krExternalFormula(null)).toEqual({ editable: false, rounding: null });
    expect(() => krExternalFormula('editable;rounding=x')).toThrow(/bad rounding/);
  });
});

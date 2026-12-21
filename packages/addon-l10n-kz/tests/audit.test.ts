import { describe, expect, test } from 'bun:test';

import { KZ_TAG_NAMES, KZ_TAX_REPORT, auditKzReport, type KzTaxReport } from '@odoo/addon-l10n-kz';

describe('auditKzReport', () => {
  test('the shipped report resolves every tag and aggregation reference', () => {
    const audit = auditKzReport();
    expect(audit.taxTagReferences).toHaveLength(15);
    expect(audit.aggregationCodes).toHaveLength(26);
    expect(audit.unresolvedTaxTags).toEqual([]);
    expect(audit.unusedTaxTags).toEqual([]);
    expect(audit.unresolvedAggregationCodes).toEqual([]);
    expect(audit.duplicateLineXmlids).toEqual([]);
    expect(audit.duplicateLineCodes).toEqual([]);
  });

  test('reports the repeated expression xmlid of the source', () => {
    expect(auditKzReport().duplicateExpressionXmlids).toEqual([
      'l10n_kz_tr_expression_300_00_025_1_tax',
    ]);
  });

  test('an empty tag list leaves every report tag unresolved', () => {
    const audit = auditKzReport(KZ_TAX_REPORT, []);
    expect(audit.unresolvedTaxTags).toHaveLength(15);
    expect(audit.unusedTaxTags).toEqual([]);
  });

  test('an extra tag name is reported unused', () => {
    expect(auditKzReport(KZ_TAX_REPORT, [...KZ_TAG_NAMES, 'EXTRA']).unusedTaxTags).toEqual([
      'EXTRA',
    ]);
  });

  test('detects unresolved references and duplicate identity in a synthetic report', () => {
    const first = KZ_TAX_REPORT.lines.find((line) => line.expressions.length > 0);
    if (!first) throw new Error('empty report');
    const expression = first.expressions[0];
    if (!expression) throw new Error('empty line');
    const synthetic: KzTaxReport = {
      ...KZ_TAX_REPORT,
      lines: [
        {
          ...first,
          xmlid: 'line_a',
          code: 'SAME',
          expressions: [
            {
              ...expression,
              xmlid: 'expr_a',
              references: { tags: ['missing tag'], lineCodes: ['NO_SUCH_LINE'], accountCodes: [] },
            },
          ],
        },
        {
          ...first,
          xmlid: 'line_b',
          code: 'SAME',
          expressions: [
            {
              ...expression,
              xmlid: 'expr_a',
              references: { tags: [], lineCodes: [], accountCodes: [] },
            },
          ],
        },
      ],
    };
    const audit = auditKzReport(synthetic);
    expect(audit.unresolvedTaxTags).toEqual(['missing tag']);
    expect(audit.unresolvedAggregationCodes).toEqual(['NO_SUCH_LINE']);
    expect(audit.duplicateLineXmlids).toEqual([]);
    expect(audit.duplicateLineCodes).toEqual(['SAME']);
    expect(audit.duplicateExpressionXmlids).toEqual(['expr_a']);
  });
});

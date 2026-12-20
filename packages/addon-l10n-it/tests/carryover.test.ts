import { describe, expect, test } from 'bun:test';

import {
  IT_MONTHLY_VAT_REPORT,
  IT_VP9_APPLIED_CARRYOVER_XMLID,
  itCarryoverTargetExpression,
  reportExpressions,
  xmlTextField,
} from '@odoo/addon-l10n-it';

describe('itCarryoverTargetExpression (l10n_it account_report.py:10-19)', () => {
  const vp8Target = 'VP8._applied_carryover_credit';

  test('VP14 in December redirects a VP8 target to the VP9 applied carryover', () => {
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-12-31',
        carryoverTarget: vp8Target,
      }),
    ).toBe(IT_VP9_APPLIED_CARRYOVER_XMLID);
    expect(IT_VP9_APPLIED_CARRYOVER_XMLID).toBe('tax_monthly_report_line_vp9_applied_carryover');
  });

  test('outside December there is no override', () => {
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-11-30',
        carryoverTarget: vp8Target,
      }),
    ).toBeNull();
  });

  test('only VP14 and a VP8 target are redirected', () => {
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP13',
        dateTo: '2025-12-31',
        carryoverTarget: vp8Target,
      }),
    ).toBeNull();
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-12-31',
        carryoverTarget: 'VP7._applied_carryover_debit',
      }),
    ).toBeNull();
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-12-31',
        carryoverTarget: null,
      }),
    ).toBeNull();
  });

  test('parses a date like fields.Date.from_string and rejects an invalid one', () => {
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2024-12-31 23:59:59',
        carryoverTarget: vp8Target,
      }),
    ).toBe(IT_VP9_APPLIED_CARRYOVER_XMLID);
    expect(() =>
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-13-01',
        carryoverTarget: vp8Target,
      }),
    ).toThrow('invalid date');
    expect(() =>
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-02-29',
        carryoverTarget: vp8Target,
      }),
    ).toThrow('invalid date');
  });

  test('the monthly report carries both the VP8 target and the VP9 redirect', () => {
    const expressions = reportExpressions(IT_MONTHLY_VAT_REPORT);
    const carryover = expressions.find(
      (expression) => expression.xmlid === 'tax_monthly_report_line_vp14_vp14b_carryover',
    );
    expect(xmlTextField(carryover!, 'carryover_target')).toBe(vp8Target);
    expect(
      expressions.some((expression) => expression.xmlid === IT_VP9_APPLIED_CARRYOVER_XMLID),
    ).toBe(true);
    expect(
      itCarryoverTargetExpression({
        lineCode: 'VP14',
        dateTo: '2025-12-31',
        carryoverTarget: xmlTextField(carryover!, 'carryover_target'),
      }),
    ).toBe(IT_VP9_APPLIED_CARRYOVER_XMLID);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  KM_TAXES,
  KM_TAX_REPORT,
  aggregationLineCodes,
  aggregationTerms,
  computeFoldability,
  computeHierarchyLevel,
  missingTaxTagNames,
  taxTagName,
  taxTagNames,
  type KmReportExpression,
  type KmReportLine,
  type KmTax,
} from '@odoo/addon-l10n-km';

const lineByCode = (code: string): KmReportLine =>
  KM_TAX_REPORT.lines.find((line) => line.code === code)!;
const expression = (lineCode: string, label: string): KmReportExpression =>
  lineByCode(lineCode).expressions.find((expr) => expr.label === label)!;

describe('VAT report structure (account_tax_report_data.xml)', () => {
  test('pins the report header', () => {
    expect({
      xmlid: KM_TAX_REPORT.xmlid,
      name: KM_TAX_REPORT.name,
      rootReportRef: KM_TAX_REPORT.rootReportRef,
      countryRef: KM_TAX_REPORT.countryRef,
      allowForeignVat: KM_TAX_REPORT.allowForeignVat,
      availabilityCondition: KM_TAX_REPORT.availabilityCondition,
      sequence: KM_TAX_REPORT.sequence,
    }).toEqual({
      xmlid: 'account_tax_report_km',
      name: { en_US: 'VAT Report', fr: 'Déclaration TVA' },
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.km',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: null,
    });
  });

  test('pins the two columns', () => {
    expect(KM_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_km_balance',
        name: { en_US: 'Base', fr: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
        sequence: null,
      },
      {
        xmlid: 'account_tax_report_km_tax',
        name: { en_US: 'Tax', fr: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
        sequence: null,
      },
    ]);
  });

  test('pins the line order, codes and hierarchy', () => {
    expect(KM_TAX_REPORT.lines.map((line) => line.code)).toEqual([
      'KM_OPERATIONS',
      'KM_25',
      'KM_10',
      'KM_7_5',
      'KM_5',
      'KM_3',
      'KM_EXEMPT',
      'KM_EXPORT',
      'KM_PREPAYMENTS',
      'KM_CREDIT_REPORTED',
      'KM_DUE',
      'KM_TO_REPORT',
    ]);
    expect(KM_TAX_REPORT.lines.map((line) => line.hierarchyLevel)).toEqual([
      1, 3, 3, 3, 3, 3, 3, 3, 1, 1, 1, 1,
    ]);
    expect(lineByCode('KM_25').parentXmlid).toBe('account_tax_report_line_km_operations');
    expect(lineByCode('KM_OPERATIONS').parentXmlid).toBeNull();
    // The XML root has no auto_sequence, so no record gets a sequence.
    expect(KM_TAX_REPORT.lines.every((line) => line.sequence === null)).toBe(true);
  });

  test('pins foldability per line from _compute_foldability', () => {
    expect(KM_TAX_REPORT.lines.map((line) => [line.code, line.foldability])).toEqual([
      ['KM_OPERATIONS', 'always_unfolded'],
      ['KM_25', 'always_unfolded'],
      ['KM_10', 'always_unfolded'],
      ['KM_7_5', 'always_unfolded'],
      ['KM_5', 'always_unfolded'],
      ['KM_3', 'always_unfolded'],
      ['KM_EXEMPT', 'always_unfolded'],
      ['KM_EXPORT', 'always_unfolded'],
      ['KM_PREPAYMENTS', 'always_unfolded'],
      ['KM_CREDIT_REPORTED', 'never_unfolded'],
      ['KM_DUE', 'never_unfolded'],
      ['KM_TO_REPORT', 'never_unfolded'],
    ]);
  });

  test('pins the operations aggregation and the rate tag expressions', () => {
    expect(expression('KM_OPERATIONS', 'base').formula).toBe(
      'KM_25.base + KM_10.base + KM_7_5.base + KM_5.base + KM_3.base + KM_EXEMPT.base + KM_EXPORT.base',
    );
    expect(expression('KM_OPERATIONS', 'tax').formula).toBe(
      'KM_25.tax + KM_10.tax + KM_7_5.tax + KM_5.tax + KM_3.tax',
    );
    expect(expression('KM_25', 'base').formula).toBe('-base_25');
    expect(expression('KM_25', 'tax').formula).toBe('-tax_25');
    expect(expression('KM_EXEMPT', 'base').formula).toBe('-km_exempt');
    expect(expression('KM_EXPORT', 'base').formula).toBe('-km_export');
    expect(expression('KM_PREPAYMENTS', 'tax').formula).toBe('km_prepayments');
  });

  test('pins the carryover chain of the due lines', () => {
    expect(expression('KM_CREDIT_REPORTED', 'tax')).toEqual({
      xmlid: 'account_tax_report_line_km_credit_reported_tax',
      label: 'tax',
      engine: 'aggregation',
      formula: 'KM_CREDIT_REPORTED._applied_carryover_tax',
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
    });
    expect(expression('KM_CREDIT_REPORTED', '_applied_carryover_tax')).toEqual({
      xmlid: 'account_tax_report_line_km_credit_reported_tax_carryover',
      label: '_applied_carryover_tax',
      engine: 'external',
      formula: 'most_recent',
      subformula: null,
      dateScope: 'previous_return_period',
      carryoverTarget: null,
    });
    expect(expression('KM_DUE', 'tax')).toEqual({
      xmlid: 'account_tax_report_line_km_due_tax',
      label: 'tax',
      engine: 'aggregation',
      formula: 'KM_OPERATIONS.tax - KM_PREPAYMENTS.tax - KM_CREDIT_REPORTED.tax',
      subformula: 'if_above(KMF(0))',
      dateScope: 'strict_range',
      carryoverTarget: null,
    });
    expect(expression('KM_TO_REPORT', 'tax').subformula).toBe('if_above(KMF(0))');
    expect(expression('KM_TO_REPORT', '_carryover_tax').carryoverTarget).toBe(
      'KM_CREDIT_REPORTED._applied_carryover_tax',
    );
  });

  test('counts every XML record', () => {
    const expressions = KM_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(KM_TAX_REPORT.columns).toHaveLength(2);
    expect(KM_TAX_REPORT.lines).toHaveLength(12);
    expect(expressions).toHaveLength(20);
    expect(new Set(KM_TAX_REPORT.lines.map((line) => line.code)).size).toBe(12);
    expect(new Set(expressions.map((expr) => expr.xmlid)).size).toBe(20);
  });
});

describe('tax_tags and aggregation references', () => {
  test('taxTagName is Python lstrip("-")', () => {
    expect(taxTagName('-base_25')).toBe('base_25');
    expect(taxTagName('--tax_25')).toBe('tax_25');
    expect(taxTagName('km_exempt')).toBe('km_exempt');
    expect(taxTagName('+base_25')).toBe('+base_25');
    expect(taxTagName(' base_25')).toBe(' base_25');
  });

  test('the report declares the thirteen tax tags the taxes use', () => {
    expect(taxTagNames(KM_TAX_REPORT)).toEqual([
      'base_25',
      'tax_25',
      'base_10',
      'tax_10',
      'base_7_5',
      'tax_7_5',
      'base_5',
      'tax_5',
      'base_3',
      'tax_3',
      'km_exempt',
      'km_export',
      'km_prepayments',
    ]);
  });

  test('the aggregation expressions read eleven report line codes', () => {
    expect(aggregationLineCodes(KM_TAX_REPORT)).toEqual([
      'KM_25',
      'KM_10',
      'KM_7_5',
      'KM_5',
      'KM_3',
      'KM_EXEMPT',
      'KM_EXPORT',
      'KM_CREDIT_REPORTED',
      'KM_OPERATIONS',
      'KM_PREPAYMENTS',
      'KM_TO_REPORT',
    ]);
  });

  test('aggregationTerms follows the Odoo docstring example', () => {
    expect(aggregationTerms('A.balance + B.balance + A.other')).toEqual([
      { lineCode: 'A', expressionLabel: 'balance' },
      { lineCode: 'B', expressionLabel: 'balance' },
      { lineCode: 'A', expressionLabel: 'other' },
    ]);
    expect(aggregationTerms(' - A . balance + (B.tax) ')).toEqual([
      { lineCode: 'A', expressionLabel: 'balance' },
      { lineCode: 'B', expressionLabel: 'tax' },
    ]);
    expect(aggregationTerms('12 + 3.5')).toEqual([]);
  });

  test('a tag missing from the report is reported', () => {
    const [first] = KM_TAXES;
    const unknown: KmTax = {
      ...first!,
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          accountXmlid: null,
          tagNames: ['not_declared'],
          factorPercent: 100,
          sequence: 1,
        },
      ],
    };
    expect(missingTaxTagNames([unknown], KM_TAX_REPORT)).toEqual(['not_declared']);
  });
});

describe('pure line computes', () => {
  test('computeFoldability ports _compute_foldability', () => {
    expect(computeFoldability([{ engine: 'aggregation' }], true)).toBe('always_unfolded');
    expect(computeFoldability([{ engine: 'tax_tags' }], false)).toBe('always_unfolded');
    expect(computeFoldability([{ engine: 'aggregation' }], false)).toBe('never_unfolded');
    expect(computeFoldability([{ engine: 'external' }], false)).toBe('never_unfolded');
    expect(computeFoldability([{ engine: 'tax_tags' }], false, true)).toBe('foldable');
    expect(computeFoldability([{ engine: 'aggregation' }], false, true)).toBe('never_unfolded');
  });

  test('computeHierarchyLevel ports _compute_hierarchy_level', () => {
    expect(computeHierarchyLevel(null)).toBe(1);
    expect(computeHierarchyLevel(0)).toBe(3);
    expect(computeHierarchyLevel(1)).toBe(3);
    expect(computeHierarchyLevel(3)).toBe(5);
  });
});

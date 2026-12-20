import { describe, expect, test } from 'bun:test';

import {
  FR_TAX_REPORT,
  FR_TAX_REPORT_BUNDLE,
  reportLineFoldability,
  reportLineHierarchyLevel,
} from '@odoo/addon-l10n-fr';

describe('report line rules', () => {
  test('hierarchy levels', () => {
    expect(reportLineHierarchyLevel({ parentLevel: null })).toBe(1);
    expect(reportLineHierarchyLevel({ parentLevel: 0 })).toBe(3);
    expect(reportLineHierarchyLevel({ parentLevel: 3 })).toBe(5);
    expect(reportLineHierarchyLevel({ parentLevel: 5 })).toBe(7);
    expect(reportLineHierarchyLevel({ parentLevel: 5, explicit: 0 })).toBe(0);
    expect(reportLineHierarchyLevel({ parentLevel: 5, explicit: 2 })).toBe(2);
  });

  test('foldability', () => {
    expect(reportLineFoldability({ hasChildren: true, engines: ['tax_tags'] })).toBe(
      'always_unfolded',
    );
    expect(reportLineFoldability({ hasChildren: false, engines: ['aggregation'] })).toBe(
      'never_unfolded',
    );
    expect(reportLineFoldability({ hasChildren: false, engines: ['external'] })).toBe(
      'never_unfolded',
    );
    expect(reportLineFoldability({ hasChildren: false, engines: ['tax_tags'] })).toBe(
      'always_unfolded',
    );
    expect(
      reportLineFoldability({ hasChildren: false, engines: ['tax_tags'], hasGroupby: true }),
    ).toBe('foldable');
    expect(
      reportLineFoldability({ hasChildren: false, engines: ['aggregation'], hasGroupby: true }),
    ).toBe('never_unfolded');
  });
});

describe('French tax report structure', () => {
  test('counts', () => {
    expect(FR_TAX_REPORT_BUNDLE.counts).toEqual({
      reports: 1,
      columns: 2,
      lines: 132,
      xmlExpressions: 347,
      aggregationFormulaShortcuts: 13,
      expressions: 351,
      taxTagsReferences: 99,
      aggregationLineReferences: 104,
    });
  });

  test('report header', () => {
    expect(FR_TAX_REPORT.xmlid).toBe('tax_report');
    expect(FR_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', fr_FR: 'Rapport de Taxes' });
    expect(FR_TAX_REPORT.countryRef).toBe('base.fr');
    expect(FR_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(FR_TAX_REPORT.sequence).toBe(10);
    expect(FR_TAX_REPORT.allowForeignVat).toBe(true);
    expect(FR_TAX_REPORT.availabilityCondition).toBe('country');
    expect(FR_TAX_REPORT.integerRounding).toBe('HALF-UP');
    expect(FR_TAX_REPORT.searchBar).toBe(false);
    expect(FR_TAX_REPORT.loadMoreLimit).toBe(500);
    expect(FR_TAX_REPORT.defaultOpeningDateFilter).toBe('previous_return_period');
    expect(FR_TAX_REPORT.filterMultiCompany).toBe('tax_units');
    expect(FR_TAX_REPORT.filterDateRange).toBe(true);
    expect(FR_TAX_REPORT.filterShowDraft).toBe(true);
    expect(FR_TAX_REPORT.filterUnreconciled).toBe(false);
    expect(FR_TAX_REPORT.filterUnfoldAll).toBe(false);
    expect(FR_TAX_REPORT.filterPeriodComparison).toBe(true);
    expect(FR_TAX_REPORT.filterGrowthComparison).toBe(true);
    expect(FR_TAX_REPORT.filterJournals).toBe(false);
    expect(FR_TAX_REPORT.filterPartner).toBe(false);
  });

  test('columns', () => {
    expect(FR_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', fr_FR: 'Solde' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
      {
        xmlid: 'tax_report_adjustment',
        sequence: 30,
        name: { en_US: 'Adjustment', fr_FR: 'Ajustement' },
        expressionLabel: 'adjustment',
        figureType: 'monetary',
      },
    ]);
  });

  test('lines keep identity, parents and computed levels', () => {
    const lines = FR_TAX_REPORT.lines;
    expect(lines).toHaveLength(132);
    expect(new Set(lines.map((line) => line.xmlid)).size).toBe(132);
    const codes = lines.map((line) => line.code).filter((code): code is string => code !== null);
    expect(codes).toHaveLength(114);
    expect(new Set(codes).size).toBe(114);
    const ids = new Set(lines.map((line) => line.xmlid));
    for (const line of lines) {
      if (line.parentXmlid) expect(ids.has(line.parentXmlid)).toBe(true);
    }
    const byId = (id: string) => lines.find((line) => line.xmlid === id);
    expect(byId('tax_report_montant_op_realisees')).toMatchObject({
      hierarchyLevel: 0,
      parentXmlid: null,
      sequence: 40,
    });
    expect(byId('tax_report_op_imposables_ht')).toMatchObject({
      hierarchyLevel: 3,
      parentXmlid: 'tax_report_montant_op_realisees',
      sequence: 50,
    });
    expect(byId('tax_report_A1')).toMatchObject({
      code: 'box_A1',
      hierarchyLevel: 5,
      parentXmlid: 'tax_report_op_imposables_ht',
      sequence: 60,
      foldability: 'always_unfolded',
    });
  });

  test('every line is unfolded in this report, as children dominate', () => {
    expect(FR_TAX_REPORT.lines.every((line) => line.foldability === 'always_unfolded')).toBe(true);
    expect(
      FR_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(0);
  });

  test('expressions: engines, origins and shortcut expressions', () => {
    const expressions = FR_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions).toHaveLength(351);
    expect(expressions.filter((e) => e.engine === 'aggregation')).toHaveLength(202);
    expect(expressions.filter((e) => e.engine === 'external')).toHaveLength(50);
    expect(expressions.filter((e) => e.engine === 'tax_tags')).toHaveLength(99);
    const shortcuts = expressions.filter((e) => e.origin === 'aggregation_formula');
    expect(shortcuts).toHaveLength(13);
    for (const shortcut of shortcuts) {
      expect(shortcut.xmlid).toBeNull();
      expect(shortcut.label).toBe('balance');
      expect(shortcut.engine).toBe('aggregation');
      expect(shortcut.subformula).toBeNull();
      expect(shortcut.dateScope).toBe('strict_range');
    }
  });

  test('A1 expressions and their references', () => {
    const a1 = FR_TAX_REPORT.lines.find((line) => line.xmlid === 'tax_report_A1');
    const byLabel = (label: string) => a1?.expressions.find((e) => e.label === label);
    expect(byLabel('balance_from_tags')).toMatchObject({
      xmlid: 'tax_report_A1_balance_from_tags',
      engine: 'tax_tags',
      formula: '-A1',
      references: { tags: ['A1'], lineCodes: [], accountCodes: [] },
    });
    expect(byLabel('balance')).toMatchObject({
      engine: 'aggregation',
      formula: 'box_A1.balance_rounded',
      subformula: 'if_other_expr_above(box_A1.balance_rounded, EUR(0))',
      references: { tags: [], lineCodes: ['box_A1'], accountCodes: [] },
    });
    expect(byLabel('adjustment')).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable;rounding=0',
    });
  });

  test('non-default scopes and the carryover target', () => {
    const expressions = FR_TAX_REPORT.lines.flatMap((line) => line.expressions);
    const nonStrict = expressions.filter((e) => e.dateScope !== 'strict_range');
    expect(nonStrict).toHaveLength(1);
    expect(nonStrict[0]).toMatchObject({
      xmlid: 'tax_report_22_applied_carryover',
      engine: 'external',
      dateScope: 'previous_return_period',
    });
    const carryovers = expressions.filter((e) => e.carryoverTarget !== null);
    expect(carryovers).toHaveLength(1);
    expect(carryovers[0]).toMatchObject({
      xmlid: 'tax_report_27_carryover',
      carryoverTarget: 'box_22._applied_carryover_balance',
    });
  });

  test('every referenced aggregation line code is a real line code', () => {
    const codes = new Set(
      FR_TAX_REPORT.lines.map((line) => line.code).filter((code): code is string => code !== null),
    );
    for (const line of FR_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
    }
  });
});

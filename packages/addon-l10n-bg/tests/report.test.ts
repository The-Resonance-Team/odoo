import { describe, expect, test } from 'bun:test';

import {
  BG_TAG_NAMES,
  BG_TAX_REPORT,
  bgReportExpressions,
  bgReportLineCodes,
  bgReportTagNames,
  computeFoldability,
  computeHierarchyLevel,
  type BgReportExpression,
} from '@odoo/addon-l10n-bg';

const expressions: readonly BgReportExpression[] = bgReportExpressions();
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): BgReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const line = (code: string) => {
  const found = BG_TAX_REPORT.lines.find((candidate) => candidate.code === code);
  if (!found) throw new Error(`missing line ${code}`);
  return found;
};

describe('BG tax report structure (l10n_bg data/tax_report.xml)', () => {
  test('pins the XML counts and engines', () => {
    expect(BG_TAX_REPORT.columns).toHaveLength(1);
    expect(BG_TAX_REPORT.lines).toHaveLength(40);
    expect(expressions).toHaveLength(32);
    const byEngine = (engine: string) => expressions.filter((row) => row.engine === engine);
    expect(byEngine('tax_tags')).toHaveLength(20);
    expect(byEngine('aggregation')).toHaveLength(5);
    expect(byEngine('account_codes')).toHaveLength(2);
    expect(byEngine('external')).toHaveLength(5);
  });

  test('the header keeps the XML configuration', () => {
    expect(BG_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_bg_tax_report',
      countryRef: 'base.bg',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(BG_TAX_REPORT.name).toEqual({ en_US: 'Tax report', bg_BG: 'Данъчен отчет' });
    expect(BG_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'l10n_bg_tax_report_balance',
      name: { en_US: 'Balance', bg_BG: 'Баланс' },
      expressionLabel: 'balance',
      figureType: 'monetary',
      sequence: 20,
    });
  });

  test('every line and expression is represented once, in auto_sequence order', () => {
    expect(new Set(BG_TAX_REPORT.lines.map((row) => row.xmlid)).size).toBe(40);
    expect(new Set(expressions.map((row) => row.xmlid)).size).toBe(32);
    expect(BG_TAX_REPORT.lines.map((row) => row.sequence)).toEqual(
      BG_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
    expect(BG_TAX_REPORT.lines.filter((row) => row.parentXmlid === null)).toHaveLength(5);
    expect(BG_TAX_REPORT.lines.filter((row) => row.code !== null)).toHaveLength(32);
  });

  test('the line tree resolves and keeps the hierarchy levels', () => {
    const xmlids = new Set(BG_TAX_REPORT.lines.map((row) => row.xmlid));
    for (const row of BG_TAX_REPORT.lines) {
      if (row.parentXmlid !== null) expect(xmlids.has(row.parentXmlid)).toBe(true);
    }
    expect(
      [
        'l10n_bg_tax_report_a',
        'l10n_bg_tax_report_01',
        'l10n_bg_tax_report_11',
        'l10n_bg_tax_report_12_1',
        'l10n_bg_tax_report_b',
        'l10n_bg_tax_report_40',
        'l10n_bg_tax_report_c',
        'l10n_bg_tax_report_50',
        'l10n_bg_tax_report_d',
        'l10n_bg_tax_report_70',
      ].map((xmlid) => BG_TAX_REPORT.lines.find((row) => row.xmlid === xmlid)?.hierarchyLevel),
    ).toEqual([0, 3, 7, 9, 0, 3, 0, 3, 1, 3]);
    expect(line('BG_TR_01').parentXmlid).toBe('l10n_bg_tax_report_a');
    expect(line('BG_TR_40').parentXmlid).toBe('l10n_bg_tax_report_b');
  });

  test('formulas stay verbatim, including signs, spacing and parentheses', () => {
    expect(expr('l10n_bg_tax_report_11_tag').formula).toBe('-11');
    expect(expr('l10n_bg_tax_report_19_tag').formula).toBe('-19');
    expect(expr('l10n_bg_tax_report_70_refund').formula).toBe('4531 + 4532 + 4534 + 4538 + 4539');
    expect(expr('l10n_bg_tax_report_50_tag').formula).toBe('BG_TR_20.balance - BG_TR_40.balance');
    expect(line('BG_TR_40').aggregationFormula).toBe(
      'BG_TR_41.balance + (BG_TR_42.balance * BG_TR_33.balance) + BG_TR_43.balance',
    );
  });

  test('subformulas, date scopes and figure types are kept', () => {
    expect(expr('l10n_bg_tax_report_70_refund').dateScope).toBe('from_beginning');
    expect(expressions.filter((row) => row.dateScope !== 'strict_range')).toHaveLength(2);
    expect(expr('l10n_bg_tax_report_70_refund_remaining').subformula).toBe('if_below(BGN(0))');
    expect(expressions.filter((row) => row.subformula !== null)).toHaveLength(9);
    expect(expr('l10n_bg_tax_report_33_balance').figureType).toBeNull();
    expect(expr('l10n_bg_tax_report_43_balance').figureType).toBe('integer');
    expect(expr('l10n_bg_tax_report_33_balance').subformula).toBe('editable');
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of expressions.filter((row) => row.engine === 'tax_tags')) {
      expect(expression.references.tags).toHaveLength(1);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(bgReportTagNames()).toHaveLength(20);
    expect([...bgReportTagNames()]).toEqual([...BG_TAG_NAMES]);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = bgReportLineCodes();
    expect(expr('l10n_bg_tax_report_50_tag').references.lineCodes).toEqual([
      'BG_TR_20',
      'BG_TR_40',
    ]);
    expect(expr('l10n_bg_tax_report_70_refund_remaining').references.lineCodes).toEqual([
      'BG_TR_70',
    ]);
    for (const expression of expressions.filter((row) => row.engine === 'aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
  });

  test('account_codes references name the account prefixes', () => {
    expect(expr('l10n_bg_tax_report_70_refund').references.accountCodes).toEqual([
      '4531',
      '4532',
      '4534',
      '4538',
      '4539',
    ]);
    expect(expr('l10n_bg_tax_report_71_refund').references.accountCodes).toEqual([
      '4531',
      '4532',
      '4534',
      '4538',
      '4539',
    ]);
    for (const expression of expressions.filter((row) => row.engine === 'account_codes')) {
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.lineCodes).toEqual([]);
    }
  });

  test('five lines carry an aggregation_formula shortcut', () => {
    expect(
      BG_TAX_REPORT.lines.filter((row) => row.aggregationFormula !== null).map((row) => row.code),
    ).toEqual(['BG_TR_01', 'BG_TR_12', 'BG_TR_19', 'BG_TR_20', 'BG_TR_40']);
  });
});

describe('report line rules (account_report.py)', () => {
  test('computeHierarchyLevel follows the recursive compute', () => {
    expect(computeHierarchyLevel(null, null)).toBe(1);
    expect(computeHierarchyLevel(0, null)).toBe(0);
    expect(computeHierarchyLevel(null, 0)).toBe(3);
    expect(computeHierarchyLevel(null, 3)).toBe(5);
    expect(computeHierarchyLevel(5, 0)).toBe(5);
  });

  test('computeFoldability follows _compute_foldability', () => {
    expect(computeFoldability({ hasChildren: true, engines: ['tax_tags'] })).toBe(
      'always_unfolded',
    );
    expect(computeFoldability({ hasChildren: false, engines: ['aggregation'] })).toBe(
      'never_unfolded',
    );
    expect(computeFoldability({ hasChildren: false, engines: ['external'] })).toBe(
      'never_unfolded',
    );
    expect(
      computeFoldability({ hasChildren: false, hasGroupby: true, engines: ['tax_tags'] }),
    ).toBe('foldable');
    expect(
      computeFoldability({ hasChildren: false, hasGroupby: true, engines: ['aggregation'] }),
    ).toBe('never_unfolded');
    expect(computeFoldability({ hasChildren: false, engines: ['tax_tags'] })).toBe(
      'always_unfolded',
    );
  });
});

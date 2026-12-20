import { describe, expect, test } from 'bun:test';

import {
  LvDataError,
  LV_ACCOUNTS,
  LV_FISCAL_POSITIONS,
  LV_TAGS,
  LV_TAXES,
  LV_TAX_GROUPS,
  LV_TAX_REPORT,
  verifyLvData,
  type LvTaxBundleRow,
} from '@odoo/addon-l10n-lv';

const thrown = (run: () => unknown): LvDataError => {
  try {
    run();
  } catch (error) {
    return error as LvDataError;
  }
  throw new Error('expected the verification to throw');
};

const replaceTax = (xmlid: string, change: (row: LvTaxBundleRow) => LvTaxBundleRow) =>
  LV_TAXES.map((row) => (row.xmlid === xmlid ? change(row) : row));

describe('verifyLvData (referential integrity of the LV bundle and report)', () => {
  test('the shipped data passes', () => {
    const result = verifyLvData();
    expect(result.unresolvedAggregations).toEqual([]);
    // 32 declared tags plus 32 distinct tax_tags report tags, no overlap.
    expect(result.knownTagNames).toHaveLength(64);
    expect(result.knownTagNames).toContain('A');
    expect(result.knownTagNames).toContain('41');
    expect(result.knownTagNames).toContain('482_S');
  });

  test('a dangling tax group is rejected', () => {
    const taxes = replaceTax('VAT_S_G_21_LV', (row) => ({ ...row, taxGroupXmlid: 'no_group' }));
    const error = thrown(() => verifyLvData({ taxes }));
    expect(error).toBeInstanceOf(LvDataError);
    expect(error.code).toBe('missing_tax_group');
    expect(error.message).toContain('VAT_S_G_21_LV -> no_group');
  });

  test('a dangling fiscal position is rejected', () => {
    const taxes = replaceTax('VAT_S_G_21_LV', (row) => ({
      ...row,
      fiscalPositionXmlids: ['no_position'],
    }));
    expect(thrown(() => verifyLvData({ taxes })).code).toBe('missing_fiscal_position');
  });

  test('a dangling original tax is rejected', () => {
    const taxes = replaceTax('VAT_P_EU_G_21_LV', (row) => ({
      ...row,
      originalTaxXmlids: ['no_tax'],
    }));
    expect(thrown(() => verifyLvData({ taxes })).code).toBe('missing_original_tax');
  });

  test('a dangling repartition account is rejected', () => {
    const taxes = replaceTax('VAT_S_G_21_LV', (row) => ({
      ...row,
      repartitionLines: row.repartitionLines.map((line, index) =>
        index === 1 ? { ...line, accountXmlid: 'no_account' } : line,
      ),
    }));
    expect(thrown(() => verifyLvData({ taxes })).code).toBe('missing_account');
  });

  test('a tag name neither declared nor created by the report is rejected', () => {
    const taxes = replaceTax('VAT_S_G_21_LV', (row) => ({
      ...row,
      repartitionLines: row.repartitionLines.map((line, index) =>
        index === 0 ? { ...line, tagNames: ['NOT_A_TAG'] } : line,
      ),
    }));
    const error = thrown(() => verifyLvData({ taxes }));
    expect(error.code).toBe('missing_tag_name');
    expect(error.message).toContain('VAT_S_G_21_LV -> NOT_A_TAG');
  });

  test('a declared tag that the report does not create is only known when applicable', () => {
    const tags = LV_TAGS.map((row) =>
      row.name === 'A' ? { ...row, applicability: 'accounts' } : row,
    );
    const error = thrown(() => verifyLvData({ tags }));
    expect(error.code).toBe('missing_tag_name');
    expect(error.message).toContain('-> A');
  });

  test('a duplicate report line code is rejected', () => {
    const report = {
      ...LV_TAX_REPORT,
      lines: [...LV_TAX_REPORT.lines, LV_TAX_REPORT.lines[0]!],
    };
    const error = thrown(() => verifyLvData({ report }));
    expect(error.code).toBe('duplicate_line_code');
  });

  test('a duplicate expression label on one line is rejected', () => {
    const target = LV_TAX_REPORT.lines[0]!;
    const report = {
      ...LV_TAX_REPORT,
      lines: [
        { ...target, expressions: [...target.expressions, target.expressions[0]!] },
        ...LV_TAX_REPORT.lines.slice(1),
      ],
    };
    const error = thrown(() => verifyLvData({ report }));
    expect(error.code).toBe('duplicate_expression_label');
  });

  test('an aggregation term naming no line is reported, not thrown', () => {
    const target = LV_TAX_REPORT.lines.find((row) => row.code === 'LV_S')!;
    const balance = target.expressions.find((expression) => expression.label === 'balance')!;
    const report = {
      ...LV_TAX_REPORT,
      lines: LV_TAX_REPORT.lines.map((row) =>
        row === target
          ? {
              ...row,
              expressions: row.expressions.map((expression) =>
                expression === balance ? { ...expression, formula: 'NOPE.balance' } : expression,
              ),
            }
          : row,
      ),
    };
    expect(verifyLvData({ report }).unresolvedAggregations).toEqual([
      { expressionXmlid: balance.xmlid, lineCode: 'NOPE', label: 'balance' },
    ]);
  });

  test('an aggregation term naming a missing label is reported', () => {
    const target = LV_TAX_REPORT.lines.find((row) => row.code === 'LV_S')!;
    const balance = target.expressions.find((expression) => expression.label === 'balance')!;
    const report = {
      ...LV_TAX_REPORT,
      lines: LV_TAX_REPORT.lines.map((row) =>
        row === target
          ? {
              ...row,
              expressions: row.expressions.map((expression) =>
                expression === balance ? { ...expression, formula: 'LV_41.nope' } : expression,
              ),
            }
          : row,
      ),
    };
    expect(verifyLvData({ report }).unresolvedAggregations).toEqual([
      { expressionXmlid: balance.xmlid, lineCode: 'LV_41', label: 'nope' },
    ]);
  });

  test('every input slice defaults to the shipped bundle', () => {
    const result = verifyLvData({
      accounts: LV_ACCOUNTS,
      taxGroups: LV_TAX_GROUPS,
      fiscalPositions: LV_FISCAL_POSITIONS,
      tags: LV_TAGS,
      taxes: LV_TAXES,
    });
    expect(result.unresolvedAggregations).toEqual([]);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  NL_CASH_TAG_XMLID,
  NL_CHART_TEMPLATE_CODE,
  nlLiquidityAccountVals,
  nlPostLoadCashTagFields,
} from '@odoo/addon-l10n-nl';

describe('NL chart hooks (l10n_nl account_journal.py and account_chart_template.py)', () => {
  test('pins the template code and cash tag xmlid', () => {
    expect(NL_CHART_TEMPLATE_CODE).toBe('nl');
    expect(NL_CASH_TAG_XMLID).toBe('l10n_nl.account_tag_25');
  });

  test('a Dutch fiscal country appends the (4, tag) command to tag_ids', () => {
    const vals = { code: '1010', tag_ids: [[4, 7]] };
    const result = nlLiquidityAccountVals({
      fiscalCountryCode: 'NL',
      accountVals: vals,
      cashTagId: 25,
    });
    expect(result).toEqual({
      code: '1010',
      tag_ids: [
        [4, 7],
        [4, 25],
      ],
    });
    expect(result.tag_ids).toHaveLength(2);
  });

  test('creates tag_ids when absent', () => {
    expect(
      nlLiquidityAccountVals({
        fiscalCountryCode: 'NL',
        accountVals: { code: '1010' },
        cashTagId: 25,
      }),
    ).toEqual({ code: '1010', tag_ids: [[4, 25]] });
  });

  test('another fiscal country returns the values unchanged', () => {
    const vals = { code: '1010' };
    expect(
      nlLiquidityAccountVals({ fiscalCountryCode: 'BE', accountVals: vals, cashTagId: 25 }),
    ).toBe(vals);
    expect(
      nlLiquidityAccountVals({ fiscalCountryCode: null, accountVals: vals, cashTagId: 25 }),
    ).toBe(vals);
  });

  test('post-load tags the suspense and transfer accounts for template nl', () => {
    expect(nlPostLoadCashTagFields('nl', 25)).toEqual([
      'account_journal_suspense_account_id',
      'transfer_account_id',
    ]);
    expect(nlPostLoadCashTagFields('be', 25)).toEqual([]);
    expect(nlPostLoadCashTagFields('nl', null)).toEqual([]);
  });
});

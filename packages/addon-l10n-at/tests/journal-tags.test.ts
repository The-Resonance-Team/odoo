import { describe, expect, test } from 'bun:test';

import {
  AT_TAGS,
  AtLoadError,
  atLiquidityAccountTagPlan,
  atUtilityBankAccountTagPlan,
} from '@odoo/addon-l10n-at';

describe('account tag plans (l10n_at account_journal.py and template_at.py)', () => {
  test('an AT liquidity account links ABIV and external code 2300', () => {
    // account_journal.py:15-20.
    expect(atLiquidityAccountTagPlan('AT')).toEqual([
      { operation: 'link', xmlid: 'account_tag_l10n_at_ABIV' },
      { operation: 'link', xmlid: 'account_tag_external_code_2300' },
    ]);
  });

  test('a non-AT or unknown fiscal country changes nothing', () => {
    expect(atLiquidityAccountTagPlan('DE')).toEqual([]);
    expect(atLiquidityAccountTagPlan(null)).toEqual([]);
  });

  test('the AT utility bank accounts replace their tags', () => {
    // template_at.py:41-46.
    expect(atUtilityBankAccountTagPlan('at')).toEqual({
      suspenseAccountTags: ['account_tag_external_code_2300', 'account_tag_l10n_at_ABIV'],
      transferAccountTags: ['account_tag_external_code_2885', 'account_tag_l10n_at_ABIV'],
    });
  });

  test('another chart template has no utility bank plan', () => {
    expect(atUtilityBankAccountTagPlan('de')).toBeNull();
  });

  test('a missing liquidity tag fails closed', () => {
    const withoutAbiv = AT_TAGS.filter((tag) => tag.xmlid !== 'account_tag_l10n_at_ABIV');
    try {
      atLiquidityAccountTagPlan('AT', withoutAbiv);
      throw new Error('expected the plan to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(AtLoadError);
      expect((error as AtLoadError).code).toBe('unknown_tag_reference');
      expect((error as AtLoadError).message).toContain('account_tag_l10n_at_ABIV');
    }
  });

  test('a missing transfer tag fails closed', () => {
    const without2885 = AT_TAGS.filter((tag) => tag.xmlid !== 'account_tag_external_code_2885');
    try {
      atUtilityBankAccountTagPlan('at', without2885);
      throw new Error('expected the plan to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(AtLoadError);
      expect((error as AtLoadError).code).toBe('unknown_tag_reference');
      expect((error as AtLoadError).message).toContain('account_tag_external_code_2885');
    }
  });
});

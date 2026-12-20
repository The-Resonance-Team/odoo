import { describe, expect, test } from 'bun:test';

import {
  LU_ACCOUNTS,
  LU_BANK_FEES_RECO_CRITERIA,
  LU_CASH_DISCOUNT_RECONCILE_MODEL,
  luAccountCode,
  luBankFeesRecoAccount,
  matchesLuBankFeesRecoAccount,
  type LuRecoAccount,
} from '@odoo/addon-l10n-lu';

const candidates: readonly LuRecoAccount[] = LU_ACCOUNTS.map((a) => ({
  code: luAccountCode(a.code),
  accountType: a.accountType,
  name: a.name.en_US ?? '',
}));

describe('l10n_lu reconcile model defaults (template_lu.py:46-70)', () => {
  test('cash discount template is one 100% percentage line', () => {
    expect(LU_CASH_DISCOUNT_RECONCILE_MODEL).toEqual({
      name: 'Cash Discount',
      line_ids: [
        {
          account_id: 'lu_2020_account_65562',
          amount_type: 'percentage',
          amount_string: '100',
          label: 'Cash Discount',
        },
      ],
    });
  });

  test('the bank fees criteria are the exact Odoo search domain', () => {
    expect(LU_BANK_FEES_RECO_CRITERIA).toEqual({
      code: '613330',
      accountType: 'expense',
      name: 'Bank account charges and bank commissions (included custody fees on securities)',
    });
  });

  test('the padded LU chart has exactly one matching account', () => {
    const matches = LU_ACCOUNTS.filter((a) =>
      matchesLuBankFeesRecoAccount({
        code: luAccountCode(a.code),
        accountType: a.accountType,
        name: a.name.en_US ?? '',
      }),
    );
    expect(matches.map((a) => a.xmlid)).toEqual(['lu_2011_account_61333']);
    expect(matches[0]?.code).toBe('61333');
    expect(luAccountCode(matches[0]?.code ?? '')).toBe('613330');
  });

  test('luBankFeesRecoAccount returns the first match or null for the fallback', () => {
    const found = luBankFeesRecoAccount(candidates);
    expect(found).toEqual({
      code: '613330',
      accountType: 'expense',
      name: 'Bank account charges and bank commissions (included custody fees on securities)',
    });
    expect(luBankFeesRecoAccount([])).toBeNull();
    expect(
      luBankFeesRecoAccount([{ code: '613330', accountType: 'asset_cash', name: 'x' }]),
    ).toBeNull();
    const first = { code: '613330', accountType: 'expense', name: LU_BANK_FEES_RECO_CRITERIA.name };
    const second = { ...first, name: 'second' };
    expect(luBankFeesRecoAccount([{ ...first, name: 'other' }, first, second])).toBe(first);
  });

  test('every criterion must match exactly', () => {
    const base = {
      code: '613330',
      accountType: 'expense',
      name: LU_BANK_FEES_RECO_CRITERIA.name,
    };
    expect(matchesLuBankFeesRecoAccount(base)).toBe(true);
    expect(matchesLuBankFeesRecoAccount({ ...base, code: '61333' })).toBe(false);
    expect(matchesLuBankFeesRecoAccount({ ...base, accountType: 'income' })).toBe(false);
    expect(matchesLuBankFeesRecoAccount({ ...base, name: `${base.name} ` })).toBe(false);
  });
});

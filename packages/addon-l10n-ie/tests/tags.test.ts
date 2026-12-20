import { describe, expect, test } from 'bun:test';

import {
  IE_ACCOUNT_TAGS,
  IE_CASH_BANK_HAND_TAG_XMLID,
  ieAccountTagByXmlid,
  liquidityAccountTagXmlids,
  postLoadCashTagTargets,
} from '@odoo/addon-l10n-ie';

describe('IE cash-at-bank-and-hand tag decisions', () => {
  test('the cash tag is the bare IE chart tag', () => {
    expect(IE_CASH_BANK_HAND_TAG_XMLID).toBe('l10n_ie_account_tag_cash_bank_hand');
    expect(ieAccountTagByXmlid(IE_CASH_BANK_HAND_TAG_XMLID)).toEqual({
      xmlid: 'l10n_ie_account_tag_cash_bank_hand',
      name: { en_US: 'Cash at bank and in hand' },
      applicability: 'accounts',
      countryCode: 'IE',
    });
    expect(ieAccountTagByXmlid('not_a_tag')).toBeUndefined();
    expect(IE_ACCOUNT_TAGS.some((tag) => tag.xmlid === IE_CASH_BANK_HAND_TAG_XMLID)).toBe(true);
  });

  test('a liquidity account is tagged only for an IE fiscal country', () => {
    // account_journal.py:12 compares the fiscal country code to 'IE'.
    expect(liquidityAccountTagXmlids('IE')).toEqual(['l10n_ie_account_tag_cash_bank_hand']);
    expect(liquidityAccountTagXmlids('ie')).toEqual([]);
    expect(liquidityAccountTagXmlids('FR')).toEqual([]);
    expect(liquidityAccountTagXmlids('')).toEqual([]);
    expect(liquidityAccountTagXmlids(null)).toEqual([]);
    expect(liquidityAccountTagXmlids(undefined)).toEqual([]);
  });

  test('the IE post-load hook tags the suspense and transfer accounts', () => {
    // account_chart_template.py:9 compares the template code to 'ie'.
    expect(postLoadCashTagTargets('ie')).toEqual([
      'accountJournalSuspenseAccountId',
      'transferAccountId',
    ]);
    expect(postLoadCashTagTargets('IE')).toEqual([]);
    expect(postLoadCashTagTargets('us')).toEqual([]);
    expect(postLoadCashTagTargets(null)).toEqual([]);
    expect(postLoadCashTagTargets(undefined)).toEqual([]);
  });
});

import { describe, expect, test } from 'bun:test';

import { AT_TAGS, pcviiiReplacementPlan } from '@odoo/addon-l10n-at';

describe('3.2 migration tag swap (l10n_at migrations/3.2/post-migrate.py)', () => {
  test('accounts carrying PCVIII get PCVIII3', () => {
    expect(pcviiiReplacementPlan()).toEqual({
      unlinkXmlid: 'account_tag_l10n_at_PCVIII',
      linkXmlid: 'account_tag_l10n_at_PCVIII3',
    });
  });

  test('a missing old tag is a no-op, like raise_if_not_found=False', () => {
    const withoutOld = AT_TAGS.filter((tag) => tag.xmlid !== 'account_tag_l10n_at_PCVIII');
    expect(pcviiiReplacementPlan(withoutOld)).toBeNull();
  });

  test('a missing new tag is a no-op', () => {
    const withoutNew = AT_TAGS.filter((tag) => tag.xmlid !== 'account_tag_l10n_at_PCVIII3');
    expect(pcviiiReplacementPlan(withoutNew)).toBeNull();
  });
});

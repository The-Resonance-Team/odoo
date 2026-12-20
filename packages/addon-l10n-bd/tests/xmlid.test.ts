import { describe, expect, test } from 'bun:test';

import { bdCompanyXmlid, bdRefCandidates } from '@odoo/addon-l10n-bd';

describe('bdCompanyXmlid (chart_template.py:1266-1270)', () => {
  test('prefixes bare template xmlids with the company id', () => {
    expect(bdCompanyXmlid('l10n_bd_112100', 1)).toBe('account.1_l10n_bd_112100');
    expect(bdCompanyXmlid('tax_group_bd_vat', 7n)).toBe('account.7_tax_group_bd_vat');
  });

  test('keeps fully qualified xmlids', () => {
    expect(bdCompanyXmlid('base.bd', 1)).toBe('base.bd');
    expect(bdCompanyXmlid('l10n_bd.account_tags_tax_c_cog', 1)).toBe(
      'l10n_bd.account_tags_tax_c_cog',
    );
  });
});

describe('bdRefCandidates (chart_template.py:1272-1277)', () => {
  test('tries the company record, then the root company record', () => {
    expect(bdRefCandidates('l10n_bd_112100', 3, 1)).toEqual([
      'account.3_l10n_bd_112100',
      'account.1_l10n_bd_112100',
    ]);
  });

  test('does not repeat the root company when it is the current one', () => {
    expect(bdRefCandidates('l10n_bd_112100', 1, 1)).toEqual(['account.1_l10n_bd_112100']);
  });

  test('a qualified xmlid has a single candidate', () => {
    expect(bdRefCandidates('base.bd', 3, 1)).toEqual(['base.bd']);
  });
});

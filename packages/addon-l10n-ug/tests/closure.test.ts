import { describe, expect, test } from 'bun:test';

import { UG_ACCOUNTS, UG_TAXES, ugTaxAccountClosure } from '@odoo/addon-l10n-ug';

describe('ugTaxAccountClosure', () => {
  test('is the two accounts the tax repartition lines reference', () => {
    const closure = ugTaxAccountClosure();
    expect(closure.map((a) => a.xmlid)).toEqual(['411722', '352804']);
    expect(closure.map((a) => a.accountType)).toEqual(['liability_current', 'asset_current']);
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(ugTaxAccountClosure().map((a) => a.xmlid));
    for (const tax of UG_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the closure is a subset of the full chart', () => {
    const all = new Set(UG_ACCOUNTS.map((a) => a.xmlid));
    for (const account of ugTaxAccountClosure()) expect(all.has(account.xmlid)).toBe(true);
  });

  test('an unknown repartition account fails closed', () => {
    expect(() => ugTaxAccountClosure(UG_TAXES, [])).toThrow(
      'unknown repartition account: sale_vat_18 -> 411722',
    );
  });
});

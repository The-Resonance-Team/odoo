import { describe, expect, test } from 'bun:test';

import {
  UA_ACCOUNTS,
  UA_TAXES,
  uaTaxAccountClosure,
  type UaAccountBundleRow,
} from '@odoo/addon-l10n-ua';

describe('uaTaxAccountClosure', () => {
  test('is exactly the 5-account tax closure in parents-first order', () => {
    expect(uaTaxAccountClosure().map((row) => row.xmlid)).toEqual([
      'account_group_ua_psbo_64_64',
      'account_group_ua_psbo_643_643',
      'ua_psbp_6432',
      'account_group_ua_psbo_644_644',
      'ua_psbp_6442',
    ]);
  });

  test('every referenced repartition account is in the closure', () => {
    const inClosure = new Set(uaTaxAccountClosure().map((row) => row.xmlid));
    for (const tax of UA_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(inClosure.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('an account missing from the bundle is skipped, not invented', () => {
    expect(uaTaxAccountClosure([], UA_TAXES)).toEqual([]);
    const onlyTaxAccount = UA_ACCOUNTS.filter((row) => row.xmlid === 'ua_psbp_6432');
    expect(uaTaxAccountClosure(onlyTaxAccount).map((row) => row.xmlid)).toEqual(['ua_psbp_6432']);
  });

  test('a custom hierarchy drives the parent order', () => {
    const rows: UaAccountBundleRow[] = [
      {
        xmlid: 'child',
        parentXmlid: 'parent',
        active: true,
        code: '2',
        name: { en_US: 'Child' },
        accountType: 'asset_current',
        reconcile: false,
        tagXmlids: [],
      },
      {
        xmlid: 'parent',
        parentXmlid: null,
        active: true,
        code: '1',
        name: { en_US: 'Parent' },
        accountType: 'asset_current',
        reconcile: false,
        tagXmlids: [],
      },
    ];
    const taxes = [
      {
        ...(UA_TAXES[0] as (typeof UA_TAXES)[number]),
        repartitionLines: [
          { repartitionType: 'tax', documentType: 'invoice', accountXmlid: 'child' },
        ],
      },
    ];
    expect(uaTaxAccountClosure(rows, taxes).map((row) => row.xmlid)).toEqual(['parent', 'child']);
  });
});

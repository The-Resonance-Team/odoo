import { describe, expect, test } from 'bun:test';

import { AU_DGST_ACCOUNT_TAG_XMLID, dgstBalancingAccountId } from '@odoo/addon-l10n-au';

const base = {
  moveType: 'entry',
  invoiceLineCount: 1,
  taxCount: 1,
  lineAccountId: 42n,
  lineAccountTagXmlids: [AU_DGST_ACCOUNT_TAG_XMLID],
  fallbackAccountId: 7n,
};

describe('AU DGST balancing account (account_move.py:13-30)', () => {
  test('a single-line entry on the DGST account balances to itself', () => {
    expect(dgstBalancingAccountId(base)).toBe(42n);
  });

  test('other move types keep the generic account', () => {
    expect(dgstBalancingAccountId({ ...base, moveType: 'out_invoice' })).toBe(7n);
    expect(dgstBalancingAccountId({ ...base, moveType: 'in_invoice' })).toBe(7n);
  });

  test('more than one invoice line or tax keeps the generic account', () => {
    expect(dgstBalancingAccountId({ ...base, invoiceLineCount: 2 })).toBe(7n);
    expect(dgstBalancingAccountId({ ...base, taxCount: 0 })).toBe(7n);
    expect(dgstBalancingAccountId({ ...base, taxCount: 2 })).toBe(7n);
  });

  test('the account must carry exactly the DGST tag', () => {
    expect(dgstBalancingAccountId({ ...base, lineAccountTagXmlids: [] })).toBe(7n);
    expect(dgstBalancingAccountId({ ...base, lineAccountTagXmlids: ['some_other_tag'] })).toBe(7n);
    expect(
      dgstBalancingAccountId({
        ...base,
        lineAccountTagXmlids: [AU_DGST_ACCOUNT_TAG_XMLID, 'some_other_tag'],
      }),
    ).toBe(7n);
  });

  test('the fallback is returned untouched, including null', () => {
    expect(dgstBalancingAccountId({ ...base, fallbackAccountId: null })).toBe(42n);
    expect(
      dgstBalancingAccountId({ ...base, moveType: 'out_invoice', fallbackAccountId: null }),
    ).toBeNull();
  });
});

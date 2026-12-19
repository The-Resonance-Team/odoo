import { describe, expect, test } from 'bun:test';

import { totpEnableSearchDomain } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/res_users.py:233-242
// The ORM's boolean rewrites (= False -> not in [True], then negating the
// returned domain) happen outside the addon and are not part of the decision.
const base = { isSuperuser: false, hasErpManagerGroup: false, uid: 9 } as const;

describe('totpEnableSearchDomain (res_users.py:233-242)', () => {
  test('only the in operator is implemented', () => {
    expect(totpEnableSearchDomain({ ...base, operator: '=', value: [true] })).toEqual({
      kind: 'not-implemented',
    });
    expect(totpEnableSearchDomain({ ...base, operator: 'not in', value: [true] })).toEqual({
      kind: 'not-implemented',
    });
  });

  test('asking for both states matches everything', () => {
    expect(totpEnableSearchDomain({ ...base, operator: 'in', value: [true, false] })).toEqual({
      kind: 'all',
    });
    // Python: 1 == True and 0 == False.
    expect(totpEnableSearchDomain({ ...base, operator: 'in', value: [1, 0] })).toEqual({
      kind: 'all',
    });
  });

  test('one state matches users with a non-empty secret', () => {
    // The HACK: False is not negated inside the method.
    expect(totpEnableSearchDomain({ ...base, operator: 'in', value: [true] })).toEqual({
      kind: 'secret-present',
      userId: 9,
    });
    expect(totpEnableSearchDomain({ ...base, operator: 'in', value: [false] })).toEqual({
      kind: 'secret-present',
      userId: 9,
    });
  });

  test('without access the domain is restricted to the current user', () => {
    expect(
      totpEnableSearchDomain({
        ...base,
        operator: 'in',
        value: [true],
        hasErpManagerGroup: true,
      }),
    ).toEqual({ kind: 'secret-present', userId: null });
    expect(
      totpEnableSearchDomain({ ...base, operator: 'in', value: [true], isSuperuser: true }),
    ).toEqual({ kind: 'secret-present', userId: null });
  });
});

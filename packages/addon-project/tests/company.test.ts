import { describe, expect, test } from 'bun:test';

import {
  computeAllowedInternalUserIds,
  computeCompanyId,
  computeCurrencyId,
  computeResourceCalendarId,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py
//   _compute_company_id :331-338, _compute_allowed_internal_user_ids :340-349,
//   _compute_resource_calendar_id :351-354, _compute_currency_id :419-423.
// Odoo cases: project/tests/test_multicompany.py (company propagation),
// test_project_base.py:28 (company working time).

describe('computeCompanyId (project_project.py:331-338)', () => {
  const none = { companyId: null, accountCompanyId: null, partnerCompanyId: null };

  test('the analytic account company wins', () => {
    expect(computeCompanyId({ ...none, accountCompanyId: 3n, partnerCompanyId: 4n })).toBe(3n);
  });

  test('the customer company is the fallback', () => {
    expect(computeCompanyId({ ...none, partnerCompanyId: 4n })).toBe(4n);
  });

  test('an existing company is kept without a better proposal', () => {
    expect(computeCompanyId({ ...none, companyId: 2n, partnerCompanyId: 4n })).toBe(2n);
  });

  test('the account company overrides the existing company', () => {
    expect(computeCompanyId({ companyId: 2n, accountCompanyId: 3n, partnerCompanyId: 4n })).toBe(
      3n,
    );
  });

  test('no proposal leaves no company', () => {
    expect(computeCompanyId(none)).toBeNull();
  });
});

describe('computeAllowedInternalUserIds (project_project.py:340-349)', () => {
  const users = [
    { id: 1n, originCompanyIds: [10n] },
    { id: 2n, originCompanyIds: [20n] },
    { id: 3n, originCompanyIds: [] },
  ];
  const base = {
    companyId: 10n,
    allowedUserIds: [1n, 2n],
    users,
    userId: null,
    privacyVisibility: 'portal',
  };

  test('users outside the project company are removed', () => {
    expect(computeAllowedInternalUserIds(base)).toEqual([1n]);
  });

  test('without company every member is kept', () => {
    expect(computeAllowedInternalUserIds({ ...base, companyId: null })).toEqual([1n, 2n]);
  });

  test('the project manager is added for followers visibility', () => {
    expect(
      computeAllowedInternalUserIds({
        ...base,
        allowedUserIds: [1n],
        userId: 9n,
        privacyVisibility: 'followers',
      }),
    ).toEqual([1n, 9n]);
  });

  test('the project manager is added for invited users visibility', () => {
    expect(
      computeAllowedInternalUserIds({
        ...base,
        allowedUserIds: [],
        userId: 9n,
        privacyVisibility: 'invited_users',
      }),
    ).toEqual([9n]);
  });

  test('the project manager is not added for portal visibility', () => {
    expect(
      computeAllowedInternalUserIds({
        ...base,
        allowedUserIds: [1n],
        userId: 9n,
        privacyVisibility: 'portal',
      }),
    ).toEqual([1n]);
  });

  test('an already allowed manager is not duplicated', () => {
    expect(
      computeAllowedInternalUserIds({
        ...base,
        allowedUserIds: [1n],
        userId: 1n,
        privacyVisibility: 'followers',
      }),
    ).toEqual([1n]);
  });
});

describe('computeResourceCalendarId (project_project.py:351-354)', () => {
  test('the project company calendar wins', () => {
    expect(computeResourceCalendarId(5n, 7n)).toBe(5n);
  });

  test('a company without calendar falls back to the current company', () => {
    expect(computeResourceCalendarId(null, 7n)).toBe(7n);
  });

  test('a project without company uses the current company calendar', () => {
    expect(computeResourceCalendarId(null, 7n)).toBe(7n);
  });

  test('no calendar anywhere stays empty', () => {
    expect(computeResourceCalendarId(null, null)).toBeNull();
  });
});

describe('computeCurrencyId (project_project.py:419-423)', () => {
  test('the company currency wins over the default', () => {
    expect(computeCurrencyId(2n, 1n)).toBe(2n);
  });

  test('without company currency the current company currency is used', () => {
    expect(computeCurrencyId(null, 1n)).toBe(1n);
  });
});

import { describe, expect, test } from 'bun:test';

import { computeCompanyCurrency, computeCompanyId, computeUserCompanyIds } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_user_company_ids :263-270
//   _compute_company_currency :272-278
//   _compute_company_id       :302-337

describe('computeUserCompanyIds', () => {
  test('a lead company limits the allowed companies to itself', () => {
    expect(computeUserCompanyIds({ companyId: 3n, allCompanyIds: [1n, 2n, 3n] })).toEqual([3n]);
  });

  test('a lead without company allows every company', () => {
    expect(computeUserCompanyIds({ companyId: null, allCompanyIds: [1n, 2n, 3n] })).toEqual([
      1n,
      2n,
      3n,
    ]);
  });
});

describe('computeCompanyCurrency', () => {
  test('a lead company uses its own currency', () => {
    expect(
      computeCompanyCurrency({
        companyId: 2n,
        companyCurrencyId: 9n,
        currentCompanyCurrencyId: 1n,
      }),
    ).toBe(9n);
  });

  test('a lead without company uses the current company currency', () => {
    expect(
      computeCompanyCurrency({
        companyId: null,
        companyCurrencyId: 9n,
        currentCompanyCurrencyId: 1n,
      }),
    ).toBe(1n);
  });
});

const companyIdInput = {
  companyId: null,
  userId: null,
  userCompanyIds: [],
  userMainCompanyId: null,
  teamId: null,
  teamCompanyId: null,
  partnerId: null,
  partnerCompanyId: null,
  currentCompanyId: 1n,
  contextCompanyIds: [1n],
};

describe('computeCompanyId', () => {
  test('a user in the current company keeps the current company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5n,
        userCompanyIds: [1n, 2n],
        userMainCompanyId: 1n,
      }),
    ).toBe(1n);
  });

  test('the team company wins over the user company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5n,
        userCompanyIds: [1n],
        teamId: 7n,
        teamCompanyId: 2n,
      }),
    ).toBe(2n);
  });

  test('a user outside the current company falls back to the main company in context', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5n,
        userCompanyIds: [2n],
        userMainCompanyId: 2n,
        contextCompanyIds: [2n],
      }),
    ).toBe(2n);
  });

  test('a user outside the current company and context proposes no company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5n,
        userCompanyIds: [2n],
        userMainCompanyId: 2n,
        contextCompanyIds: [1n],
      }),
    ).toBeNull();
  });

  test('the partner company is the last proposal', () => {
    expect(computeCompanyId({ ...companyIdInput, partnerId: 9n, partnerCompanyId: 3n })).toBe(3n);
  });

  test('no team, user or partner proposes no company', () => {
    expect(computeCompanyId(companyIdInput)).toBeNull();
  });

  test('a proposal allowed to the user is kept', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        companyId: 2n,
        userId: 5n,
        userCompanyIds: [1n, 2n],
        userMainCompanyId: 1n,
      }),
    ).toBe(2n);
  });

  test('a proposal outside the user companies is replaced by the team company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        companyId: 3n,
        userId: 5n,
        userCompanyIds: [1n],
        teamId: 7n,
        teamCompanyId: 2n,
      }),
    ).toBe(2n);
  });

  test('a proposal inconsistent with the team company is dropped', () => {
    expect(
      computeCompanyId({ ...companyIdInput, companyId: 3n, teamId: 7n, teamCompanyId: 2n }),
    ).toBe(2n);
  });

  test('a proposal is dropped when the team has no company and no user is set', () => {
    expect(
      computeCompanyId({ ...companyIdInput, companyId: 3n, teamId: 7n, teamCompanyId: null }),
    ).toBeNull();
  });

  test('a proposal without team or user survives only when the partner company matches', () => {
    const base = { ...companyIdInput, companyId: 3n, partnerId: 9n };
    expect(computeCompanyId({ ...base, partnerCompanyId: 3n })).toBe(3n);
    expect(computeCompanyId({ ...base, partnerCompanyId: 4n })).toBe(4n);
  });
});

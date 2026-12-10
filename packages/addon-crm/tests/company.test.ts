import { describe, expect, test } from 'bun:test';

import { computeCompanyCurrency, computeCompanyId, computeUserCompanyIds } from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_user_company_ids :263-270
//   _compute_company_currency :272-278
//   _compute_company_id       :302-337

describe('computeUserCompanyIds', () => {
  test('a lead company limits the allowed companies to itself', () => {
    expect(computeUserCompanyIds({ companyId: 3, allCompanyIds: [1, 2, 3] })).toEqual([3]);
  });

  test('a lead without company allows every company', () => {
    expect(computeUserCompanyIds({ companyId: null, allCompanyIds: [1, 2, 3] })).toEqual([1, 2, 3]);
  });
});

describe('computeCompanyCurrency', () => {
  test('a lead company uses its own currency', () => {
    expect(
      computeCompanyCurrency({ companyId: 2, companyCurrencyId: 9, currentCompanyCurrencyId: 1 }),
    ).toBe(9);
  });

  test('a lead without company uses the current company currency', () => {
    expect(
      computeCompanyCurrency({
        companyId: null,
        companyCurrencyId: 9,
        currentCompanyCurrencyId: 1,
      }),
    ).toBe(1);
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
  currentCompanyId: 1,
  contextCompanyIds: [1],
};

describe('computeCompanyId', () => {
  test('a user in the current company keeps the current company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5,
        userCompanyIds: [1, 2],
        userMainCompanyId: 1,
      }),
    ).toBe(1);
  });

  test('the team company wins over the user company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5,
        userCompanyIds: [1],
        teamId: 7,
        teamCompanyId: 2,
      }),
    ).toBe(2);
  });

  test('a user outside the current company falls back to the main company in context', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5,
        userCompanyIds: [2],
        userMainCompanyId: 2,
        contextCompanyIds: [2],
      }),
    ).toBe(2);
  });

  test('a user outside the current company and context proposes no company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        userId: 5,
        userCompanyIds: [2],
        userMainCompanyId: 2,
        contextCompanyIds: [1],
      }),
    ).toBeNull();
  });

  test('the partner company is the last proposal', () => {
    expect(computeCompanyId({ ...companyIdInput, partnerId: 9, partnerCompanyId: 3 })).toBe(3);
  });

  test('no team, user or partner proposes no company', () => {
    expect(computeCompanyId(companyIdInput)).toBeNull();
  });

  test('a proposal allowed to the user is kept', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        companyId: 2,
        userId: 5,
        userCompanyIds: [1, 2],
        userMainCompanyId: 1,
      }),
    ).toBe(2);
  });

  test('a proposal outside the user companies is replaced by the team company', () => {
    expect(
      computeCompanyId({
        ...companyIdInput,
        companyId: 3,
        userId: 5,
        userCompanyIds: [1],
        teamId: 7,
        teamCompanyId: 2,
      }),
    ).toBe(2);
  });

  test('a proposal inconsistent with the team company is dropped', () => {
    expect(computeCompanyId({ ...companyIdInput, companyId: 3, teamId: 7, teamCompanyId: 2 })).toBe(
      2,
    );
  });

  test('a proposal is dropped when the team has no company and no user is set', () => {
    expect(
      computeCompanyId({ ...companyIdInput, companyId: 3, teamId: 7, teamCompanyId: null }),
    ).toBeNull();
  });

  test('a proposal without team or user survives only when the partner company matches', () => {
    const base = { ...companyIdInput, companyId: 3, partnerId: 9 };
    expect(computeCompanyId({ ...base, partnerCompanyId: 3 })).toBe(3);
    expect(computeCompanyId({ ...base, partnerCompanyId: 4 })).toBe(4);
  });
});

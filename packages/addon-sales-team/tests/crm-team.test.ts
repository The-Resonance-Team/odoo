import { test, expect } from 'bun:test';
import {
  computeTeamDefaultColor,
  computeDefaultFavoriteUserIds,
  checkTeamCompanyMembers,
  computeIsFavorite,
  computeFavoriteUserIdsAfterToggle,
  computeFavoriteUserIdsWithMembers,
  DEFAULT_DASHBOARD_BUTTON_NAME,
  computeDefaultTeamId,
  computeIsMembershipMulti,
  MEMBERSHIP_MULTI_CONFIG_KEY,
} from '../index';

test('team default color', () => {
  expect(computeTeamDefaultColor(0)).toBe(1);
  expect(computeTeamDefaultColor(0.5)).toBe(6);
});

test('default favorite user ids', () => {
  expect(computeDefaultFavoriteUserIds(5n)).toEqual([5n]);
});

test('team company members check', () => {
  expect(
    checkTeamCompanyMembers({ companyId: null, members: [{ userCompanyIds: [] }] }),
  ).toBeNull();
  expect(
    checkTeamCompanyMembers({ companyId: 2n, members: [{ userCompanyIds: [1n, 2n] }] }),
  ).toBeNull();
  expect(
    checkTeamCompanyMembers({ companyId: 2n, members: [{ userCompanyIds: [1n] }] }),
  ).not.toBeNull();
});

test('is favorite', () => {
  expect(computeIsFavorite([1n, 2n], 2n)).toBe(true);
  expect(computeIsFavorite([1n, 2n], 3n)).toBe(false);
});

test('favorite toggle', () => {
  expect(computeFavoriteUserIdsAfterToggle([1n], 2n, true)).toEqual([1n, 2n]);
  expect(computeFavoriteUserIdsAfterToggle([1n, 2n], 2n, false)).toEqual([1n]);
});

test('favorites with members', () => {
  expect(computeFavoriteUserIdsWithMembers([1n], [2n, 3n])).toEqual([1n, 2n, 3n]);
});

test('dashboard button default', () => {
  expect(DEFAULT_DASHBOARD_BUTTON_NAME).toBe('Big Pretty Button :)');
});

test('membership multi', () => {
  expect(computeIsMembershipMulti(true)).toBe(true);
  expect(MEMBERSHIP_MULTI_CONFIG_KEY).toBe('sales_team.membership_multi');
});

test('default team id heuristic', () => {
  const cand = (
    id: number,
    active = true,
    company: bigint | null = null,
    isMem = false,
    match = true,
  ) => ({
    id: BigInt(id),
    active,
    companyId: company,
    isMemberOrResponsible: isMem,
    matchesDomain: match,
  });
  const input = {
    userId: 1n,
    defaultTeamId: null,
    validCompanyIds: [null],
    myTeams: [cand(1, true, null, true, true)],
    allTeams: [cand(1, true, null, true, true)],
  };
  expect(computeDefaultTeamId(input)).toBe(1n);
});

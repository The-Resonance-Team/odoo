import { test, expect } from 'bun:test';
import {
  findMembershipDuplicates,
  hasMembershipDuplicates,
  checkMemberCompanyMembership,
  computeMemberUserCompanyIds,
  computeMemberIsMembershipMulti,
  computeUserInTeamsIds,
  computeMemberWarning,
  computeTeamMemberWarning,
  computeMembershipsToArchive,
} from '../index';

test('duplicate detection', () => {
  const self = [{ id: 1n, userId: 10n, teamId: 1n, active: true }];
  const existing = [{ id: 2n, userId: 10n, teamId: 1n, active: true }];
  expect(hasMembershipDuplicates(self, existing)).toBe(true);
  expect(findMembershipDuplicates(self, existing).length).toBe(1);
});

test('no duplicate', () => {
  const self = [{ id: 1n, userId: 10n, teamId: 1n, active: true }];
  const existing = [{ id: 2n, userId: 10n, teamId: 2n, active: true }];
  expect(hasMembershipDuplicates(self, existing)).toBe(false);
});

test('member company membership check', () => {
  expect(checkMemberCompanyMembership(null, [])).toBeNull();
  expect(checkMemberCompanyMembership(2n, [1n, 2n])).toBeNull();
  expect(checkMemberCompanyMembership(2n, [1n])).not.toBeNull();
});

test('member user company ids', () => {
  expect(computeMemberUserCompanyIds(2n, [1n, 3n])).toEqual([2n]);
  expect(computeMemberUserCompanyIds(null, [1n, 3n])).toEqual([1n, 3n]);
});

test('member is membership multi', () => {
  expect(computeMemberIsMembershipMulti(false)).toBe(false);
});

test('user in teams ids', () => {
  expect(
    computeUserInTeamsIds({
      isMembershipMulti: true,
      otherMembershipUserIds: [1n],
      currentTeamMemberIds: [],
      defaultTeamMemberIds: [],
      allUserIds: [],
      hasCurrentTeam: false,
      hasDefaultTeam: false,
    }),
  ).toEqual([]);
  expect(
    computeUserInTeamsIds({
      isMembershipMulti: false,
      otherMembershipUserIds: [5n],
      currentTeamMemberIds: [],
      defaultTeamMemberIds: [],
      allUserIds: [],
      hasCurrentTeam: false,
      hasDefaultTeam: false,
    }),
  ).toEqual([5n]);
  expect(
    computeUserInTeamsIds({
      isMembershipMulti: false,
      otherMembershipUserIds: null,
      currentTeamMemberIds: [7n],
      defaultTeamMemberIds: [],
      allUserIds: [],
      hasCurrentTeam: true,
      hasDefaultTeam: false,
    }),
  ).toEqual([7n]);
  expect(
    computeUserInTeamsIds({
      isMembershipMulti: false,
      otherMembershipUserIds: null,
      currentTeamMemberIds: [],
      defaultTeamMemberIds: [],
      allUserIds: [9n],
      hasCurrentTeam: false,
      hasDefaultTeam: false,
    }),
  ).toEqual([9n]);
});

test('member warning', () => {
  expect(
    computeMemberWarning({
      isMembershipMulti: true,
      active: true,
      otherTeamIds: [1n],
      otherTeamNames: ['T'],
      userName: 'U',
    }),
  ).toBeNull();
  expect(
    computeMemberWarning({
      isMembershipMulti: false,
      active: false,
      otherTeamIds: [1n],
      otherTeamNames: ['T'],
      userName: 'U',
    }),
  ).toBeNull();
  expect(
    computeMemberWarning({
      isMembershipMulti: false,
      active: true,
      otherTeamIds: [],
      otherTeamNames: [],
      userName: 'U',
    }),
  ).toBeNull();
  expect(
    computeMemberWarning({
      isMembershipMulti: false,
      active: true,
      otherTeamIds: [1n],
      otherTeamNames: ['T'],
      userName: 'U',
    }),
  ).toContain('U');
});

test('team member warning', () => {
  expect(
    computeTeamMemberWarning({
      isMembershipMulti: false,
      teamMemberUserIds: [],
      otherMemberships: [{ userId: 1n, teamName: 'T2' }],
    }),
  ).toContain('T2');
});

test('synchronize memberships', () => {
  const existing = [
    { id: 1n, userId: 10n, teamId: 1n, active: true },
    { id: 2n, userId: 10n, teamId: 2n, active: true },
  ];
  const toArchive = computeMembershipsToArchive({
    newPairs: [{ userId: 10n, teamId: 2n }],
    existing,
  });
  expect(toArchive).toEqual([1n]);
});

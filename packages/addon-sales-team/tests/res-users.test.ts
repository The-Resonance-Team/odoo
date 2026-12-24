import { test, expect } from 'bun:test';
import { computeUserCrmTeamIds, computeSaleTeamId, planCrmTeamIdsSearch } from '../index';

test('user crm team ids', () => {
  const memberships = [
    { teamId: 1n, active: true, createDate: new Date(), id: 1n },
    { teamId: 1n, active: true, createDate: new Date(), id: 2n },
    { teamId: 2n, active: false, createDate: new Date(), id: 3n },
  ];
  expect(computeUserCrmTeamIds(memberships)).toEqual([1n]);
});

test('sale team id', () => {
  const d1 = new Date('2020-01-01');
  const d2 = new Date('2021-01-01');
  const memberships = [
    { teamId: 2n, active: true, createDate: d2, id: 2n },
    { teamId: 1n, active: true, createDate: d1, id: 1n },
  ];
  expect(computeSaleTeamId(memberships)).toBe(1n);
  expect(computeSaleTeamId([])).toBeNull();
});

test('search plan', () => {
  expect(planCrmTeamIdsSearch([1n, 2n]).mode).toBe('ids');
  const big = Array.from({ length: 10000 }, (_, i) => BigInt(i));
  expect(planCrmTeamIdsSearch(big).mode).toBe('domain');
});

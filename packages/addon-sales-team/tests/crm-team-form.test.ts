import { test, expect } from 'bun:test';
import { canExecuteActivateMultiMembership, ACTIVATE_MULTI_MEMBERSHIP_ACTION } from '../index';

test('activate multi membership permission', () => {
  expect(canExecuteActivateMultiMembership(true)).toBe(true);
  expect(canExecuteActivateMultiMembership(false)).toBe(false);
  expect(ACTIVATE_MULTI_MEMBERSHIP_ACTION).toBe('crm_team_activate_multi_membership');
});

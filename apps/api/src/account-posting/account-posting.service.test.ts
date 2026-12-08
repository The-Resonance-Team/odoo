import { describe, expect, test } from 'bun:test';

import type { MoveAction, MoveState } from '@odoo/addon-account';
import { CAPABILITIES, type Capability, type Principal } from '@odoo/pkg-access';

import { AccountPostingService } from './account-posting.service';

const COMPANY = 7n;

function principal(overrides: Partial<Principal> = {}): Principal {
  return {
    userId: 42n,
    companyIds: [COMPANY],
    capabilities: [...CAPABILITIES],
    ...overrides,
  };
}

const service = new AccountPostingService();

function move(state: MoveState, companyId = COMPANY) {
  return { state, companyId };
}

/** Every legal posting action and the one capability it needs. */
const REQUIRED_CAPABILITY: readonly (readonly [MoveState, MoveAction, Capability])[] = [
  ['draft', 'post', 'accounting.postEntry'],
  ['draft', 'cancel', 'accounting.postEntry'],
  ['posted', 'resetToDraft', 'accounting.resetToDraft'],
  ['posted', 'cancel', 'accounting.resetToDraft'],
  ['posted', 'reverse', 'accounting.reverseEntry'],
  ['cancel', 'resetToDraft', 'accounting.resetToDraft'],
];

describe('AccountPostingService', () => {
  for (const [state, action, capability] of REQUIRED_CAPABILITY) {
    test(`${action} from ${state} needs ${capability}`, () => {
      expect(service.authorize(principal(), move(state), action)).toEqual({
        allowed: true,
        capability,
      });

      const without = CAPABILITIES.filter((candidate) => candidate !== capability);
      expect(service.plan(principal({ capabilities: without }), move(state), action)).toEqual({
        allowed: false,
        action,
        from: state,
        reason: 'not_authorized',
      });
    });
  }

  test('cancelling a posted move does not accept postEntry in place of resetToDraft', () => {
    const onlyPost = principal({ capabilities: ['accounting.postEntry'] });
    expect(service.plan(onlyPost, move('posted'), 'cancel')).toEqual({
      allowed: false,
      action: 'cancel',
      from: 'posted',
      reason: 'not_authorized',
    });
  });

  test('cancelling a draft move does not accept resetToDraft in place of postEntry', () => {
    const onlyReset = principal({ capabilities: ['accounting.resetToDraft'] });
    expect(service.plan(onlyReset, move('draft'), 'cancel')).toEqual({
      allowed: false,
      action: 'cancel',
      from: 'draft',
      reason: 'not_authorized',
    });
  });

  test('a company outside the principal scope denies the action', () => {
    expect(service.plan(principal(), move('draft', COMPANY + 1n), 'post')).toEqual({
      allowed: false,
      action: 'post',
      from: 'draft',
      reason: 'not_authorized',
    });
  });

  test('an empty company scope denies the action', () => {
    expect(service.plan(principal({ companyIds: [] }), move('draft'), 'post')).toEqual({
      allowed: false,
      action: 'post',
      from: 'draft',
      reason: 'not_authorized',
    });
  });

  test('an illegal transition stays illegal with every capability', () => {
    expect(service.plan(principal(), move('posted'), 'post')).toEqual({
      allowed: false,
      action: 'post',
      from: 'posted',
      reason: 'illegal_transition',
    });
  });

  test('a posted move cannot be edited but can be reversed or reset', () => {
    const posted = move('posted');
    expect(service.plan(principal(), posted, 'reverse')).toEqual({
      allowed: true,
      action: 'reverse',
      from: 'posted',
      to: 'posted',
      reversalState: 'draft',
    });
    expect(service.plan(principal(), posted, 'resetToDraft')).toEqual({
      allowed: true,
      action: 'resetToDraft',
      from: 'posted',
      to: 'draft',
      reversalState: null,
    });
  });
});

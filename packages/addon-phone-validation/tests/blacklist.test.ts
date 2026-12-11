import { describe, expect, test } from 'bun:test';

import {
  type BlacklistEntry,
  collectPortalNumbersToBlacklist,
  planBlacklistAdd,
  planBlacklistCreate,
  planBlacklistRemove,
  sanitizeBlacklistSearch,
  sanitizeBlacklistWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/phone_validation/models/phone_blacklist.py
//   create :24-59, write :61-68, _search_number :70-76, _add :82-102,
//   _remove :108-127; and res_users.py _deactivate_portal_user :10-31.
// Odoo test case: addons/phone_validation/tests/test_phonenumbers_blacklist.py
//   test_sanitize_search (the sanitize step; the ORM search is the caller's).

const stripSpaces = (number: string): string => number.replace(/\s/g, '');

describe('planBlacklistCreate', () => {
  test('numbers are sanitized, deduplicated and split into activate/create', () => {
    const existing: BlacklistEntry[] = [
      { id: 1, number: '+324701122', active: false },
      { id: 2, number: '+324703344', active: true },
      { id: 3, number: '+324705566', active: false },
    ];
    const plan = planBlacklistCreate(
      [
        { number: '+32 470 11 22' },
        { number: '+324701122' },
        { number: '+32 470 33 44', active: false },
        { number: '+32 470 55 66' },
      ],
      existing,
      stripSpaces,
    );
    expect(plan.orderedNumbers).toEqual(['+324701122', '+324703344', '+324705566']);
    expect(plan.activateIds).toEqual([1, 3]);
    expect(plan.toCreate).toEqual([]);
  });

  test('a missing number is created and an inactive kept-inactive one stays inactive', () => {
    const existing: BlacklistEntry[] = [{ id: 7, number: '+324709988', active: false }];
    const plan = planBlacklistCreate(
      [{ number: '+324709988', active: false }, { number: '+324700000' }],
      existing,
      stripSpaces,
    );
    expect(plan.activateIds).toEqual([]);
    expect(plan.toCreate).toEqual([{ number: '+324700000' }]);
    expect(plan.orderedNumbers).toEqual(['+324709988', '+324700000']);
  });
});

describe('sanitizeBlacklistWrite', () => {
  test('a written number is sanitized', () => {
    expect(sanitizeBlacklistWrite({ number: '+32 470 11 22' }, stripSpaces)).toEqual({
      number: '+324701122',
    });
  });

  test('other values are kept', () => {
    expect(sanitizeBlacklistWrite({ active: 'true' }, stripSpaces)).toEqual({ active: 'true' });
  });
});

describe('sanitizeBlacklistSearch', () => {
  const sanitize = (number: string): string | null =>
    number.replace(/\s/g, '').startsWith('+') ? number.replace(/\s/g, '') : null;

  test('in values are each sanitized', () => {
    // test_sanitize_search: search '+917 5896 32587' finds the stored '+917589632587'
    expect(
      sanitizeBlacklistSearch({ operator: 'in', value: ['+917 5896 32587'] }, sanitize),
    ).toEqual({ operator: 'in', value: ['+917589632587'] });
  });

  test('a single value is sanitized', () => {
    expect(sanitizeBlacklistSearch({ operator: '=', value: '+917 5896 32587' }, sanitize)).toEqual({
      operator: '=',
      value: '+917589632587',
    });
  });

  test('an unsanitizable value is searched unchanged', () => {
    expect(sanitizeBlacklistSearch({ operator: '=', value: 'not a number' }, sanitize)).toEqual({
      operator: '=',
      value: 'not a number',
    });
  });
});

describe('planBlacklistAdd', () => {
  test('existing entries are reused and missing numbers are new', () => {
    const existing: BlacklistEntry[] = [{ id: 1, number: '+1', active: false }];
    expect(planBlacklistAdd(['+1', '+2'], existing)).toEqual({
      existingIds: [1],
      toCreate: ['+1', '+2'],
      newNumbers: ['+2'],
    });
  });
});

describe('planBlacklistRemove', () => {
  test('existing entries are archived and missing numbers created inactive', () => {
    const existing: BlacklistEntry[] = [{ id: 1, number: '+1', active: true }];
    expect(planBlacklistRemove(['+1', '+3'], existing)).toEqual({
      archiveIds: [1],
      toCreateInactive: ['+3'],
    });
  });
});

describe('collectPortalNumbersToBlacklist', () => {
  test('each formattable number maps to its user and a later user wins', () => {
    const numbers = collectPortalNumbersToBlacklist(
      [
        { id: 1, formattedNumbers: { mobile: '+324700001', phone: null } },
        { id: 2, formattedNumbers: { mobile: '+324700001', phone: '+324700002' } },
      ],
      ['mobile', 'phone'],
    );
    expect([...numbers.entries()]).toEqual([
      ['+324700001', 2],
      ['+324700002', 2],
    ]);
  });
});

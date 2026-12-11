import { describe, expect, test } from 'bun:test';

import {
  computeAliasCreationValues,
  computeTeamEquipmentCount,
  computeTodoRequestCounts,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.team at lines 531-553.

describe('computeTodoRequestCounts (_compute_todo_requests, :531-540)', () => {
  const rows = [
    { scheduleYear: 2026, priority: '3', state: 'normal', count: 2 },
    { scheduleYear: 2026, priority: '1', state: 'changes_requested', count: 3 },
    { scheduleYear: null, priority: '3', state: 'approved', count: 1 },
  ];

  test('the dashboard counts split the read-group rows', () => {
    expect(computeTodoRequestCounts(rows)).toEqual({
      todoRequestCount: 6,
      todoRequestCountDate: 5,
      todoRequestCountHighPriority: 3,
      todoRequestCountChangesRequested: 3,
      todoRequestCountUnscheduled: 1,
    });
  });

  test('no rows count zero', () => {
    expect(computeTodoRequestCounts([])).toEqual({
      todoRequestCount: 0,
      todoRequestCountDate: 0,
      todoRequestCountHighPriority: 0,
      todoRequestCountChangesRequested: 0,
      todoRequestCountUnscheduled: 0,
    });
  });
});

describe('computeTeamEquipmentCount (_compute_equipment, :543-545)', () => {
  test('the one2many length is the count', () => {
    expect(computeTeamEquipmentCount([1n, 2n, 3n])).toBe(3);
    expect(computeTeamEquipmentCount([])).toBe(0);
  });
});

describe('computeAliasCreationValues (_alias_get_creation_values, :547-553)', () => {
  test('the request model is always set', () => {
    expect(
      computeAliasCreationValues({
        id: null,
        requestModelId: 42n,
        aliasDefaults: {},
      }),
    ).toEqual({ aliasModelId: 42n });
  });

  test('an existing team merges its id into the defaults', () => {
    expect(
      computeAliasCreationValues({
        id: 5n,
        requestModelId: 42n,
        aliasDefaults: { priority: '2' },
      }),
    ).toEqual({ aliasModelId: 42n, aliasDefaults: { priority: '2', maintenance_team_id: 5n } });
  });

  test('the input defaults are not mutated', () => {
    const aliasDefaults = { priority: '2' };
    computeAliasCreationValues({ id: 5n, requestModelId: 42n, aliasDefaults });
    expect(aliasDefaults).toEqual({ priority: '2' });
  });
});

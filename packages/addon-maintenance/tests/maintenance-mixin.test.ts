import { describe, expect, test } from 'bun:test';

import {
  computeMaintenanceCounts,
  computeMaintenanceRequestStats,
  computeMixinTeamId,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.mixin at lines 89-110. Odoo cases:
// addons/maintenance/tests/test_maintenance.py
// (test_done_maintenance_no_close_or_schedule_date) and
// addons/maintenance/tests/test_maintenance_multicompany.py.

describe('computeMixinTeamId (_compute_maintenance_team_id, :89-92)', () => {
  test('a team of the same company is kept', () => {
    expect(computeMixinTeamId({ teamId: 3n, teamCompanyId: 1n, companyId: 1n })).toBe(3n);
  });

  test('a team of another company is cleared (multi-company)', () => {
    // test_00_equipment_multicompany_user: company A team vs company B record.
    expect(computeMixinTeamId({ teamId: 3n, teamCompanyId: 1n, companyId: 2n })).toBeNull();
  });

  test('a team without a company is kept', () => {
    expect(computeMixinTeamId({ teamId: 3n, teamCompanyId: null, companyId: 2n })).toBe(3n);
  });
});

describe('computeMaintenanceRequestStats (_compute_maintenance_request, :95-104)', () => {
  const failure = (
    overrides: Partial<Parameters<typeof computeMaintenanceRequestStats>[0][number]>,
  ) => ({
    maintenanceType: 'corrective',
    state: 'done',
    scheduleDate: '2026-01-11 08:00:00',
    createDate: '2026-01-10 08:00:00',
    closeDate: '2026-01-15',
    ...overrides,
  });

  test('one failure: MTTR is the repair days, MTBF the days since the effective date', () => {
    expect(computeMaintenanceRequestStats([failure({})], '2026-01-01')).toEqual({
      mttr: 4,
      latestFailureDate: '2026-01-11',
      mtbf: 10,
      estimatedNextFailure: '2026-01-21',
    });
  });

  test('averages truncate like the Integer field conversion', () => {
    const second = failure({
      scheduleDate: '2026-01-21 08:00:00',
      closeDate: '2026-01-24',
    });
    expect(computeMaintenanceRequestStats([failure({}), second], '2026-01-01')).toEqual({
      // (4 + 3) / 2 = 3.5 -> 3, (20) / 2 = 10
      mttr: 3,
      latestFailureDate: '2026-01-21',
      mtbf: 10,
      estimatedNextFailure: '2026-01-31',
    });
  });

  test('only done corrective requests are failures', () => {
    const rows = [
      failure({ state: 'normal' }),
      failure({ maintenanceType: 'preventive' }),
      failure({ state: 'cancelled' }),
    ];
    expect(computeMaintenanceRequestStats(rows, '2026-01-01')).toEqual({
      mttr: 0,
      latestFailureDate: null,
      mtbf: 0,
      estimatedNextFailure: null,
    });
  });

  test('a missing close date counts zero repair days', () => {
    // test_done_maintenance_no_close_or_schedule_date forces both dates off.
    expect(computeMaintenanceRequestStats([failure({ closeDate: null })], '2026-01-01').mttr).toBe(
      0,
    );
  });

  test('a missing schedule date falls back to the create date', () => {
    const stats = computeMaintenanceRequestStats(
      [failure({ scheduleDate: null, createDate: '2026-01-05 12:00:00' })],
      '2026-01-01',
    );
    expect(stats.latestFailureDate).toBe('2026-01-05');
  });

  test('a zero MTBF estimates no next failure', () => {
    const stats = computeMaintenanceRequestStats([failure({})], '2026-01-11');
    expect(stats.mtbf).toBe(0);
    expect(stats.estimatedNextFailure).toBeNull();
  });
});

describe('computeMaintenanceCounts (_compute_maintenance_count, :107-110)', () => {
  test('open excludes done and cancelled', () => {
    expect(computeMaintenanceCounts(['normal', 'done', 'approved', 'cancelled'])).toEqual({
      maintenanceCount: 4,
      maintenanceOpenCount: 2,
    });
  });

  test('no requests count zero', () => {
    expect(computeMaintenanceCounts([])).toEqual({
      maintenanceCount: 0,
      maintenanceOpenCount: 0,
    });
  });
});

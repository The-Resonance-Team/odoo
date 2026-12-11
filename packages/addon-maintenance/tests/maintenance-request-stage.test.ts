import { describe, expect, test } from 'bun:test';

import {
  computeDefaultTeamId,
  computeMaintenanceTeamId,
  computeStageSearchDomain,
  computeUserIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.request at lines 260-276, 368-387 and 495-502.
// Odoo case: addons/maintenance/tests/test_maintenance_multicompany.py
// (test_00_equipment_multicompany_user) for the company restrictions.

describe('computeDefaultTeamId (_get_default_team_id, :260-276)', () => {
  const teams = [
    { id: 1n, companyId: 1n },
    { id: 2n, companyId: 2n },
    { id: 3n, companyId: null },
  ];

  test('the first valid stage team wins', () => {
    expect(
      computeDefaultTeamId({
        stageId: 9n,
        stageTeams: [
          { id: 5n, companyId: 2n },
          { id: 6n, companyId: null },
        ],
        companyId: 1n,
        teams,
      }),
    ).toBe(6n);
  });

  test('a stage team without a company is valid for every company', () => {
    expect(
      computeDefaultTeamId({
        stageId: 9n,
        stageTeams: [{ id: 6n, companyId: null }],
        companyId: 1n,
        teams,
      }),
    ).toBe(6n);
  });

  test('without a valid stage team the company team is used', () => {
    expect(
      computeDefaultTeamId({
        stageId: 9n,
        stageTeams: [{ id: 5n, companyId: 2n }],
        companyId: 1n,
        teams,
      }),
    ).toBe(1n);
  });

  test('without a company team the first team is used', () => {
    expect(computeDefaultTeamId({ companyId: 9n, teams })).toBe(1n);
  });

  test('no team gives the empty recordset', () => {
    expect(computeDefaultTeamId({ companyId: 1n, teams: [] })).toBeNull();
  });
});

describe('computeMaintenanceTeamId (_compute_maintenance_team_id, :368-375)', () => {
  const teamCompanyIds = new Map<bigint, bigint | null>([
    [1n, 1n],
    [2n, 2n],
    [3n, null],
  ]);

  test('the equipment team wins over the current team', () => {
    expect(
      computeMaintenanceTeamId({
        equipmentTeamId: 2n,
        maintenanceTeamId: 1n,
        companyId: 2n,
        teamCompanyIds,
      }),
    ).toBe(2n);
  });

  test('a team of another company is cleared (multi-company)', () => {
    expect(
      computeMaintenanceTeamId({
        equipmentTeamId: null,
        maintenanceTeamId: 1n,
        companyId: 2n,
        teamCompanyIds,
      }),
    ).toBeNull();
  });

  test('a team without a company is kept', () => {
    expect(
      computeMaintenanceTeamId({
        equipmentTeamId: null,
        maintenanceTeamId: 3n,
        companyId: 2n,
        teamCompanyIds,
      }),
    ).toBe(3n);
  });

  test('no team stays empty', () => {
    expect(
      computeMaintenanceTeamId({
        equipmentTeamId: null,
        maintenanceTeamId: null,
        companyId: 2n,
        teamCompanyIds,
      }),
    ).toBeNull();
  });
});

describe('computeUserIds (_compute_user_ids, :378-387)', () => {
  const userCompanyIds = new Map<bigint, readonly bigint[]>([
    [1n, [1n]],
    [2n, [1n, 2n]],
    [3n, [2n]],
  ]);

  test('the equipment technician is added to the technicians', () => {
    expect(
      computeUserIds({
        userIds: [1n],
        hasEquipment: true,
        equipmentTechnicianId: 2n,
        categoryTechnicianId: 3n,
        companyId: null,
        userCompanyIds,
      }),
    ).toEqual([1n, 2n]);
  });

  test('the category technician is the fallback', () => {
    expect(
      computeUserIds({
        userIds: [],
        hasEquipment: true,
        equipmentTechnicianId: null,
        categoryTechnicianId: 3n,
        companyId: null,
        userCompanyIds,
      }),
    ).toEqual([3n]);
  });

  test('an existing technician is not duplicated', () => {
    expect(
      computeUserIds({
        userIds: [2n],
        hasEquipment: true,
        equipmentTechnicianId: 2n,
        categoryTechnicianId: null,
        companyId: null,
        userCompanyIds,
      }),
    ).toEqual([2n]);
  });

  test('the users are restricted to the request company (multi-company)', () => {
    expect(
      computeUserIds({
        userIds: [1n, 2n, 3n],
        hasEquipment: false,
        equipmentTechnicianId: null,
        categoryTechnicianId: null,
        companyId: 2n,
        userCompanyIds,
      }),
    ).toEqual([2n, 3n]);
  });

  test('without equipment or company the users pass through', () => {
    expect(
      computeUserIds({
        userIds: [3n, 1n],
        hasEquipment: false,
        equipmentTechnicianId: 2n,
        categoryTechnicianId: null,
        companyId: null,
        userCompanyIds,
      }),
    ).toEqual([3n, 1n]);
  });
});

describe('computeStageSearchDomain (_read_group_stage_ids, :495-502)', () => {
  test('without a team the domain is empty', () => {
    expect(computeStageSearchDomain(null)).toEqual([]);
  });

  test('with a team, unassigned stages plus the team stages', () => {
    expect(computeStageSearchDomain(4n)).toEqual([
      '|',
      ['maintenance_team_ids', '=', false],
      ['maintenance_team_ids', 'in', [4n]],
    ]);
  });
});

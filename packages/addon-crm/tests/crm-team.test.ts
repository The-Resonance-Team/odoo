import { describe, expect, test } from 'bun:test';

import {
  computeAssignmentMax,
  computeDashboardButtonName,
  computeLeadAllAssignedMonthCount,
  computeShowAssignmentMax,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_team.py.
// assignment_max: :53-56, show_assignment_max: :58-66,
// lead_all_assigned_month_count: :95-99, dashboard button name: :778-781.
// Base dashboard name: odoo-old/addons/sales_team/models/crm_team.py:215-220.

describe('computeAssignmentMax (_compute_assignment_max, crm_team.py:53-56)', () => {
  // Odoo case: odoo-old/addons/crm/tests/test_crm_lead_assignment.py:43-44
  // (assertInitialData).
  test('sales team 1 sums 45 + 15 + 15 = 75', () => {
    expect(
      computeAssignmentMax([{ assignmentMax: 45 }, { assignmentMax: 15 }, { assignmentMax: 15 }]),
    ).toBe(75);
  });

  test('the convert team sums 30 + 60 = 90', () => {
    expect(computeAssignmentMax([{ assignmentMax: 30 }, { assignmentMax: 60 }])).toBe(90);
  });

  test('the three-team total from the assignment test is 300', () => {
    // Odoo case: odoo-old/addons/crm/tests/test_crm_lead_assignment.py:483.
    // sales_team_1 (45 + 15 + 15) + sales_team_convert (30 + 60)
    // + sales_team_3 (60 + 60 + 15).
    const teamTotals = [
      computeAssignmentMax([{ assignmentMax: 45 }, { assignmentMax: 15 }, { assignmentMax: 15 }]),
      computeAssignmentMax([{ assignmentMax: 30 }, { assignmentMax: 60 }]),
      computeAssignmentMax([{ assignmentMax: 60 }, { assignmentMax: 60 }, { assignmentMax: 15 }]),
    ];
    expect(teamTotals.reduce((total, teamTotal) => total + teamTotal, 0)).toBe(300);
  });

  test('no members is zero capacity', () => {
    expect(computeAssignmentMax([])).toBe(0);
  });
});

describe('computeShowAssignmentMax (_compute_show_assignment_max, crm_team.py:58-66)', () => {
  test('all members below the quota show the capacity input', () => {
    expect(computeShowAssignmentMax([{ assignmentMax: 45 }, { assignmentMax: 15 }])).toBe(true);
  });

  test('a member at the quota hides it', () => {
    // :63 member.assignment_max >= MEMBER_MAX_LEAD_ASSIGNMENT_QUOTA.
    expect(computeShowAssignmentMax([{ assignmentMax: 30000 }])).toBe(false);
  });

  test('a member above the quota hides it', () => {
    expect(computeShowAssignmentMax([{ assignmentMax: 45000 }])).toBe(false);
  });

  test('an explicit quota is honoured', () => {
    expect(computeShowAssignmentMax([{ assignmentMax: 100 }], 100)).toBe(false);
    expect(computeShowAssignmentMax([{ assignmentMax: 99 }], 100)).toBe(true);
  });
});

describe('computeLeadAllAssignedMonthCount (_compute_lead_all_assigned_month_count, crm_team.py:95-99)', () => {
  test('the monthly count sums the members and compares strictly', () => {
    expect(
      computeLeadAllAssignedMonthCount({
        members: [{ leadMonthCount: 2 }, { leadMonthCount: 3 }],
        assignmentMax: 5,
      }),
    ).toEqual({ leadAllAssignedMonthCount: 5, leadAllAssignedMonthExceeded: false });
  });

  test('one lead above the capacity is exceeded', () => {
    // :99 exceeded = count > assignment_max.
    expect(
      computeLeadAllAssignedMonthCount({
        members: [{ leadMonthCount: 2 }, { leadMonthCount: 3 }],
        assignmentMax: 4,
      }),
    ).toEqual({ leadAllAssignedMonthCount: 5, leadAllAssignedMonthExceeded: true });
  });

  test('no members is zero and not exceeded', () => {
    expect(computeLeadAllAssignedMonthCount({ members: [], assignmentMax: 0 })).toEqual({
      leadAllAssignedMonthCount: 0,
      leadAllAssignedMonthExceeded: false,
    });
  });
});

describe('computeDashboardButtonName (_compute_dashboard_button_name, crm_team.py:778-781)', () => {
  test('a team using opportunities shows Pipeline', () => {
    expect(
      computeDashboardButtonName({ useOpportunities: true, baseName: 'Big Pretty Button :)' }),
    ).toBe('Pipeline');
  });

  test('a team without opportunities keeps the base name', () => {
    // Base compute: sales_team crm_team.py:215-220.
    expect(
      computeDashboardButtonName({ useOpportunities: false, baseName: 'Big Pretty Button :)' }),
    ).toBe('Big Pretty Button :)');
  });
});

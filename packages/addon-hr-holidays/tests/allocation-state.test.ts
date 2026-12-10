import { describe, expect, test } from 'bun:test';
import {
  checkApprovalUpdate,
  getNextStatesByState,
  getResponsibleForApproval,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:1020-1065
// (_get_next_states_by_state).
describe('getNextStatesByState', () => {
  test('an officer can move between every state', () => {
    const states = getNextStatesByState({
      validationType: 'both',
      isOfficer: true,
      isTimeOffManager: false,
    });
    expect([...states.confirm].sort()).toEqual(['refuse', 'validate', 'validate1']);
    expect([...states.validate1].sort()).toEqual(['confirm', 'refuse', 'validate']);
    expect([...states.validate].sort()).toEqual(['confirm', 'refuse']);
    expect([...states.refuse].sort()).toEqual(['confirm', 'validate', 'validate1']);
  });

  test('a manager follows the validation type', () => {
    const manager = getNextStatesByState({
      validationType: 'manager',
      isOfficer: false,
      isTimeOffManager: true,
    });
    expect([...manager.confirm].sort()).toEqual(['refuse', 'validate']);
    expect([...manager.validate].sort()).toEqual(['refuse']);
    expect([...manager.refuse].sort()).toEqual(['validate']);
    expect([...manager.validate1]).toEqual([]);

    const both = getNextStatesByState({
      validationType: 'both',
      isOfficer: false,
      isTimeOffManager: true,
    });
    expect([...both.confirm].sort()).toEqual(['refuse', 'validate1']);
    expect([...both.validate1].sort()).toEqual(['refuse']);

    const hr = getNextStatesByState({
      validationType: 'hr',
      isOfficer: false,
      isTimeOffManager: true,
    });
    expect([...hr.confirm]).toEqual([]);
    expect([...hr.validate]).toEqual([]);
  });

  test('a type without validation is approved directly from confirm', () => {
    const states = getNextStatesByState({
      validationType: 'no_validation',
      isOfficer: false,
      isTimeOffManager: false,
    });
    expect([...states.confirm]).toEqual(['validate']);
  });
});

// Odoo 20 source: hr_leave_allocation.py:1333-1355 (_get_responsible_for_approval).
describe('getResponsibleForApproval', () => {
  test('the manager branch prefers the leave manager, then the parent user, then HR', () => {
    expect(
      getResponsibleForApproval({
        validationType: 'manager',
        state: 'confirm',
        employeeLeaveManagerId: 1n,
        employeeParentUserId: 2n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 1n, source: 'leave_manager' });
    expect(
      getResponsibleForApproval({
        validationType: 'manager',
        state: 'confirm',
        employeeParentUserId: 2n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 2n, source: 'parent_user' });
    expect(
      getResponsibleForApproval({
        validationType: 'manager',
        state: 'confirm',
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 3n, source: 'hr_responsible' });
  });

  test('the both validation type uses the manager before the first approval and HR after', () => {
    expect(
      getResponsibleForApproval({
        validationType: 'both',
        state: 'confirm',
        employeeLeaveManagerId: 1n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 1n, source: 'leave_manager' });
    expect(
      getResponsibleForApproval({
        validationType: 'both',
        state: 'validate1',
        employeeLeaveManagerId: 1n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 3n, source: 'hr_responsible' });
    expect(
      getResponsibleForApproval({
        validationType: 'both',
        state: 'validate',
        employeeLeaveManagerId: 1n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: null, source: null });
  });

  test('the HR validation type uses the HR responsible', () => {
    expect(
      getResponsibleForApproval({
        validationType: 'hr',
        state: 'confirm',
        employeeLeaveManagerId: 1n,
        employeeHrResponsibleId: 3n,
      }),
    ).toEqual({ userId: 3n, source: 'hr_responsible' });
    expect(getResponsibleForApproval({ validationType: 'hr', state: 'confirm' })).toEqual({
      userId: null,
      source: null,
    });
  });
});

// Odoo 20 source: hr_leave_allocation.py:1236-1293 (_check_approval_update).
describe('checkApprovalUpdate', () => {
  const base = {
    validationType: 'manager' as const,
    isOfficer: false,
    isTimeOffManager: true,
    isSuperuser: false,
    isAdministrator: false,
    currentEmployeeId: 9n,
    employeeId: 8n,
    state: 'confirm' as const,
    targetState: 'validate' as const,
    canWrite: true,
  };

  test('the superuser can do everything', () => {
    expect(checkApprovalUpdate({ ...base, isSuperuser: true })).toEqual({
      allowed: true,
      error: null,
    });
  });

  test('doing the same action twice is refused', () => {
    expect(checkApprovalUpdate({ ...base, targetState: 'confirm' })).toEqual({
      allowed: false,
      error: "You can't do the same action twice.",
    });
  });

  test('only an administrator can approve its own allocation', () => {
    expect(checkApprovalUpdate({ ...base, employeeId: 9n })).toEqual({
      allowed: false,
      error: 'Only a time off Administrator can approve/refuse their own requests.',
    });
    expect(checkApprovalUpdate({ ...base, employeeId: 9n, isAdministrator: true }).allowed).toBe(
      true,
    );
    // A type without validation skips the self-approval rule.
    expect(
      checkApprovalUpdate({ ...base, employeeId: 9n, validationType: 'no_validation' }).allowed,
    ).toBe(true);
  });

  test('unreachable states carry Odoo messages', () => {
    expect(checkApprovalUpdate({ ...base, targetState: 'validate1' })).toEqual({
      allowed: false,
      error: "You can't approve a validated allocation.",
    });
    expect(
      checkApprovalUpdate({ ...base, isTimeOffManager: false, targetState: 'validate' }),
    ).toEqual({
      allowed: false,
      error: 'Only a Time Off Officer/Manager can validate an allocation.',
    });
    expect(
      checkApprovalUpdate({
        ...base,
        validationType: 'hr',
        state: 'refuse',
        targetState: 'validate',
      }),
    ).toEqual({
      allowed: false,
      error: "You can't approve this refused allocation.",
    });
    expect(checkApprovalUpdate({ ...base, state: 'confirm', targetState: 'refuse' }).allowed).toBe(
      true,
    );
  });
});

import { describe, expect, test } from 'bun:test';

import { planOnsiteRegistrations } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_event/models/event_event.py:9-25
// and tests/test_onsite.py:20-39.

const employee = (id: bigint, workContactId: bigint | null) => ({ id, workContactId });

const base = {
  addEmployee: true,
  defaultEmployeeId: null,
  currentUserEmployeeId: 7n,
  employees: [employee(7n, 70n)],
  events: [{ id: 1n, registrationPartnerIds: [] as bigint[] }],
};

describe('planOnsiteRegistrations (create, :9-25)', () => {
  test('without the context flag nothing is registered', () => {
    expect(planOnsiteRegistrations({ ...base, addEmployee: false })).toEqual([]);
  });

  test("the current user's employee is registered (test_onsite_event_created_from_action)", () => {
    expect(planOnsiteRegistrations(base)).toEqual([{ partner_id: 70n, event_id: 1n }]);
  });

  test('default_employee_id wins over the current user employee', () => {
    expect(
      planOnsiteRegistrations({
        ...base,
        defaultEmployeeId: 8n,
        employees: [employee(7n, 70n), employee(8n, 80n)],
      }),
    ).toEqual([{ partner_id: 80n, event_id: 1n }]);
  });

  test('a falsy default (0) falls back to the user employee, like Python or', () => {
    expect(planOnsiteRegistrations({ ...base, defaultEmployeeId: 0n })).toEqual([
      { partner_id: 70n, event_id: 1n },
    ]);
  });

  test('an employee without a work contact is not registered', () => {
    expect(planOnsiteRegistrations({ ...base, employees: [employee(7n, null)] })).toEqual([]);
  });

  test('a default employee that cannot be found does not fall back to the user employee', () => {
    expect(planOnsiteRegistrations({ ...base, defaultEmployeeId: 8n })).toEqual([]);
  });

  test('a user without an employee registers nothing', () => {
    expect(planOnsiteRegistrations({ ...base, currentUserEmployeeId: null })).toEqual([]);
  });

  test('only events the partner is not registered to yet', () => {
    const values = planOnsiteRegistrations({
      ...base,
      events: [
        { id: 1n, registrationPartnerIds: [70n] },
        { id: 2n, registrationPartnerIds: [99n] },
        { id: 3n, registrationPartnerIds: [99n, 70n] },
        { id: 4n, registrationPartnerIds: [] },
      ],
    });
    expect(values).toEqual([
      { partner_id: 70n, event_id: 2n },
      { partner_id: 70n, event_id: 4n },
    ]);
  });

  test('no event gets a registration when the partner is registered everywhere', () => {
    expect(
      planOnsiteRegistrations({
        ...base,
        events: [
          { id: 1n, registrationPartnerIds: [70n] },
          { id: 2n, registrationPartnerIds: [70n, 99n] },
        ],
      }),
    ).toEqual([]);
  });
});

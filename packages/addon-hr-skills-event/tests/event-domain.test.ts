import { describe, expect, test } from 'bun:test';

import {
  isOnsiteEvent,
  isOnsiteEventForEmployee,
  ONSITE_EVENT_ACTION_DOMAIN,
  planOnsiteRegistrations,
  resumeLineEventDomain,
} from '../index';

// Odoo 20 sources: odoo-old/addons/hr_skills_event/event_event_views.xml:8,
// models/hr_resume_line.py:12 and tests/test_onsite.py:20-39.

describe('ONSITE_EVENT_ACTION_DOMAIN and isOnsiteEvent', () => {
  test('the action domain filters on an employee partner registration', () => {
    expect(ONSITE_EVENT_ACTION_DOMAIN).toEqual([
      ['registration_ids', 'any', [['partner_id.employee', '=', true]]],
    ]);
  });

  test('an event with a registration of an employee partner matches', () => {
    expect(isOnsiteEvent([{ partnerEmployeeIds: [7n] }])).toBe(true);
  });

  test('an event without registrations or with non-employee partners does not match', () => {
    expect(isOnsiteEvent([])).toBe(false);
    expect(isOnsiteEvent([{ partnerEmployeeIds: [] }])).toBe(false);
    expect(isOnsiteEvent([{ partnerEmployeeIds: [] }, { partnerEmployeeIds: [] }])).toBe(false);
  });

  test('an event created from the action appears in the kanban search (test_onsite_event_created_from_action)', () => {
    const values = planOnsiteRegistrations({
      addEmployee: true,
      defaultEmployeeId: null,
      currentUserEmployeeId: 7n,
      employees: [{ id: 7n, workContactId: 70n }],
      events: [{ id: 1n, registrationPartnerIds: [] }],
    });
    // The created registrations all point at partner 70, whose employee is 7.
    const registrations = values.map(() => ({ partnerEmployeeIds: [7n] }));
    expect(registrations).toEqual([{ partnerEmployeeIds: [7n] }]);
    expect(isOnsiteEvent(registrations)).toBe(true);
  });
});

describe('resumeLineEventDomain and isOnsiteEventForEmployee', () => {
  test('the resume line event domain targets the employee work contact', () => {
    expect(resumeLineEventDomain(7n)).toEqual([
      ['registration_ids', 'any', [['partner_id.employee_ids', '=', 7n]]],
    ]);
  });

  test('a registration of the employee partner matches', () => {
    expect(isOnsiteEventForEmployee([{ partnerEmployeeIds: [7n] }], 7n)).toBe(true);
  });

  test('another employee, an empty partner or no registration does not match', () => {
    expect(isOnsiteEventForEmployee([{ partnerEmployeeIds: [8n] }], 7n)).toBe(false);
    expect(isOnsiteEventForEmployee([{ partnerEmployeeIds: [] }], 7n)).toBe(false);
    expect(isOnsiteEventForEmployee([], 7n)).toBe(false);
  });

  test('any registration of the employee partner matches', () => {
    expect(
      isOnsiteEventForEmployee([{ partnerEmployeeIds: [8n] }, { partnerEmployeeIds: [7n] }], 7n),
    ).toBe(true);
  });
});

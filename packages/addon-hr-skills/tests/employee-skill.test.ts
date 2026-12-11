import { describe, expect, test } from 'bun:test';

import type { EmployeeSkillRef } from '../index';
import { getCurrentSkillsByEmployee } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_employee_skill.py
//   get_current_skills_by_employee :18-33.
// Odoo cases: hr_skills/tests/test_employee_skill.py setUpClass :98-132 and
//   test_same_certification_with_different_levels_but_same_dates_can_coexist
//   :458 (current_employee_skill_ids has 3 of 5 lines).

const TODAY = '2025-01-01';

function row(values: Partial<EmployeeSkillRef> & { id: bigint }): EmployeeSkillRef {
  return {
    employeeId: 1n,
    skillId: 10n,
    skillTypeIsCertification: false,
    validTo: null,
    ...values,
  };
}

describe('getCurrentSkillsByEmployee (hr_employee_skill.py:18-33)', () => {
  // The Odoo setUp table: Odoo (cert) 50% open, Odoo (cert) 20% ended
  // 2024-04-01, English A2 open, Arabic A2 open, Arabic A1 ended 2024-01-31.
  const setUpRows = [
    row({ id: 1n, skillId: 10n, skillTypeIsCertification: true }),
    row({ id: 2n, skillId: 10n, skillTypeIsCertification: true, validTo: '2024-04-01' }),
    row({ id: 3n, skillId: 11n }),
    row({ id: 4n, skillId: 12n }),
    row({ id: 5n, skillId: 12n, validTo: '2024-01-31' }),
  ];

  test('keeps the three current skills of the Odoo setup', () => {
    const current = getCurrentSkillsByEmployee(setUpRows, TODAY);
    expect(current.get(1n)).toEqual([1n, 3n, 4n]);
  });

  test('a regular skill with only expired rows is dropped', () => {
    const current = getCurrentSkillsByEmployee([row({ id: 7n, validTo: '2024-12-31' })], TODAY);
    expect(current.get(1n)).toEqual([]);
  });

  test('valid_to today is still valid (>= today)', () => {
    const current = getCurrentSkillsByEmployee([row({ id: 8n, validTo: TODAY })], TODAY);
    expect(current.get(1n)).toEqual([8n]);
  });

  test('an expired certification with no active row keeps the latest stop date', () => {
    // Odoo test test_create_scrum_50_and_edit_it_to_french_a1 :210-212: the
    // expired certification is shown when no valid one exists for the skill.
    const current = getCurrentSkillsByEmployee(
      [
        row({ id: 20n, skillTypeIsCertification: true, validTo: '2024-02-01' }),
        row({ id: 21n, skillTypeIsCertification: true, validTo: '2024-05-01' }),
        row({ id: 22n, skillTypeIsCertification: true, validTo: '2024-01-01' }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([21n]);
  });

  test('an active certification hides the expired ones', () => {
    // Odoo test test_duplicate_certifications_in_the_past_are_not_created
    // :487-489: current_employee_skill_ids is unchanged by a past certificate.
    const current = getCurrentSkillsByEmployee(
      [
        row({ id: 30n, skillTypeIsCertification: true }),
        row({ id: 31n, skillTypeIsCertification: true, validTo: '2024-01-01' }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([30n]);
  });

  test('groups per employee and appends the skills in group order', () => {
    const current = getCurrentSkillsByEmployee(
      [
        row({ id: 40n, employeeId: 1n, skillId: 10n }),
        row({ id: 41n, employeeId: 2n, skillId: 10n }),
        row({ id: 42n, employeeId: 1n, skillId: 11n }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([40n, 42n]);
    expect(current.get(2n)).toEqual([41n]);
  });
});

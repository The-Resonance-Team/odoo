import { describe, expect, test } from 'bun:test';

import {
  computeCertificationIds,
  computeCurrentEmployeeSkillIds,
  computeDisplayCertificationPage,
  computeEmployeeSkillIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_employee.py
//   _compute_current_employee_skill_ids :27-31
//   _compute_skill_ids                  :33-36
//   _compute_certification_ids          :38-41
//   _compute_display_certification_page :43-44

describe('computeCurrentEmployeeSkillIds (:27-31)', () => {
  const current = new Map<bigint, readonly bigint[]>([[1n, [10n, 11n]]]);

  test('reads the employee entry', () => {
    expect(computeCurrentEmployeeSkillIds(current, 1n)).toEqual([10n, 11n]);
  });

  test('a missing employee reads as empty, like the Odoo defaultdict', () => {
    expect(computeCurrentEmployeeSkillIds(current, 2n)).toEqual([]);
  });
});

describe('computeEmployeeSkillIds (:33-36)', () => {
  test('unions the skill ids without duplicates, first occurrence first', () => {
    // A many2one read over several records returns a recordset union
    // (odoo/orm/fields_relational.py:357-361).
    expect(
      computeEmployeeSkillIds([
        { skillId: 10n },
        { skillId: 11n },
        { skillId: 10n },
        { skillId: 12n },
      ]),
    ).toEqual([10n, 11n, 12n]);
  });

  test('no skill rows give no ids', () => {
    expect(computeEmployeeSkillIds([])).toEqual([]);
  });
});

describe('computeCertificationIds (:38-41)', () => {
  test('keeps only certification rows, in record order', () => {
    expect(
      computeCertificationIds([
        { id: 1n, isCertification: false },
        { id: 2n, isCertification: true },
        { id: 3n, isCertification: true },
      ]),
    ).toEqual([2n, 3n]);
  });
});

describe('computeDisplayCertificationPage (:43-44)', () => {
  test('search_count is capped at one by the limit, any positive count is true', () => {
    expect(computeDisplayCertificationPage(0)).toBe(false);
    expect(computeDisplayCertificationPage(1)).toBe(true);
    expect(computeDisplayCertificationPage(2)).toBe(true);
  });
});

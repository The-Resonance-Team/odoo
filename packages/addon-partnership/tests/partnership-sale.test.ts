import { describe, expect, test } from 'bun:test';

import {
  assignedGradeConflictMessage,
  assignedGradeIds,
  computeAssignedGradeId,
  planPartnershipAssignment,
  validateUniqueAssignedGrade,
} from '../index';

// Odoo source: odoo-old/addons/partnership/models/sale_order.py:12-36 and
// tests/test_partnership.py (test_sell_basic_partnership,
// test_constrains_uniqueness_partnership_grade).

const line = (serviceTracking: string, gradeId: number | null) => ({ serviceTracking, gradeId });

describe('computeAssignedGradeId', () => {
  test('the first partnership line grade becomes the assigned grade (:21-25)', () => {
    expect(computeAssignedGradeId([line('partnership', 5), line('event', 9)])).toBe(5);
  });

  test('a partnership line without a grade does not hide a later graded one', () => {
    expect(computeAssignedGradeId([line('partnership', null), line('partnership', 6)])).toBe(6);
  });

  test('non-partnership lines are ignored and no partnership line is null', () => {
    expect(computeAssignedGradeId([line('event', 9)])).toBeNull();
    expect(computeAssignedGradeId([])).toBeNull();
  });
});

describe('validateUniqueAssignedGrade', () => {
  test('two different grades are a ValidationError (test_constrains_uniqueness_partnership_grade)', () => {
    expect(
      validateUniqueAssignedGrade('S0001', [line('partnership', 5), line('partnership', 6)]),
    ).toEqual({ ok: false, message: assignedGradeConflictMessage('S0001') });
    expect(assignedGradeConflictMessage('S0001')).toBe(
      'You cannot confirm Sale Order S0001 because there are products assigning different grades.',
    );
  });

  test('the same grade twice is fine', () => {
    expect(
      validateUniqueAssignedGrade('S0001', [line('partnership', 5), line('partnership', 5)]),
    ).toEqual({ ok: true });
  });

  test('an empty grade is not a distinct grade', () => {
    expect(
      validateUniqueAssignedGrade('S0001', [line('partnership', null), line('partnership', 5)]),
    ).toEqual({ ok: true });
  });

  test('assignedGradeIds keeps first-seen order and drops empties (:15)', () => {
    expect(
      assignedGradeIds([
        line('partnership', 6),
        line('event', 5),
        line('partnership', 6),
        line('partnership', null),
      ]),
    ).toEqual([6, 5]);
  });
});

describe('planPartnershipAssignment', () => {
  test('the assigned grade is written on the partner (test_sell_basic_partnership)', () => {
    expect(planPartnershipAssignment(5)).toEqual({ partnerGradeId: 5 });
  });

  test('no assigned grade is a no-op (:34-35)', () => {
    expect(planPartnershipAssignment(null)).toBeNull();
  });
});

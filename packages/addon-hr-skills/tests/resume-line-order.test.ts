import { describe, expect, test } from 'bun:test';

import type { ResumeLineOrderValues } from '../index';
import { compareResumeLineOrder, compareResumeLineTypeOrder } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_resume_line_type.py:10
// (_order = "sequence") and hr_resume_line.py:11
// (_order = "line_type_id, date_end desc, date_start desc").
// Odoo builds SQL order terms (odoo/orm/models.py:4741-4870); PostgreSQL null
// placement is the default: NULLS LAST for ASC, NULLS FIRST for DESC.

function line(values: Partial<ResumeLineOrderValues>): ResumeLineOrderValues {
  return { lineTypeSequence: 10, dateEnd: null, dateStart: '2024-01-01', ...values };
}

describe('compareResumeLineTypeOrder (hr_resume_line_type.py:10)', () => {
  test('orders by sequence', () => {
    expect(compareResumeLineTypeOrder({ sequence: 5 }, { sequence: 10 })).toBe(-1);
    expect(compareResumeLineTypeOrder({ sequence: 10 }, { sequence: 5 })).toBe(1);
    expect(compareResumeLineTypeOrder({ sequence: 10 }, { sequence: 10 })).toBe(0);
  });
});

describe('compareResumeLineOrder (hr_resume_line.py:11)', () => {
  test('identical values compare equal', () => {
    expect(compareResumeLineOrder(line({}), line({}))).toBe(0);
  });

  test('line_type_id ascending orders by the type sequence', () => {
    expect(
      compareResumeLineOrder(line({ lineTypeSequence: 5 }), line({ lineTypeSequence: 9 })),
    ).toBe(-1);
    expect(
      compareResumeLineOrder(line({ lineTypeSequence: 9 }), line({ lineTypeSequence: 5 })),
    ).toBe(1);
  });

  test('an unset line_type_id sorts last on ascending order (NULLS LAST)', () => {
    expect(
      compareResumeLineOrder(line({ lineTypeSequence: null }), line({ lineTypeSequence: 5 })),
    ).toBe(1);
    expect(
      compareResumeLineOrder(line({ lineTypeSequence: 5 }), line({ lineTypeSequence: null })),
    ).toBe(-1);
  });

  test('date_end descending puts open ends first (NULLS FIRST)', () => {
    expect(compareResumeLineOrder(line({ dateEnd: null }), line({ dateEnd: '2024-05-01' }))).toBe(
      -1,
    );
    expect(compareResumeLineOrder(line({ dateEnd: '2024-05-01' }), line({ dateEnd: null }))).toBe(
      1,
    );
  });

  test('date_end descending orders the later end first', () => {
    expect(
      compareResumeLineOrder(line({ dateEnd: '2024-05-01' }), line({ dateEnd: '2024-02-01' })),
    ).toBe(-1);
  });

  test('date_start descending orders the later start first', () => {
    expect(
      compareResumeLineOrder(line({ dateStart: '2024-05-01' }), line({ dateStart: '2024-02-01' })),
    ).toBe(-1);
    expect(
      compareResumeLineOrder(line({ dateStart: '2024-02-01' }), line({ dateStart: '2024-05-01' })),
    ).toBe(1);
  });

  test('sorts a list in the model default order', () => {
    const rows = [
      line({ lineTypeSequence: null, dateEnd: null, dateStart: '2024-03-01' }),
      line({ lineTypeSequence: 10, dateEnd: null, dateStart: '2024-01-01' }),
      line({ lineTypeSequence: 10, dateEnd: '2024-06-01', dateStart: '2024-02-01' }),
      line({ lineTypeSequence: 5, dateEnd: '2024-01-01', dateStart: '2024-01-01' }),
    ];
    expect(rows.toSorted(compareResumeLineOrder)).toEqual([rows[3], rows[1], rows[2], rows[0]]);
  });
});

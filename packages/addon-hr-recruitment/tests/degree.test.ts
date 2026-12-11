import { describe, expect, test } from 'bun:test';
import {
  checkDegreeNameUnique,
  checkDegreeScore,
  DEGREE_DEFAULT_SCORE,
  DEGREE_DEFAULT_SEQUENCE,
  DEGREE_NAME_UNIQUE_MESSAGE,
  DEGREE_SCORE_RANGE_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_recruitment_degree.py
//   fields :10-12, _name_uniq :14-17, _score_range :18-21.

describe('checkDegreeScore (_score_range, :18-21)', () => {
  test('a ratio inside 0..1 is accepted', () => {
    expect(checkDegreeScore(0)).toBeNull();
    expect(checkDegreeScore(0.5)).toBeNull();
    expect(checkDegreeScore(1)).toBeNull();
  });

  test('a ratio outside 0..1 is rejected', () => {
    expect(checkDegreeScore(-0.01)).toBe(DEGREE_SCORE_RANGE_MESSAGE);
    expect(checkDegreeScore(1.01)).toBe(DEGREE_SCORE_RANGE_MESSAGE);
    expect(checkDegreeScore(Number.NaN)).toBe(DEGREE_SCORE_RANGE_MESSAGE);
  });
});

describe('checkDegreeNameUnique (_name_uniq, :14-17)', () => {
  test('a duplicate degree name is rejected', () => {
    expect(checkDegreeNameUnique('Master', ['Master'])).toBe(DEGREE_NAME_UNIQUE_MESSAGE);
  });

  test('a new degree name is accepted', () => {
    expect(checkDegreeNameUnique('Master', ['Bachelor'])).toBeNull();
  });
});

describe('degree defaults', () => {
  test('score defaults to 0 and sequence to 1', () => {
    expect(DEGREE_DEFAULT_SCORE).toBe(0);
    expect(DEGREE_DEFAULT_SEQUENCE).toBe(1);
  });
});

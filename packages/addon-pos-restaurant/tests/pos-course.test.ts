import { describe, expect, test } from 'bun:test';

import {
  canMergeOnCourse,
  courseInfo,
  courseIsEmpty,
  courseIsReadyToFire,
  courseIsSelected,
  ensureCourseSelection,
  selectedCourse,
} from '../index';

// Odoo sources: models/restaurant_order_course.js, pos_order_line.js and the
// restaurant_order_course.test.js unit tests.

describe('course state', () => {
  test('isEmpty', () => {
    expect(courseIsEmpty([])).toBe(true);
    expect(courseIsEmpty(undefined)).toBe(true);
    expect(courseIsEmpty(['line'])).toBe(false);
  });

  test('isReadyToFire', () => {
    expect(courseIsReadyToFire(false, ['line'])).toBe(true);
    expect(courseIsReadyToFire(true, ['line'])).toBe(false);
    expect(courseIsReadyToFire(false, [])).toBe(false);
  });

  test('isSelected', () => {
    expect(courseIsSelected('uuid-1', 'uuid-1')).toBe(true);
    expect(courseIsSelected('uuid-1', 'uuid-2')).toBe(false);
    expect(courseIsSelected(undefined, 'uuid-1')).toBe(false);
  });
});

describe('canMergeOnCourse', () => {
  test('same course merges, different or missing course does not', () => {
    expect(canMergeOnCourse('a', 'a')).toBe(true);
    expect(canMergeOnCourse('a', 'b')).toBe(false);
    expect(canMergeOnCourse('a', undefined)).toBe(false);
    expect(canMergeOnCourse(undefined, 'b')).toBe(false);
    expect(canMergeOnCourse(undefined, undefined)).toBe(true);
  });
});

describe('courseInfo', () => {
  test('index and name, null without course', () => {
    expect(courseInfo({ uuid: 'u', index: 2, name: 'Main' })).toEqual({ index: 2, name: 'Main' });
    expect(courseInfo(null)).toBeNull();
  });
});

describe('ensureCourseSelection', () => {
  test('selects the first non-fired course, else the last', () => {
    const first = { uuid: 'first', fired: true };
    const second = { uuid: 'second', fired: false };
    const third = { uuid: 'third', fired: true };
    expect(ensureCourseSelection([first, second, third])).toBe(second);
    expect(ensureCourseSelection([first, third])).toBe(third);
    expect(ensureCourseSelection([])).toBeUndefined();
  });
});

describe('selectedCourse', () => {
  test('finds the selected uuid', () => {
    const courses = [{ uuid: 'a' }, { uuid: 'b' }];
    expect(selectedCourse(courses, 'b')).toEqual({ uuid: 'b' });
    expect(selectedCourse(courses, undefined)).toBeUndefined();
    expect(selectedCourse(courses, 'z')).toBeUndefined();
  });
});

import { describe, expect, test } from 'bun:test';

import {
  computeCoursesCompletionText,
  computeOpenCoursesAction,
  computePublicOpenCoursesAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_slides/models/hr_employee.py
//   _compute_courses_completion_text :18-31, action_open_courses :33-39;
// and hr_employee_public.py:12-15 (action_open_courses delegation).
// No Odoo unit test asserts these computes; the cases derive from the source.

describe('computeCoursesCompletionText (_compute_courses_completion_text, :18-31)', () => {
  test('an employee without a user partner gets empty values', () => {
    expect(
      computeCoursesCompletionText({
        userPartnerId: null,
        subscribedCourseIds: [1n, 2n],
        completedCourseIds: [1n],
      }),
    ).toEqual({ coursesCompletionText: null, hasSubscribedCourses: false });
  });

  test('the text is completed / subscribed, and the flag is total > 0', () => {
    expect(
      computeCoursesCompletionText({
        userPartnerId: 10n,
        subscribedCourseIds: [1n, 2n, 3n],
        completedCourseIds: [1n, 2n],
      }),
    ).toEqual({ coursesCompletionText: '2 / 3', hasSubscribedCourses: true });
  });

  test('a partner without courses shows 0 / 0 and no subscription', () => {
    expect(
      computeCoursesCompletionText({
        userPartnerId: 10n,
        subscribedCourseIds: [],
        completedCourseIds: [],
      }),
    ).toEqual({ coursesCompletionText: '0 / 0', hasSubscribedCourses: false });
  });

  test('the completed count is read independently of the subscribed list', () => {
    // The two related fields are separate reads; nothing forces a subset.
    expect(
      computeCoursesCompletionText({
        userPartnerId: 10n,
        subscribedCourseIds: [],
        completedCourseIds: [4n, 5n],
      }),
    ).toEqual({ coursesCompletionText: '2 / 0', hasSubscribedCourses: false });
  });
});

describe('computeOpenCoursesAction (action_open_courses, :33-39)', () => {
  test('the URL action opens the user profile', () => {
    expect(computeOpenCoursesAction(7n)).toEqual({
      type: 'ir.actions.act_url',
      target: 'self',
      url: '/profile/user/7',
    });
  });

  test('a missing user renders like Python str(False)', () => {
    expect(computeOpenCoursesAction(null).url).toBe('/profile/user/False');
  });
});

describe('computePublicOpenCoursesAction (hr_employee_public.py:12-15)', () => {
  test('the current user opens the courses through the employee action', () => {
    expect(computePublicOpenCoursesAction(true, 7n)).toEqual(computeOpenCoursesAction(7n));
  });

  test('another public employee gets no action', () => {
    expect(computePublicOpenCoursesAction(false, 7n)).toBeNull();
  });
});

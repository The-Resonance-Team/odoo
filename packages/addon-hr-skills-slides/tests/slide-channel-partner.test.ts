import { describe, expect, test } from 'bun:test';

import { computeCompletedCourseMessage, planCompletionResumeLines } from '../index';
import type { CompletedMembership, CompletionResumeLineValues } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_slides/models/slide_channel.py
//   _post_completion_update_hook :12-53, _send_completed_mail :55-64.
// Odoo cases: odoo-old/addons/hr_skills_slides/tests/test_hr_skills_slides.py
//   test_add_resume_line_after_complete :43-57,
//   test_remove_resume_line_no_readd :101-116.
// The searches, the _read_group and the create are the caller's.

const CHANNEL = { channelId: 1n, name: 'Test Channel', descriptionPlaintext: 'A course' };

function membership(overrides: Partial<CompletedMembership> = {}): CompletedMembership {
  return { partnerId: 10n, memberStatus: 'completed', channel: CHANNEL, ...overrides };
}

function values(overrides: Partial<CompletionResumeLineValues> = {}): CompletionResumeLineValues {
  return {
    completed: true,
    memberships: [membership()],
    employees: [{ employeeId: 5n, partnerId: 10n }],
    existingLineGroups: [],
    lineTypeId: 3n,
    today: '2026-12-11',
    ...overrides,
  };
}

describe('planCompletionResumeLines (_post_completion_update_hook, :12-53)', () => {
  test('a completed course creates the training resume line', () => {
    // test_add_resume_line_after_complete: the employee gets one line whose
    // channel is the completed course.
    expect(planCompletionResumeLines(values())).toEqual([
      {
        employeeId: 5n,
        name: 'Test Channel',
        dateStart: '2026-12-11',
        description: 'A course',
        lineTypeId: 3n,
        courseType: 'elearning',
        channelId: 1n,
      },
    ]);
  });

  test('an uncompleted update creates nothing', () => {
    expect(planCompletionResumeLines(values({ completed: false }))).toEqual([]);
  });

  test('only memberships with the completed status count', () => {
    expect(
      planCompletionResumeLines(values({ memberships: [membership({ memberStatus: 'joined' })] })),
    ).toEqual([]);
    expect(planCompletionResumeLines(values({ memberships: [] }))).toEqual([]);
  });

  test('an existing training line of the channel is not re-added', () => {
    // test_remove_resume_line_no_readd: the read_group of the employee's
    // training lines already lists the channel, so nothing is created. The
    // test's actual path (no hook call once the membership is completed) is
    // ORM control flow.
    expect(
      planCompletionResumeLines(
        values({ existingLineGroups: [{ employeeId: 5n, channelIds: [1n, 2n] }] }),
      ),
    ).toEqual([]);
  });

  test('an existing line of another channel does not block the create', () => {
    expect(
      planCompletionResumeLines(
        values({ existingLineGroups: [{ employeeId: 5n, channelIds: [2n] }] }),
      ),
    ).toHaveLength(1);
  });

  test('the existing lines are matched per employee', () => {
    const plan = planCompletionResumeLines(
      values({
        employees: [
          { employeeId: 5n, partnerId: 10n },
          { employeeId: 6n, partnerId: 11n },
        ],
        memberships: [
          membership({ partnerId: 10n }),
          membership({ partnerId: 11n, channel: { ...CHANNEL, channelId: 2n } }),
        ],
        existingLineGroups: [{ employeeId: 5n, channelIds: [1n] }],
      }),
    );
    expect(plan.map((line) => [line.employeeId, line.channelId])).toEqual([[6n, 2n]]);
  });

  test('a repeated partner keeps the last channel, like the dict comprehension', () => {
    const second = { channelId: 2n, name: 'Second', descriptionPlaintext: '' };
    const plan = planCompletionResumeLines(
      values({
        memberships: [membership({ channel: CHANNEL }), membership({ channel: second })],
      }),
    );
    expect(plan.map((line) => line.channelId)).toEqual([2n]);
  });

  test('no searched employee means no lines, even with completed memberships', () => {
    expect(planCompletionResumeLines(values({ employees: [] }))).toEqual([]);
  });

  test('a missing resume type reference is a null line type', () => {
    expect(planCompletionResumeLines(values({ lineTypeId: null }))[0]?.lineTypeId).toBeNull();
  });

  test('an employee outside the completed membership partners throws', () => {
    // Odoo indexes the dict with employee.user_id.partner_id and would raise
    // a KeyError; the search is supposed to prevent it.
    expect(() =>
      planCompletionResumeLines(values({ employees: [{ employeeId: 5n, partnerId: 99n }] })),
    ).toThrow();
    expect(() =>
      planCompletionResumeLines(values({ employees: [{ employeeId: 5n, partnerId: null }] })),
    ).toThrow();
  });
});

describe('computeCompletedCourseMessage (_send_completed_mail, :55-64)', () => {
  test('the course is linked in the message', () => {
    expect(computeCompletedCourseMessage('Test Channel', 'https://x.test/c/1')).toBe(
      'The employee has completed the course <a href="https://x.test/c/1">Test Channel</a>',
    );
  });

  test('the link values are escaped like Markup.__mod__', () => {
    expect(computeCompletedCourseMessage('R&D "course"', 'https://x.test/c?a=1&b=2')).toBe(
      'The employee has completed the course <a href="https://x.test/c?a=1&amp;b=2">R&amp;D &#34;course&#34;</a>',
    );
  });
});

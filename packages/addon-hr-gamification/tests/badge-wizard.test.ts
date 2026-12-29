import { describe, expect, test } from 'bun:test';
import {
  buildBadgeGrantValues,
  checkBadgeGrantRecipient,
  computeWizardUserId,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source:
// odoo-old/addons/hr_gamification/wizard/gamification_badge_user_wizard.py
// (pinned 67611077d3ee).

describe('action_grant_badge (:15-27)', () => {
  test('a user cannot send a badge to themselves', () => {
    expect(checkBadgeGrantRecipient({ senderId: 2, userId: 2 })).toBe(
      'You can not send a badge to yourself.',
    );
  });

  test('another recipient is allowed', () => {
    expect(checkBadgeGrantRecipient({ senderId: 2, userId: 3 })).toBeNull();
  });

  test('the create values carry the sender, recipient, badge, employee and comment', () => {
    expect(
      buildBadgeGrantValues({
        userId: 3,
        senderId: 2,
        badgeId: 9,
        employeeId: 11,
        comment: 'Great work',
      }),
    ).toEqual({
      user_id: 3,
      sender_id: 2,
      badge_id: 9,
      employee_id: 11,
      comment: 'Great work',
    });
  });

  test('an empty employee or comment is null', () => {
    expect(
      buildBadgeGrantValues({
        userId: 3,
        senderId: 2,
        badgeId: 9,
        employeeId: null,
        comment: null,
      }),
    ).toEqual({
      user_id: 3,
      sender_id: 2,
      badge_id: 9,
      employee_id: null,
      comment: null,
    });
  });
});

describe('_compute_user_id (:29-32)', () => {
  test('the employee user is selected', () => {
    expect(computeWizardUserId({ userId: 3 })).toBe(3);
  });

  test('an employee without user gives no user', () => {
    expect(computeWizardUserId({ userId: null })).toBeNull();
    expect(computeWizardUserId(null)).toBeNull();
  });
});

import { describe, expect, test } from 'bun:test';
import {
  RECEIVED_BADGE_TITLE,
  VIEW_BADGE_TITLE,
  applyBadgeRecipientGroups,
  buildOpenBadgeAction,
  checkEmployeeRelatedUser,
  computeHasEditDeleteAccess,
  getAllowedUserEmployeeIds,
  getBadgeEmployeeFormUrl,
  type RecipientGroup,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source: odoo-old/addons/hr_gamification/models/gamification.py
// (pinned 67611077d3ee) and addons/hr_gamification/tests/.

describe('has_edit_delete_access (:22-25)', () => {
  // Odoo cases: tests/test_gamification_current_badge.py test_update_badge
  // (:44-61) and test_delete_badge (:63-85): the sender and an HR officer may
  // change the badge, another base user may not.
  const createUid = 2;

  test('the sender may edit and delete', () => {
    expect(computeHasEditDeleteAccess({ isHrUser: false, userId: createUid, createUid })).toBe(
      true,
    );
  });

  test('an HR officer may edit and delete any badge', () => {
    expect(computeHasEditDeleteAccess({ isHrUser: true, userId: 4, createUid })).toBe(true);
  });

  test('another base user may not', () => {
    expect(computeHasEditDeleteAccess({ isHrUser: false, userId: 3, createUid })).toBe(false);
  });
});

describe('_check_employee_related_user (:15-20)', () => {
  const userCompanyIds = [1, 2];
  const userEmployees = [
    { id: 10, companyId: 1 },
    { id: 11, companyId: 2 },
  ];

  test('an employee of the user in an allowed company is valid', () => {
    expect(checkEmployeeRelatedUser({ employeeId: 11, userCompanyIds, userEmployees })).toBeNull();
  });

  test('an employee of another user is refused', () => {
    expect(checkEmployeeRelatedUser({ employeeId: 99, userCompanyIds, userEmployees })).toBe(
      'The selected employee does not correspond to the selected user.',
    );
  });

  test('an employee outside the allowed companies is refused', () => {
    expect(
      checkEmployeeRelatedUser({
        employeeId: 12,
        userCompanyIds,
        userEmployees: [...userEmployees, { id: 12, companyId: 3 }],
      }),
    ).toBe('The selected employee does not correspond to the selected user.');
  });

  test('no employee is valid', () => {
    expect(
      checkEmployeeRelatedUser({ employeeId: null, userCompanyIds, userEmployees }),
    ).toBeNull();
  });

  test('the allowed employees keep the user employee order', () => {
    expect(
      getAllowedUserEmployeeIds({
        employeeId: null,
        userCompanyIds: [2, 1],
        userEmployees: [
          { id: 10, companyId: 1 },
          { id: 11, companyId: 2 },
        ],
      }),
    ).toEqual([10, 11]);
  });

  test('no allowed company gives no employee', () => {
    expect(
      getAllowedUserEmployeeIds({ employeeId: null, userCompanyIds: [], userEmployees }),
    ).toEqual([]);
  });
});

describe('action_open_badge (:27-38)', () => {
  test('returns the badge form dialog action', () => {
    expect(buildOpenBadgeAction({ badgeUserId: 7, viewId: 42 })).toEqual({
      name: RECEIVED_BADGE_TITLE,
      type: 'ir.actions.act_window',
      res_model: 'gamification.badge.user',
      res_id: 7,
      target: 'new',
      view_mode: 'form',
      view_id: 42,
      context: { dialog_size: 'medium' },
    });
  });

  test('the title is the English source and can be overridden', () => {
    expect(buildOpenBadgeAction({ badgeUserId: 1, viewId: 2 }).name).toBe('Received Badge');
    expect(buildOpenBadgeAction({ badgeUserId: 1, viewId: 2, title: 'Badge recu' }).name).toBe(
      'Badge recu',
    );
  });
});

describe('_notify_get_recipients_groups (:40-56)', () => {
  const baseUrl = 'https://example.odoo.com';
  const employeeUrl =
    'https://example.odoo.com/web#action=hr.hr_employee_public_action&id=10&open_badges_tab=true&user_badge_id=7';

  test('the employee form URL is the public employee action', () => {
    expect(getBadgeEmployeeFormUrl({ baseUrl, employeeId: 10, badgeUserId: 7 })).toBe(employeeUrl);
  });

  test('a user group gets the access button when the badge user has an employee', () => {
    const groups: RecipientGroup[] = [
      ['user', 10, { has_button_access: false }],
      ['portal', 20, { other: true }],
    ];
    expect(applyBadgeRecipientGroups(groups, { baseUrl, employeeId: 10, badgeUserId: 7 })).toEqual([
      [
        'user',
        10,
        {
          has_button_access: true,
          button_access: { url: employeeUrl, title: VIEW_BADGE_TITLE },
        },
      ],
      ['portal', 20, { other: true }],
    ]);
  });

  test('a user group hides the button without an employee', () => {
    const groups: RecipientGroup[] = [
      ['user', 10, { has_button_access: true, button_access: { url: 'x', title: 'y' } }],
    ];
    expect(
      applyBadgeRecipientGroups(groups, { baseUrl, employeeId: null, badgeUserId: 7 }),
    ).toEqual([
      ['user', 10, { has_button_access: false, button_access: { url: 'x', title: 'y' } }],
    ]);
  });

  test('the input groups are not mutated', () => {
    const params: Record<string, unknown> = { has_button_access: false };
    const groups: RecipientGroup[] = [['user', 10, params]];
    applyBadgeRecipientGroups(groups, { baseUrl, employeeId: 10, badgeUserId: 7 });
    expect(params).toEqual({ has_button_access: false });
    expect(groups[0][2]).toBe(params);
  });

  test('a translated button title can be given', () => {
    const groups: RecipientGroup[] = [['user', 10, {}]];
    const [group] = applyBadgeRecipientGroups(groups, {
      baseUrl,
      employeeId: 10,
      badgeUserId: 7,
      buttonTitle: 'Voir votre badge',
    });
    expect(group[2].button_access).toEqual({ url: employeeUrl, title: 'Voir votre badge' });
  });
});

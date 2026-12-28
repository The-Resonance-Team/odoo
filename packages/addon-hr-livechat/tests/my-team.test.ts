import { describe, expect, test } from 'bun:test';

import {
  isHrLivechatAutoInstallable,
  isPartnerInMyTeam,
  myTeamChannelDomain,
  myTeamPartnerDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_livechat/__manifest__.py (bridge, depends
// on hr + im_livechat, auto_install True) and the three search views that add
// the "My Team" filter. Odoo case: no Python tests in hr_livechat; the ported
// behavior is the XML domain literal and the manifest auto_install flag.

describe('isPartnerInMyTeam (hr_livechat My Team filter predicate)', () => {
  test('matches when the partner is linked to the current user (user_ids = uid)', () => {
    expect(isPartnerInMyTeam({ userIds: [42], employeeManagerUserIds: [] }, 42)).toBe(true);
  });

  test('matches when the partner is an employee whose manager is the current user', () => {
    expect(isPartnerInMyTeam({ userIds: [99], employeeManagerUserIds: [null, 7, 42] }, 42)).toBe(
      true,
    );
  });

  test('matches when either branch matches (Odoo OR domain)', () => {
    expect(isPartnerInMyTeam({ userIds: [5], employeeManagerUserIds: [5] }, 5)).toBe(true);
  });

  test('rejects a partner unrelated to the current user', () => {
    expect(
      isPartnerInMyTeam({ userIds: [1, 2], employeeManagerUserIds: [3, null, undefined] }, 42),
    ).toBe(false);
  });

  test('rejects when there is no current user', () => {
    expect(isPartnerInMyTeam({ userIds: [1], employeeManagerUserIds: [1] }, null)).toBe(false);
    expect(isPartnerInMyTeam({ userIds: [1], employeeManagerUserIds: [1] }, undefined)).toBe(false);
  });

  test('treats empty relations as not a team member', () => {
    expect(isPartnerInMyTeam({ userIds: [], employeeManagerUserIds: [] }, 1)).toBe(false);
  });

  test('compares ids across number/bigint forms', () => {
    expect(
      isPartnerInMyTeam({ userIds: [7n as unknown as number], employeeManagerUserIds: [] }, 7),
    ).toBe(true);
    expect(isPartnerInMyTeam({ userIds: [], employeeManagerUserIds: [7] }, 7n)).toBe(true);
  });

  test('does not match a different manager user', () => {
    expect(isPartnerInMyTeam({ userIds: [], employeeManagerUserIds: [11, 12] }, 10)).toBe(false);
  });
});

describe('myTeamPartnerDomain (member-history / report search filter)', () => {
  // Odoo source: odoo-old/addons/hr_livechat/views/
  // im_livechat_channel_member_history_views.xml and
  // im_livechat_report_channel_views.xml
  test('builds the exact Odoo partner-rooted OR domain', () => {
    expect(myTeamPartnerDomain(7)).toEqual([
      '|',
      ['partner_id.user_ids', '=', 7],
      ['partner_id.employee_ids.parent_id.user_id', '=', 7],
    ]);
  });

  test('preserves a bigint uid value', () => {
    expect(myTeamPartnerDomain(7n)).toEqual([
      '|',
      ['partner_id.user_ids', '=', 7n],
      ['partner_id.employee_ids.parent_id.user_id', '=', 7n],
    ]);
  });
});

describe('myTeamChannelDomain (discuss.channel search filter)', () => {
  // Odoo source: odoo-old/addons/hr_livechat/views/discuss_channel_views.xml
  test('builds the exact Odoo channel-member-rooted OR domain', () => {
    expect(myTeamChannelDomain(42)).toEqual([
      '|',
      ['channel_member_ids.partner_id.user_ids', '=', 42],
      ['channel_member_ids.partner_id.employee_ids.parent_id.user_id', '=', 42],
    ]);
  });
});

describe('isHrLivechatAutoInstallable (hr_livechat __manifest__.py)', () => {
  // Odoo source: odoo-old/addons/hr_livechat/__manifest__.py
  // depends=['hr', 'im_livechat'], auto_install=True
  test('is auto-installable only when both hr and im_livechat are installed', () => {
    expect(isHrLivechatAutoInstallable({ hr: true, imLivechat: true })).toBe(true);
    expect(isHrLivechatAutoInstallable({ hr: true, imLivechat: false })).toBe(false);
    expect(isHrLivechatAutoInstallable({ hr: false, imLivechat: true })).toBe(false);
    expect(isHrLivechatAutoInstallable({ hr: false, imLivechat: false })).toBe(false);
  });
});

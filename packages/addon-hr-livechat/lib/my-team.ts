// Pure port of the Odoo 20 hr_livechat "My Team" filter decisions.
// Source: odoo-old/addons/hr_livechat/views/discuss_channel_views.xml
//   <filter name="filter_my_team"
//     domain="['|',
//       ('channel_member_ids.partner_id.user_ids', '=', uid),
//       ('channel_member_ids.partner_id.employee_ids.parent_id.user_id', '=', uid)]"
//     string="My Team"/>
// Source: odoo-old/addons/hr_livechat/views/im_livechat_channel_member_history_views.xml
//   <filter name="my_team"
//     domain="['|',
//       ('partner_id.user_ids', '=', uid),
//       ('partner_id.employee_ids.parent_id.user_id', '=', uid)]"
//     string="My Team"/>
// Source: odoo-old/addons/hr_livechat/views/im_livechat_report_channel_views.xml
//   (same partner-rooted domain as the member history view)
// Odoo case: odoo-old/addons/hr_livechat has no Python tests; the behavior is
// the XML search-filter domain. ORM domain evaluation and the view registry are
// not ported; docs/diff/hr_livechat.md records the scope.

/** An Odoo domain leaf in its `(field, operator, value)` form. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/**
 * Minimal partner shape needed to evaluate the "My Team" predicate.
 * - `userIds`: users linked to the partner (`partner.user_ids`).
 * - `employeeManagerUserIds`: for each employee linked to the partner, the
 *   user id of that employee's manager (`employee.parent_id.user_id`); nullish
 *   when the employee has no manager or the manager has no user.
 */
export type TeamPartner = {
  readonly userIds: readonly (number | bigint)[];
  readonly employeeManagerUserIds: readonly (number | bigint | null | undefined)[];
};

function sameId(a: number | bigint, b: number | bigint): boolean {
  // Odoo ids are comparable integers; compare as bigint to avoid mixed-type
  // pitfalls when callers mix number and bigint ids.
  return BigInt(a) === BigInt(b);
}

/**
 * Whether a partner belongs to the current user's team, per the hr_livechat
 * "My Team" filter: the partner is the current user (`user_ids` contains uid)
 * OR the partner is an employee whose manager is the current user
 * (`employee_ids.parent_id.user_id = uid`). A nullish current user matches no
 * one (Odoo's `uid` is always a real user).
 */
export function isPartnerInMyTeam(
  partner: TeamPartner,
  currentUserId: number | bigint | null | undefined,
): boolean {
  if (currentUserId == null) {
    return false;
  }
  if (partner.userIds.some((id) => sameId(id, currentUserId))) {
    return true;
  }
  return partner.employeeManagerUserIds.some(
    (managerUserId) => managerUserId != null && sameId(managerUserId, currentUserId),
  );
}

/**
 * The Odoo "My Team" domain for a partner-rooted search view
 * (im_livechat.channel.member.history, im_livechat.report.channel).
 * Matches records whose `partner_id` is the current user or an employee
 * managed by the current user.
 */
export function myTeamPartnerDomain(currentUserId: number | bigint): Domain {
  return [
    '|',
    ['partner_id.user_ids', '=', currentUserId],
    ['partner_id.employee_ids.parent_id.user_id', '=', currentUserId],
  ];
}

/**
 * The Odoo "My Team" domain for the discuss.channel livechat search view.
 * Matches channels that have a member whose partner satisfies the same
 * "my team" predicate (member-rooted path).
 */
export function myTeamChannelDomain(currentUserId: number | bigint): Domain {
  return [
    '|',
    ['channel_member_ids.partner_id.user_ids', '=', currentUserId],
    ['channel_member_ids.partner_id.employee_ids.parent_id.user_id', '=', currentUserId],
  ];
}

/**
 * Whether hr_livechat's bridge is installed: Odoo declares `auto_install = True`
 * so the bridge installs when both `hr` and `im_livechat` are installed.
 * This pure helper mirrors that install condition.
 */
export function isHrLivechatAutoInstallable(installedModules: {
  readonly hr: boolean;
  readonly imLivechat: boolean;
}): boolean {
  return installedModules.hr && installedModules.imLivechat;
}

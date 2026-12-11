// Pure parts of the hr_skills_slides extension of slide.channel.
// Source: odoo-old/addons/hr_skills_slides/models/slide_channel.py
//   _action_add_members       :70-86
//   _remove_membership        :88-101
//   _message_employee_chatter :103-110
// Odoo test: odoo-old/addons/hr_skills_slides/tests/test_hr_skills_slides.py
//   test_no_duplicate_subscribe_message_on_reenroll :59-99
// message_post, message_subscribe and the searches stay in the caller.

import { courseLink } from './markup';

export interface CourseChannel {
  readonly channelId: bigint;
  readonly name: string;
  /** `website_absolute_url`. */
  readonly url: string;
}

export interface ChatterUser {
  readonly userId: bigint;
  /** `employee_id`, the user's employee in the current company. */
  readonly employeeId: bigint | null;
  /** `employee_id.company_id`. */
  readonly employeeCompanyId: bigint | null;
}

export interface ChatterPartner {
  readonly partnerId: bigint;
  /** `company_id`; null is Odoo's empty many2one. */
  readonly companyId: bigint | null;
  /** `user_ids`, in the field's order. */
  readonly users: readonly ChatterUser[];
}

/**
 * The `employee` recordset of `_message_employee_chatter` (:103-110): per
 * partner, the users having an employee whose company is the partner's
 * company (any employee when the partner has no company), then their
 * `employee_id`. A many2one mapped over several records is a recordset union
 * without duplicates in first occurrence order
 * (odoo/orm/fields_relational.py:357-361), so each partner's employees are
 * deduplicated; the flat list keeps one entry per `message_post` call and
 * therefore repeats across partners.
 */
export function selectPartnerChatterEmployeeIds(
  partners: readonly ChatterPartner[],
): readonly bigint[] {
  const employeeIds: bigint[] = [];
  for (const partner of partners) {
    const partnerEmployeeIds: bigint[] = [];
    for (const user of partner.users) {
      if (user.employeeId === null) continue;
      if (partner.companyId !== null && user.employeeCompanyId !== partner.companyId) continue;
      if (!partnerEmployeeIds.includes(user.employeeId)) {
        partnerEmployeeIds.push(user.employeeId);
      }
    }
    employeeIds.push(...partnerEmployeeIds);
  }
  return employeeIds;
}

/**
 * `_('The employee subscribed to the course %s', link)` (:78-83).
 */
export function computeSubscribedCourseMessage(channelName: string, channelUrl: string): string {
  return `The employee subscribed to the course ${courseLink(channelName, channelUrl)}`;
}

/** One membership of the `_action_add_members` result. */
export interface ChannelMember {
  readonly channelId: bigint;
  readonly partnerId: bigint;
}

export interface AddMembersMessageValues {
  readonly memberStatus: string;
  /** The channels `_action_add_members` runs on, in recordset order. */
  readonly channels: readonly CourseChannel[];
  /** `target_partners`, in recordset order. */
  readonly targetPartners: readonly ChatterPartner[];
  /** The returned memberships (`res`), in recordset order. */
  readonly resultMemberships: readonly ChannelMember[];
}

/** One chatter message and its `message_post` targets. */
export interface CourseChatterMessage {
  readonly channelId: bigint;
  readonly body: string;
  /** The employee ids `message_post` is called on, in order. */
  readonly employeeIds: readonly bigint[];
}

/**
 * `_action_add_members` (:70-86): only a 'joined' enrollment messages. Per
 * channel, `res.grouped('channel_id')` gives the partners of the returned
 * memberships (deduplicated, first occurrence order, :72), the intersection
 * with `target_partners` keeps the target order (:75-77), and the chatter
 * selection runs on exactly those partners. Odoo calls the chatter helper even
 * with no partner, where it posts nothing; such a channel yields no message
 * here.
 */
export function planSubscribedCourseMessages(
  values: AddMembersMessageValues,
): readonly CourseChatterMessage[] {
  if (values.memberStatus !== 'joined') return [];

  const partnersByChannel = new Map<bigint, bigint[]>();
  for (const membership of values.resultMemberships) {
    const partnerIds = partnersByChannel.get(membership.channelId) ?? [];
    if (!partnerIds.includes(membership.partnerId)) partnerIds.push(membership.partnerId);
    partnersByChannel.set(membership.channelId, partnerIds);
  }

  const messages: CourseChatterMessage[] = [];
  for (const channel of values.channels) {
    const memberPartnerIds = partnersByChannel.get(channel.channelId) ?? [];
    const newlyJoinedPartners = values.targetPartners.filter((partner) =>
      memberPartnerIds.includes(partner.partnerId),
    );
    const employeeIds = selectPartnerChatterEmployeeIds(newlyJoinedPartners);
    if (employeeIds.length === 0) continue;
    messages.push({
      channelId: channel.channelId,
      body: computeSubscribedCourseMessage(channel.name, channel.url),
      employeeIds,
    });
  }
  return messages;
}

/**
 * `_('The employee left the course %s', link)` (:94-99).
 */
export function computeLeftCourseMessage(channelName: string, channelUrl: string): string {
  return `The employee left the course ${courseLink(channelName, channelUrl)}`;
}

export interface LeftCourseMessageValues {
  readonly channels: readonly CourseChannel[];
  /** `res.partner.browse(partner_ids)`, in order; browse keeps duplicates. */
  readonly partners: readonly ChatterPartner[];
}

/**
 * `_remove_membership` (:88-101): the browsed partners are messaged on every
 * channel, so the chatter selection is the same for each of them.
 */
export function planLeftCourseMessages(
  values: LeftCourseMessageValues,
): readonly CourseChatterMessage[] {
  const employeeIds = selectPartnerChatterEmployeeIds(values.partners);
  if (employeeIds.length === 0) return [];
  return values.channels.map((channel) => ({
    channelId: channel.channelId,
    body: computeLeftCourseMessage(channel.name, channel.url),
    employeeIds,
  }));
}

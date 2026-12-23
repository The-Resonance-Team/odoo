// Pure ports of mail.group.member behavior and the membership helpers of
// mail.group.
// Source: odoo-old/addons/mail_group/models/mail_group_member.py
//   _compute_email            :30-36
//   _compute_email_normalized :38-41
//   _unique_partner           :25-28
// Source: odoo-old/addons/mail_group/models/mail_group.py
//   _join_group  :572-600
//   _leave_group :602-619
//   _find_member :715-720
//   _find_members:722-775
// Searches and writes stay in the caller; these functions plan them.

import { emailNormalize } from './email';

/** Constraint message of `_unique_partner` (mail_group_member.py:25-28). */
export const MEMBER_UNIQUE_PARTNER_MESSAGE = 'This partner is already subscribed to the group';

/** A mail.group.member row reduced to the columns the decisions read. */
export interface MemberLike {
  readonly id: number;
  readonly groupId: number;
  readonly partnerId?: number | null;
  readonly emailNormalized?: string | false | null;
}

/**
 * `_compute_email` (mail_group_member.py:30-36): a partner's email wins,
 * otherwise the stored email is kept and an empty one becomes false.
 */
export function computeMemberEmail(values: {
  readonly partnerId?: number | null;
  readonly partnerEmail?: string | false | null;
  readonly email?: string | false | null;
}): string | false {
  if (values.partnerId) return values.partnerEmail || false;
  return values.email || false;
}

/** `_compute_email_normalized` (mail_group_member.py:38-41). */
export function computeEmailNormalized(email: string | false | null | undefined): string | false {
  return emailNormalize(email);
}

/**
 * Odoo's search order for `_find_members` is `partner_id ASC` (Postgres:
 * NULLS LAST) or `partner_id DESC` (NULLS FIRST) when a partner is given,
 * with the model's id order as the tie-break.
 */
function compareMembers(a: MemberLike, b: MemberLike, partnerFirst: boolean): number {
  const aPartner = a.partnerId ?? null;
  const bPartner = b.partnerId ?? null;
  if (aPartner !== bPartner) {
    if (aPartner === null) return partnerFirst ? -1 : 1;
    if (bPartner === null) return partnerFirst ? 1 : -1;
    return partnerFirst ? bPartner - aPartner : aPartner - bPartner;
  }
  return a.id - b.id;
}

function orderedCandidates(
  email: string | false | null | undefined,
  partnerId: number | null | undefined,
  members: readonly MemberLike[],
): MemberLike[] {
  const normalized = emailNormalize(email);
  if (!normalized) return [];
  return members
    .filter(
      (member) =>
        member.emailNormalized === normalized &&
        (!partnerId || !member.partnerId || member.partnerId === partnerId),
    )
    .sort((a, b) => compareMembers(a, b, !!partnerId));
}

/**
 * `_find_members` (mail_group.py:722-775) after the search: the search domain
 * matches the normalized email and, with a partner, rows with no partner or
 * that partner. The dict comprehension keeps the last row per group, which is
 * the priority Odoo documents.
 */
export function findMembers(
  email: string | false | null | undefined,
  partnerId: number | null | undefined,
  members: readonly MemberLike[],
): Map<number, MemberLike> {
  const result = new Map<number, MemberLike>();
  for (const member of orderedCandidates(email, partnerId, members)) {
    result.set(member.groupId, member);
  }
  return result;
}

/**
 * `_find_member` (mail_group.py:715-720): the same selection for one group,
 * so the caller passes that group's member rows.
 */
export function findMember(
  email: string | false | null | undefined,
  partnerId: number | null | undefined,
  members: readonly MemberLike[],
): MemberLike | null {
  return orderedCandidates(email, partnerId, members).at(-1) ?? null;
}

export type JoinGroupPlan =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'update';
      readonly memberId: number;
      readonly email: string | false;
      readonly partnerId: number | null;
    }
  | {
      readonly kind: 'create';
      readonly email: string | false;
      readonly partnerId: number | null;
      readonly sendGuidelines: boolean;
    };

export interface JoinGroupInput {
  readonly email?: string | false | null;
  readonly partnerId?: number | null;
  readonly partnerExists?: boolean;
  readonly partnerEmail?: string | false | null;
  readonly existingMemberId?: number | null;
  readonly moderationGuidelines?: boolean;
}

/**
 * `_join_group` (mail_group.py:572-600): a partner forces its email, an
 * existing member is updated, a new one is created and receives the
 * guidelines when the group asks for it.
 */
export function planJoinGroup(input: JoinGroupInput): JoinGroupPlan {
  let email = input.email || false;
  const partnerId = input.partnerId ?? null;
  if (partnerId) {
    if (!input.partnerExists) {
      return { kind: 'error', message: 'The partner can not be found.' };
    }
    email = input.partnerEmail || false;
  }
  if (input.existingMemberId) {
    return { kind: 'update', memberId: input.existingMemberId, email, partnerId };
  }
  return {
    kind: 'create',
    email,
    partnerId,
    sendGuidelines: !!input.moderationGuidelines,
  };
}

export interface GuidelineSendCheck {
  readonly isAdmin: boolean;
  readonly isModerator: boolean;
  readonly guidelinesMessage?: string | false | null;
  readonly isClosed: boolean;
  readonly templateExists: boolean;
}

/**
 * The guards of `action_send_guidelines` (mail_group.py:371-408), in order.
 * Odoo raises a UserError; the port returns its English message.
 */
export function guidelineSendError(input: GuidelineSendCheck): string | null {
  if (!input.isAdmin && !input.isModerator) {
    return 'Only an administrator or a moderator can send guidelines to group members.';
  }
  if (!input.guidelinesMessage) return 'The guidelines description is empty.';
  if (input.isClosed) return 'You can not send guidelines for a closed group.';
  if (!input.templateExists) {
    return 'Template "mail_group.mail_template_guidelines" was not found. No email has been sent. Please contact an administrator to fix this issue.';
  }
  return null;
}

/**
 * The member filter of `action_send_guidelines` (mail_group.py:397-401):
 * members whose normalized email is not banned. An invalid email is kept,
 * like Python's False key not being in the banned set.
 */
export function selectGuidelineMembers<T extends { readonly email?: string | false | null }>(
  members: readonly T[],
  bannedEmails: Iterable<string>,
): T[] {
  const banned = new Set(bannedEmails);
  return members.filter((member) => {
    const normalized = emailNormalize(member.email);
    return !normalized || !banned.has(normalized);
  });
}

export interface LeaveGroupInput {
  readonly email: string | false | null | undefined;
  readonly partnerId?: number | null;
  readonly allMembers?: boolean;
  readonly members: readonly MemberLike[];
}

/**
 * `_leave_group` (mail_group.py:602-619): with all_members and no partner,
 * every row of the normalized email is removed; otherwise the best member of
 * the group is. Returns the member ids to unlink.
 */
export function planLeaveGroup(input: LeaveGroupInput): number[] {
  if (input.allMembers && !input.partnerId) {
    const normalized = emailNormalize(input.email);
    if (!normalized) return [];
    return input.members
      .filter((member) => member.emailNormalized === normalized)
      .map((member) => member.id);
  }
  const member = findMember(input.email, input.partnerId, input.members);
  return member ? [member.id] : [];
}

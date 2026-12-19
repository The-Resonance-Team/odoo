// Pure ports of the access and visibility decisions of Odoo 20
// website_slides' slide.channel. Source: odoo-old/addons/website_slides/
// models/slide_channel.py. The ORM writes, access checks and searches stay in
// the ledger as out of scope; these functions decide over plain values.

import type { Domain } from './domain';

/** `slide.channel.partner.member_status` selection values. */
export type MemberStatus = 'invited' | 'joined' | 'ongoing' | 'completed';

/**
 * `_compute_enroll` (slide_channel.py:213-215): a channel shown only to its
 * attendees forces the invitation policy. The field is stored and
 * `readonly=False`, so every other visibility keeps the current value.
 */
export function enrollForVisibility(visibility: string, currentEnroll: string): string {
  return visibility === 'members' ? 'invite' : currentEnroll;
}

/**
 * `_compute_is_visible` (slide_channel.py:219-226): everyone sees a public
 * channel, members see their channel, and a signed-in user also sees a
 * connected-only channel. A public (unauthenticated) user never does.
 */
export function isChannelVisible(values: {
  readonly visibility: string;
  readonly isMember: boolean;
  readonly isPublicUser: boolean;
}): boolean {
  return (
    values.visibility === 'public' ||
    values.isMember ||
    (!values.isPublicUser && values.visibility === 'connected')
  );
}

/**
 * `_search_is_visible` (slide_channel.py:228-235): only the `in` operator is
 * supported. Odoo returns `NotImplemented` for anything else, modelled here
 * as `null`.
 */
export function channelVisibilityDomain(values: {
  readonly operator: string;
  readonly isMember: boolean;
  readonly isPublicUser: boolean;
}): Domain | null {
  if (values.operator !== 'in') return null;
  return [
    '|',
    ['is_member', '=', true],
    ['visibility', 'in', values.isPublicUser ? ['public'] : ['public', 'connected']],
  ];
}

/**
 * `_compute_membership_values` (slide_channel.py:291-307): the active
 * memberships of the current partner on one channel. `memberStatuses` holds
 * that partner's statuses for the channel (Odoo groups active rows); an
 * invited attendee is not a member until they enroll.
 */
export function membershipFlags(values: {
  readonly isPublicUser: boolean;
  readonly memberStatuses: readonly MemberStatus[];
}): { readonly isMember: boolean; readonly isMemberInvited: boolean } {
  if (values.isPublicUser) return { isMember: false, isMemberInvited: false };
  const statuses = new Set(values.memberStatuses);
  return {
    isMember: statuses.has('joined') || statuses.has('ongoing') || statuses.has('completed'),
    isMemberInvited: statuses.has('invited'),
  };
}

/**
 * `_search_is_member` / `_search_is_member_invited` (slide_channel.py:309-324):
 * the domain limits channels to the ones the partner belongs to (or was
 * invited to). The channel ids come from the `slide.channel.partner`
 * read_group, which is the caller's; only `in` is supported (else `null`).
 */
export function memberSearchDomain(values: {
  readonly operator: string;
  readonly invited: boolean;
  readonly channelIds: readonly bigint[];
}): Domain | null {
  if (values.operator !== 'in') return null;
  return [['id', 'in', values.channelIds]];
}

/** The `action_request_access` answer: a translated error or a done flag. */
export type RequestAccessResult = { readonly error: string } | { readonly done: boolean };

/**
 * `action_request_access` (slide_channel.py:898-912): a public user must sign
 * in first, an unpublished course cannot be joined, an existing member needs
 * nothing, and an invitation-only course requests access (an activity was
 * created) or reports that it was already requested. A public course enrolls
 * directly, so `done` is false but no activity is needed.
 */
export function requestAccessDecision(values: {
  readonly isPublicUser: boolean;
  readonly isPublished: boolean;
  readonly isMember: boolean;
  readonly enroll: string;
  readonly hasCreatedActivity: boolean;
}): RequestAccessResult {
  if (values.isPublicUser) return { error: 'You have to sign in before' };
  if (!values.isPublished) return { error: 'Course not published yet' };
  if (values.isMember) return { error: 'Already member' };
  if (values.enroll === 'invite') {
    return values.hasCreatedActivity ? { done: true } : { error: 'Already Requested' };
  }
  return { done: false };
}

/**
 * `_filter_add_members` (slide_channel.py:787-794): an open course accepts
 * members, and a controlled course accepts them only when the caller has
 * write access. `raise_on_access` is an ORM `AccessError`, not a decision.
 */
export function canAddMembers(values: {
  readonly enroll: string;
  readonly hasWriteAccess: boolean;
}): boolean {
  return values.enroll === 'public' || values.hasWriteAccess;
}

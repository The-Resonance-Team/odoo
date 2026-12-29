// Pure ports of mail.group decisions.
// Source: odoo-old/addons/mail_group/models/mail_group.py
//   default_get                  :40-45
//   access_mode selection        :78-82
//   _compute_is_member           :144-158
//   _compute_is_moderator        :174-178
//   _compute_can_manage_group    :185-190
//   _onchange_access_mode        :192-197
//   _onchange_moderation         :199-204
//   _check_moderator_email       :206-209
//   _check_moderation_notify     :211-214
//   _check_moderation_guidelines :216-219
//   _check_moderator_existence   :221-224
//   _check_access_mode           :226-229
//   _alias_get_error             :251-268
//   _routing_check_route         :536-554
// Searches, writes and raises stay in the caller; these functions return a
// value or Odoo's English message.

export type AccessMode = 'public' | 'members' | 'groups';

/** Alias contact values used by the mail.alias mixin. */
export type AliasContact = 'everyone' | 'followers' | 'partners' | 'employees';

/** `access_mode` selection (mail_group.py:78-82). */
export const ACCESS_MODES: Readonly<Record<AccessMode, string>> = {
  public: 'Everyone',
  members: 'Members only',
  groups: 'Selected group of users',
};

/**
 * `_onchange_access_mode` (mail_group.py:192-197), also the default of
 * `default_get`: a public group accepts everyone, any other privacy level
 * only followers.
 */
export function aliasContactForAccessMode(accessMode: AccessMode): AliasContact {
  return accessMode === 'public' ? 'everyone' : 'followers';
}

export interface GroupDefaultValues {
  readonly accessMode?: AccessMode;
  readonly aliasContact?: AliasContact | false | null;
}

/**
 * `default_get` (mail_group.py:40-45): when alias_contact is requested and
 * not already set by the super call, derive it from the access mode.
 */
export function planAliasContactDefault(
  requestedFields: readonly string[],
  values: GroupDefaultValues,
): { aliasContact?: AliasContact } {
  if (!requestedFields.includes('alias_contact') || values.aliasContact) {
    return {};
  }
  return { aliasContact: aliasContactForAccessMode(values.accessMode ?? 'public') };
}

/**
 * `_onchange_moderation` (mail_group.py:199-204): the current user becomes a
 * moderator when moderation is turned on and they are not one already.
 */
export function moderatorIdsAfterModerationChange(
  moderation: boolean,
  moderatorIds: readonly number[],
  userId: number,
): number[] {
  if (moderation && !moderatorIds.includes(userId)) {
    return [...moderatorIds, userId];
  }
  return [...moderatorIds];
}

export interface GroupValidationValues {
  readonly moderators?: readonly { readonly email?: string | false | null }[];
  readonly moderation?: boolean;
  readonly moderationNotify?: boolean;
  readonly moderationNotifyMsg?: string | false | null;
  readonly moderationGuidelines?: boolean;
  readonly moderationGuidelinesMsg?: string | false | null;
  readonly accessMode?: AccessMode;
  readonly accessGroupId?: number | false | null;
}

/**
 * The five constraints of mail.group (mail_group.py:206-229), in declaration
 * order. Odoo raises the first one that fails per group; the port returns
 * every message so the caller can decide.
 */
export function validateGroup(values: GroupValidationValues): string[] {
  const errors: string[] = [];
  const moderators = values.moderators ?? [];
  if (moderators.some((moderator) => !moderator.email)) {
    errors.push('Moderators must have an email address.');
  }
  if (values.moderationNotify && !values.moderationNotifyMsg) {
    errors.push('The notification message is missing.');
  }
  if (values.moderationGuidelines && !values.moderationGuidelinesMsg) {
    errors.push('The guidelines description is missing.');
  }
  if (values.moderation && moderators.length === 0) {
    errors.push('Moderated group must have moderators.');
  }
  if (values.accessMode === 'groups' && !values.accessGroupId) {
    errors.push('The "Authorized Group" is missing.');
  }
  return errors;
}

/**
 * `_compute_is_member` (mail_group.py:144-158) after the sudo search: the
 * public user is never a member, otherwise a group is a member group when it
 * appears in the member rows of the user's partner.
 */
export function computeIsMember(
  isPublicUser: boolean,
  groupIds: readonly number[],
  memberGroupIds: Iterable<number>,
): boolean[] {
  if (isPublicUser) return groupIds.map(() => false);
  const memberGroups = new Set(memberGroupIds);
  return groupIds.map((groupId) => memberGroups.has(groupId));
}

/** `_compute_is_moderator` (mail_group.py:174-178). */
export function computeIsModerator(userId: number, moderatorIds: Iterable<number>): boolean {
  for (const id of moderatorIds) {
    if (id === userId) return true;
  }
  return false;
}

/** `_compute_can_manage_group` (mail_group.py:185-190): admin or moderator. */
export function computeCanManageGroup(isAdmin: boolean, isModerator: boolean): boolean {
  return isAdmin || isModerator;
}

export interface AliasError {
  readonly code: string;
  readonly message: string;
}

/** AliasError code used for both access errors (mail_group.py:259, 264). */
export const ALIAS_ERROR_MEMBERS_RESTRICTED = 'error_mail_group_members_restricted';

/**
 * `_alias_get_error` (mail_group.py:251-268) after the searches: the caller
 * normalizes the sender, checks access_group_id.user_ids and finds a member.
 * Groups privacy wins over members privacy, as in the `elif` chain.
 */
export function checkAliasSenderAccess(input: {
  readonly accessMode: AccessMode;
  readonly emailHasAccessGroup: boolean;
  readonly memberExists: boolean;
}): AliasError | null {
  if (input.accessMode === 'groups' && !input.emailHasAccessGroup) {
    return {
      code: ALIAS_ERROR_MEMBERS_RESTRICTED,
      message: 'Only selected groups of users can send email to the mailing list.',
    };
  }
  if (input.accessMode === 'members' && !input.memberExists) {
    return {
      code: ALIAS_ERROR_MEMBERS_RESTRICTED,
      message: 'Only members can send email to the mailing list.',
    };
  }
  return null;
}

/**
 * `_routing_check_route` (mail_group.py:536-554): an incoming email routed to
 * a closed group bounces. The bounce email itself is mail.thread behavior.
 */
export function shouldBounceClosedGroup(routeModel: string, isClosed: boolean): boolean {
  return routeModel === 'mail.group' && isClosed;
}

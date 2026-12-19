/**
 * The `res.partner` fields read by `_default_partner_ids`
 * (portal_wizard.py:24-36): the partner's children and their `type`.
 */
export interface PartnerContacts {
  readonly childIds: readonly number[];
  readonly childTypes: Readonly<Record<number, string>>;
}

/**
 * `_default_partner_ids` (portal_wizard.py:24-36): every browsed partner plus
 * its `contact`/`other` children, deduplicated. Odoo builds a Python set, so
 * the order is unspecified; this port returns first-seen order and callers
 * should treat it as a set. `Command.link(id)` is the plain id here.
 */
export function defaultPartnerIds(
  partnerIds: readonly number[],
  partners: ReadonlyMap<number, PartnerContacts>,
): number[] {
  const contactIds = new Set<number>();
  for (const partnerId of partnerIds) {
    const partner = partners.get(partnerId);
    if (!partner) continue;
    for (const childId of partner.childIds) {
      const type = partner.childTypes[childId];
      if (type === 'contact' || type === 'other') contactIds.add(childId);
    }
    contactIds.add(partnerId);
  }
  return [...contactIds];
}

/** One `Command.create` for `portal.wizard.user` (portal_wizard.py:38-47). */
export interface CreatePortalWizardUserCommand {
  readonly operation: 'create';
  readonly values: {
    readonly partner_id: number;
    readonly email: string | null;
  };
}

/**
 * `_compute_user_ids` (portal_wizard.py:38-47): one created wizard user per
 * selected partner, carrying the partner's email.
 */
export function computeUserIdsCommands(
  partners: readonly { readonly id: number; readonly email: string | null }[],
): CreatePortalWizardUserCommand[] {
  return partners.map((partner) => ({
    operation: 'create',
    values: { partner_id: partner.id, email: partner.email },
  }));
}

/** `_compute_user_id` (portal_wizard.py:112-116): the first user, or null. */
export function computeUserId(userIds: readonly number[]): number | null {
  return userIds[0] ?? null;
}

/**
 * `_action_open_modal` (portal_wizard.py:62-72): the window action that keeps
 * the wizard modal open. The translated title is the English source string.
 */
export function actionOpenModal(id: number): Record<string, unknown> {
  return {
    name: 'Portal Access Management',
    type: 'ir.actions.act_window',
    res_model: 'portal.wizard',
    view_mode: 'form',
    res_id: id,
    target: 'new',
  };
}

/** The `res.users` values `_compute_group_details` reads (portal_wizard.py:118-132). */
export interface WizardUserGroupsInput {
  /** Whether a user record exists for the partner. */
  readonly exists: boolean;
  readonly active: boolean;
  readonly isInternal: boolean;
  readonly isPortal: boolean;
}

/** The two computed flags of `_compute_group_details` (portal_wizard.py:118-132). */
export interface WizardUserGroups {
  readonly isInternal: boolean;
  readonly isPortal: boolean;
}

/**
 * `_compute_group_details` (portal_wizard.py:118-132): an internal user (even
 * archived) is internal only; an active portal user is portal only; anything
 * else is neither.
 */
export function computeGroupDetails(user: WizardUserGroupsInput): WizardUserGroups {
  if (user.exists && user.isInternal) return { isInternal: true, isPortal: false };
  if (user.exists && user.active && user.isPortal) {
    return { isInternal: false, isPortal: true };
  }
  return { isInternal: false, isPortal: false };
}

/** Inputs of `_compute_email_state` for one wizard user (portal_wizard.py:97-110). */
export interface EmailStateInput {
  /** `email_normalize(self.email)`; the Odoo helper is the caller's. */
  readonly normalizedEmail: string | null;
  /** `res.users.search_read([('login', 'in', normalized)], ['id', 'login'])`. */
  readonly existingUsers: readonly { readonly id: number; readonly login: string }[];
  /** The partner's current user id, or null. */
  readonly userId: number | null;
}

/** `email_state` selection values (portal_wizard.py:87-91). */
export type EmailState = 'ok' | 'ko' | 'exist';

/**
 * `_compute_email_state` (portal_wizard.py:97-110): no normalized email is
 * invalid; a user with the same login but another id is already registered;
 * otherwise the email is valid.
 */
export function computeEmailState(input: EmailStateInput): EmailState {
  if (!input.normalizedEmail) return 'ko';
  const similar = input.existingUsers.some(
    (user) => user.login === input.normalizedEmail && user.id !== input.userId,
  );
  return similar ? 'exist' : 'ok';
}

/** `_get_similar_users_domain` (portal_wizard.py:259-265). */
export function getSimilarUsersDomain(
  normalizedEmails: readonly string[],
): readonly (readonly ['login', 'in', readonly string[]])[] {
  return [['login', 'in', [...normalizedEmails]]];
}

/** `_get_similar_users_fields` (portal_wizard.py:267-270). */
export function getSimilarUsersFields(): string[] {
  return ['id', 'login'];
}

/** `_is_portal_similar_than_user` (portal_wizard.py:272-276). */
export function isPortalSimilarThanUser(input: {
  readonly userLogin: string;
  readonly userId: number;
  readonly portalNormalizedEmail: string | null;
  readonly portalUserId: number | null;
}): boolean {
  return input.userLogin === input.portalNormalizedEmail && input.userId !== input.portalUserId;
}

/** A validation result: Odoo raises `UserError` on the error branch. */
export type WizardCheck = { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * `_assert_user_email_uniqueness` (portal_wizard.py:245-251): the two
 * `UserError` messages, with the partner name interpolated. Translations are
 * out of scope; the English source strings are returned.
 */
export function assertUserEmailUniqueness(input: {
  readonly emailState: EmailState;
  readonly partnerName: string;
}): WizardCheck {
  if (input.emailState === 'ko') {
    return {
      ok: false,
      message: `The contact "${input.partnerName}" does not have a valid email.`,
    };
  }
  if (input.emailState === 'exist') {
    return {
      ok: false,
      message: `The contact "${input.partnerName}" has the same email as an existing user`,
    };
  }
  return { ok: true };
}

/** The write planned by `_update_partner_email` (portal_wizard.py:253-257). */
export interface PartnerEmailPlan {
  readonly write: boolean;
  readonly email: string | null;
}

/**
 * `_update_partner_email` (portal_wizard.py:253-257): write the normalized
 * email only when it is valid and differs from the partner's normalized one.
 */
export function updatePartnerEmail(input: {
  readonly emailState: EmailState;
  readonly normalizedEmail: string | null;
  readonly partnerNormalizedEmail: string | null;
}): PartnerEmailPlan {
  if (input.emailState === 'ok' && input.partnerNormalizedEmail !== input.normalizedEmail) {
    return { write: true, email: input.normalizedEmail };
  }
  return { write: false, email: null };
}

/**
 * The guard of `action_grant_access` (portal_wizard.py:134-166): a partner
 * that is already portal or internal cannot be granted again.
 */
export function grantAccessCheck(input: {
  readonly isPortal: boolean;
  readonly isInternal: boolean;
  readonly partnerName: string;
}): WizardCheck {
  if (input.isPortal || input.isInternal) {
    return {
      ok: false,
      message: `The partner "${input.partnerName}" already has the portal access.`,
    };
  }
  return { ok: true };
}

/**
 * `group_ids` commands written by `action_grant_access`
 * (portal_wizard.py:152-158): link `base.group_portal`, unlink
 * `base.group_public`.
 */
export function grantAccessGroupCommands(
  portalGroupId: number,
  publicGroupId: number,
): readonly (readonly [4 | 3, number])[] {
  return [
    [4, portalGroupId],
    [3, publicGroupId],
  ];
}

/** The guard of `action_revoke_access` (portal_wizard.py:168-188). */
export function revokeAccessCheck(input: {
  readonly isPortal: boolean;
  readonly partnerName: string;
}): WizardCheck {
  if (!input.isPortal) {
    return {
      ok: false,
      message: `The partner "${input.partnerName}" has no portal access or is internal.`,
    };
  }
  return { ok: true };
}

/** The guard of `action_invite_again` (portal_wizard.py:190-201). */
export function inviteAgainCheck(input: {
  readonly isPortal: boolean;
  readonly partnerName: string;
}): WizardCheck {
  if (!input.isPortal) {
    return {
      ok: false,
      message: `You should first grant the portal access to the partner "${input.partnerName}".`,
    };
  }
  return { ok: true };
}

/** Values `default_get` sets on the share wizard (portal_share.py:12-20). */
export interface ShareWizardDefaults {
  readonly res_model: string | false;
  readonly res_id: number | false;
  readonly share_link: string | false;
}

/**
 * `default_get` (portal_share.py:12-20): the related model and id come from
 * the active record, and the share link is the record's base URL plus its
 * redirect share URL. The `super()` values and the ORM browse are the
 * caller's.
 */
export function defaultGetValues(input: {
  readonly activeModel: string | false | null;
  readonly activeId: number | false | null;
  readonly baseUrl: string;
  readonly shareUrl: string;
}): ShareWizardDefaults {
  const resModel = input.activeModel || false;
  const resId = input.activeId || false;
  return {
    res_model: resModel,
    res_id: resId,
    share_link: resModel && resId ? `${input.baseUrl}${input.shareUrl}` : false,
  };
}

/**
 * `_selection_target_model` (portal_share.py:22-24): `(model, name)` pairs for
 * every `ir.model` record, in the caller's search order.
 */
export function selectionTargetModel(
  models: readonly { readonly model: string; readonly name: string }[],
): (readonly [string, string])[] {
  return models.map((model) => [model.model, model.name] as const);
}

/**
 * `_compute_resource_ref` (portal_share.py:34-40): `model,id` with a zero id
 * when empty, or null when the model is missing or unknown to the registry.
 */
export function computeResourceRef(input: {
  readonly resModel: string | false | null;
  readonly resId: number | false | null;
  readonly knownModels: ReadonlySet<string>;
}): string | null {
  if (!input.resModel || !input.knownModels.has(input.resModel)) return null;
  return `${input.resModel},${input.resId || 0}`;
}

/**
 * `_compute_share_link` (portal_share.py:42-50): only a `portal.mixin` record
 * with an id gets the base URL plus its redirect share URL, else false.
 */
export function computeShareLink(input: {
  readonly resModel: string | false | null;
  readonly resId: number | false | null;
  readonly isPortalMixin: boolean;
  readonly baseUrl: string;
  readonly shareUrl: string;
}): string | false {
  if (!input.resModel) return false;
  if (!input.isPortalMixin || !input.resId) return false;
  return `${input.baseUrl}${input.shareUrl}`;
}

/**
 * `_compute_access_warning` (portal_share.py:52-59): the record's
 * `access_warning` for a `portal.mixin` record with an id, else false.
 */
export function computeAccessWarning(input: {
  readonly resModel: string | false | null;
  readonly resId: number | false | null;
  readonly isPortalMixin: boolean;
  readonly accessWarning: string | false | null;
}): string | false {
  if (!input.resModel) return false;
  if (!input.isPortalMixin || !input.resId) return false;
  return input.accessWarning || false;
}

/**
 * The partner split of `action_send_mail` (portal_share.py:124-147): partners
 * receiving the public link and partners receiving an individual signup link.
 */
export interface SharePartnerSplit {
  readonly publicPartners: readonly number[];
  readonly signupPartners: readonly number[];
}

/**
 * `action_send_mail` partner split (portal_share.py:125-131). Odoo computes
 * `scope or 'b2c' == 'b2c'`; `==` binds tighter than `or`, so the signup
 * branch is always enabled and the invitation scope has no effect. That
 * quirk is preserved: without an access token, partners with a user get the
 * public link and the others get a signup link.
 */
export function splitSharePartners(input: {
  readonly partnerIds: readonly number[];
  readonly partnerHasUser: (partnerId: number) => boolean;
  readonly recordHasAccessToken: boolean;
  readonly signupInvitationScope?: string | null;
}): SharePartnerSplit {
  const signupEnabled = Boolean(input.signupInvitationScope) || true;
  const publicPartners =
    input.recordHasAccessToken || !signupEnabled
      ? [...input.partnerIds]
      : input.partnerIds.filter((partnerId) => input.partnerHasUser(partnerId));
  const publicSet = new Set(publicPartners);
  return {
    publicPartners,
    signupPartners: input.partnerIds.filter((partnerId) => !publicSet.has(partnerId)),
  };
}

/**
 * The label of one partner in `_log_share_message` (portal_share.py:113-122):
 * `Name (email)` when the email is set, the name otherwise.
 */
export function formatSharePartner(partner: {
  readonly name: string;
  readonly email?: string | false | null;
}): string {
  return partner.email ? `${partner.name} (${partner.email})` : partner.name;
}

/**
 * The `standard` list style of babel's `format_list` for English
 * (`en_US`): `A`, `A and B`, `A, B, and C`. Other locales are a documented gap.
 */
export function formatListEn(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * `_log_share_message` body (portal_share.py:113-122): the model display name
 * and the formatted partner list. The locale-dependent `format_list` is
 * reduced to English.
 */
export function formatShareLogMessage(
  modelName: string,
  partners: readonly { readonly name: string; readonly email?: string | false | null }[],
): string {
  return `${modelName} shared with ${formatListEn(partners.map(formatSharePartner))}`;
}

/**
 * The notification returned by `action_send_mail` (portal_share.py:139-147),
 * with the English source strings (translations out of scope).
 */
export function shareNotificationAction(): Record<string, unknown> {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      title: 'Shared successfully',
      message: 'An email invitation has been sent to the selected users.',
      type: 'success',
      sticky: false,
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}

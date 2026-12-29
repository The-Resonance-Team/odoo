// Pure port of auth_totp_portal's res.users.get_totp_invite_url.
// Source: odoo-old/addons/auth_totp_portal/models/res_users.py:10-14

/** The portal security page returned to non-internal users (:12). */
export const PORTAL_SECURITY_URL = '/my/security';

/**
 * `get_totp_invite_url` (:10-14): a non-internal user is sent to the portal
 * security page; an internal user keeps the URL the auth_totp stack resolves
 * through `super()` (auth_totp_mail's backend action when it is installed).
 *
 * `_is_internal()` is `has_group('base.group_user')` on the record
 * (odoo/addons/base/models/res_users.py:1276-1278), so the caller passes the
 * boolean; the recordset and the super() chain stay outside.
 */
export function getTotpInviteUrl(isInternal: boolean, internalInviteUrl: string): string {
  return isInternal ? internalInviteUrl : PORTAL_SECURITY_URL;
}

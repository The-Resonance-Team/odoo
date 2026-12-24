// Pure ports of the auth_totp_mail code e-mail and the login controller.
// Source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee): _send_totp_mail_code :181-214; and
// controllers/home.py: web_totp :11-32. Rendering the QWeb template and
// sending the mail stay with the caller.

import { TotpMailError } from './errors';
import { pythonCapitalize } from './py-repr';
import { MFA_TYPE_TOTP_MAIL } from './mfa';

/** _send_totp_mail_code (:183-186): a user without an e-mail cannot receive a code. */
export function checkTotpMailRecipient(email: string | null | undefined, name: string): void {
  if (!email) {
    throw new TotpMailError('no-email', `Cannot send email: user ${name} has no email address.`);
  }
}

export interface TotpMailCodeContextInput {
  /** request.httprequest.user_agent.platform. */
  readonly platform?: string | null;
  /** request.httprequest.user_agent.browser. */
  readonly browser?: string | null;
  /** request.httprequest.environ['REMOTE_ADDR']. */
  readonly ip?: string | null;
  /** request.geoip.city.name. */
  readonly city?: string | null;
  /** request.geoip.country_name. */
  readonly countryName?: string | null;
}

export interface TotpMailCodeContext {
  readonly location: string | null;
  readonly device: string | null;
  readonly browser: string | null;
  readonly ip: string | null;
}

/**
 * _send_totp_mail_code (:189-200): the context the code template reads.
 * Location needs a city; device and browser are Python-capitalized.
 */
export function buildTotpMailCodeContext(input: TotpMailCodeContextInput): TotpMailCodeContext {
  return {
    location: input.city ? `${input.city}, ${input.countryName ?? ''}` : null,
    device: input.platform ? pythonCapitalize(input.platform) : null,
    browser: input.browser ? pythonCapitalize(input.browser) : null,
    ip: input.ip ?? null,
  };
}

export interface TotpMailCodeEmailValues {
  readonly email_to: string;
  readonly email_cc: false;
  readonly auto_delete: true;
  readonly recipient_ids: [];
  readonly partner_ids: [];
  readonly scheduled_date: false;
}

/** _send_totp_mail_code (:202-209): the forced mail values of the code mail. */
export function buildTotpMailCodeEmailValues(email: string): TotpMailCodeEmailValues {
  return {
    email_to: email,
    email_cc: false,
    auto_delete: true,
    recipient_ids: [],
    partner_ids: [],
    scheduled_date: false,
  };
}

/** AccessDenied raised by the mail controller for a missing pre-authentication. */
export const TOTP_MAIL_PRE_AUTH_REQUIRED = 'The user must still be in the pre-authentication phase';

export interface WebTotpInput {
  /** The response status returned by auth_totp's web_totp. */
  readonly statusCode: number;
  /** response.qcontext['user']._mfa_type(). */
  readonly mfaType?: string | null;
  /** request.session['pre_uid']. */
  readonly preUid?: number | null;
  /** request.session.uid. */
  readonly sessionUid?: number | null;
}

export type WebTotpPlan =
  | { readonly action: 'passthrough' }
  | { readonly action: 'deny'; readonly message: string }
  | { readonly action: 'send-code' };

/**
 * controllers/home.py web_totp (:13-32): a non-200 or non-mail response passes
 * through; the mail method needs a session still pre-authenticated for the
 * user; otherwise the code mail is sent. Sending and error capture are the
 * caller's.
 */
export function planWebTotp(input: WebTotpInput): WebTotpPlan {
  if (input.statusCode !== 200 || input.mfaType !== MFA_TYPE_TOTP_MAIL) {
    return { action: 'passthrough' };
  }
  if (!input.preUid || input.sessionUid) {
    return { action: 'deny', message: TOTP_MAIL_PRE_AUTH_REQUIRED };
  }
  return { action: 'send-code' };
}

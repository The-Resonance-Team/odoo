// Pure ports of the mass_mailing tokens and recipient URLs.
// Source: odoo-old/addons/mass_mailing/models/mailing.py
//   _get_unsubscribe_oneclick_url       :1074-1085
//   _get_unsubscribe_url                :1087-1098
//   _get_view_url                       :1100-1111
//   _generate_mailing_report_token      :1364-1368
//   _generate_mailing_recipient_token   :1552-1564
// and odoo-old/addons/mass_mailing/models/mail_mail.py
//   _generate_mail_recipient_token      :27-28
//   _get_tracking_url                  :17-25
// plus odoo-old/odoo/tools/misc.py hmac:1797-1827 and the token check of
// controllers/main.py _check_mailing_email_token:18-52.
// HMAC uses the database secret; the secret is an input here.

import { createHmac } from 'node:crypto';

import { pythonTupleRepr } from './python-literal';

/** HMAC scope of the mail-open token (mail_mail.py:28). */
export const MAIL_OPEN_TOKEN_SCOPE = 'mass_mailing-mail_mail-open';

/** HMAC scope of the report-opt-out token (mailing.py:1368). */
export const REPORT_TOKEN_SCOPE = 'mailing-report-deactivated';

/** odoo/tools/misc.py hmac (1797-1827): the message is repr((scope, message)). */
export function generateScopedToken(input: {
  secret: string;
  scope: string;
  message: string | number;
  algorithm?: 'sha256' | 'sha512';
}): string {
  if (!input.scope) {
    throw new Error('Non-empty scope required');
  }
  if (!input.secret) {
    throw new Error('Non-empty secret required');
  }
  const payload = pythonTupleRepr([input.scope, input.message]);
  return createHmac(input.algorithm ?? 'sha256', input.secret)
    .update(payload, 'utf8')
    .digest('hex');
}

/** `mail.mail._generate_mail_recipient_token` (mail_mail.py:27-28). */
export function generateMailRecipientToken(input: { secret: string; mailId: number }): string {
  return generateScopedToken({
    secret: input.secret,
    scope: MAIL_OPEN_TOKEN_SCOPE,
    message: input.mailId,
  });
}

/** `mailing.mailing._generate_mailing_report_token` (mailing.py:1364-1368). */
export function generateMailingReportToken(input: { secret: string; userId: number }): string {
  return generateScopedToken({
    secret: input.secret,
    scope: REPORT_TOKEN_SCOPE,
    message: input.userId,
  });
}

/**
 * `_generate_mailing_recipient_token` (mailing.py:1552-1564): SHA-512 HMAC of
 * repr((dbname, mailing_id, int(document_id), email)) with database.secret.
 */
export function generateMailingRecipientToken(input: {
  secret: string;
  dbname: string;
  mailingId: number;
  documentId: number | string;
  email: string;
}): string {
  if (typeof input.email !== 'string') {
    throw new Error('email must be a string');
  }
  const payload = pythonTupleRepr([
    input.dbname,
    input.mailingId,
    Math.trunc(Number(input.documentId)),
    input.email,
  ]);
  return createHmac('sha512', input.secret).update(payload, 'utf8').digest('hex');
}

/** Odoo `consteq`: same length and content, without early exit. */
export function constantTimeEquals(
  left: string | false | null,
  right: string | false | null,
): boolean {
  const leftValue = left || '';
  const rightValue = right || '';
  if (leftValue.length !== rightValue.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < leftValue.length; index += 1) {
    difference |= leftValue.charCodeAt(index) ^ rightValue.charCodeAt(index);
  }
  return difference === 0;
}

/** Python urllib quote_plus, which werkzeug's url_encode uses for pairs. */
export function urlEncode(params: Readonly<Record<string, string | number>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(String(key))}=${quotePlus(String(value))}`)
    .join('&');
}

function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** urllib.parse.urljoin for a relative path: an absolute URL wins. */
export function urlJoin(base: string, path: string): string {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path)) {
    return path;
  }
  return new URL(path, base).toString();
}

export interface MailingRecipientUrlInput {
  readonly baseUrl: string;
  readonly mailingId: number;
  readonly email: string;
  readonly resId: number | string;
  readonly hashToken: string;
}

function mailingRecipientUrl(route: string, input: MailingRecipientUrlInput): string {
  const params = urlEncode({
    document_id: input.resId,
    email: input.email,
    hash_token: input.hashToken,
  });
  return urlJoin(input.baseUrl, `mailing/${input.mailingId}/${route}?${params}`);
}

/** `_get_unsubscribe_oneclick_url` (mailing.py:1074-1085). */
export function computeUnsubscribeOneclickUrl(input: MailingRecipientUrlInput): string {
  return mailingRecipientUrl('unsubscribe_oneclick', input);
}

/** `_get_unsubscribe_url` (mailing.py:1087-1098). */
export function computeUnsubscribeUrl(input: MailingRecipientUrlInput): string {
  return mailingRecipientUrl('confirm_unsubscribe', input);
}

/** `_get_view_url` (mailing.py:1100-1111). */
export function computeViewUrl(input: MailingRecipientUrlInput): string {
  return mailingRecipientUrl('view', input);
}

/** `mail.mail._get_tracking_url` (mail_mail.py:17-25). */
export function computeTrackingUrl(input: {
  baseUrl: string;
  mailId: number;
  token: string;
}): string {
  return urlJoin(input.baseUrl, `mail/track/${input.mailId}/${input.token}/blank.gif`);
}

/** The report deactivation link of the controller route (controllers/main.py:427-431). */
export function computeReportUnsubscribeUrl(input: {
  baseUrl: string;
  token: string;
  userId: number;
}): string {
  return urlJoin(
    input.baseUrl,
    `mailing/report/unsubscribe?${urlEncode({ token: input.token, user_id: input.userId })}`,
  );
}

export type TokenCheckResult = 'ok' | 'bad-request' | 'not-found' | 'unauthorized';

/**
 * `_check_mailing_email_token` decision (controllers/main.py:18-52): which
 * outcome the given credentials produce. `expectedToken` is the token the
 * mailing generates for (documentId, email), computed by the caller.
 */
export function checkMailingEmailToken(input: {
  hashToken: string | false | null;
  isPublicUser: boolean;
  mailingId: number | false | null;
  hasMailingGroup: boolean;
  email: string | false | null;
  documentId: number | string | false | null;
  requiredMailingId: boolean;
  mailingExists: boolean;
  expectedToken: string | null;
}): TokenCheckResult {
  if (!input.hashToken) {
    if (input.isPublicUser) {
      return 'bad-request';
    }
    if (input.mailingId && !input.hasMailingGroup) {
      return 'bad-request';
    }
  }
  if (input.hashToken && (!input.mailingId || !input.email || !input.documentId)) {
    return 'bad-request';
  }
  if (input.mailingId) {
    if (!input.mailingExists) {
      return 'not-found';
    }
    if (input.hashToken && !constantTimeEquals(input.expectedToken, input.hashToken)) {
      return 'unauthorized';
    }
  } else if (input.requiredMailingId) {
    return 'bad-request';
  }
  return 'ok';
}

/**
 * `_fetch_user_information` (controllers/main.py:60-63): the token path keeps
 * the given email and token; a logged user without one uses their own email.
 */
export function fetchUserInformation(input: {
  email: string | null;
  hashToken: string | null;
  isPublicUser: boolean;
  userEmailNormalized: string;
}): { email: string | null; hashToken: string | null } {
  if (input.hashToken || input.isPublicUser) {
    return { email: input.email, hashToken: input.hashToken };
  }
  return { email: input.userEmailNormalized, hashToken: null };
}

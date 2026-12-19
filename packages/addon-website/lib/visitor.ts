// `website.visitor` pure decisions, ported from Odoo 20
// addons/website/models/website_visitor.py.

import { createHash } from 'node:crypto';

/**
 * Python `repr` of a string, as used to build the visitor access token:
 * single quotes by default, double quotes when the value contains a single
 * quote but no double quote, with the usual escapes.
 */
export function pythonRepr(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let body = '';
  for (const char of value) {
    if (char === '\\') {
      body += '\\\\';
    } else if (char === quote) {
      body += `\\${quote}`;
    } else if (char === '\n') {
      body += '\\n';
    } else if (char === '\r') {
      body += '\\r';
    } else if (char === '\t') {
      body += '\\t';
    } else if (char.codePointAt(0)! < 0x20 || char.codePointAt(0) === 0x7f) {
      body += `\\x${char.codePointAt(0)!.toString(16).padStart(2, '0')}`;
    } else {
      body += char;
    }
  }
  return `${quote}${body}${quote}`;
}

/**
 * Visitor access token (website_visitor.py:34-56 `_get_access_token`): the
 * partner id for a logged-in user, otherwise a 32-char sha1 of the repr of
 * (remote address, user agent, session id).
 */
export function getAccessToken(input: {
  isPublicUser: boolean;
  partnerId: number;
  remoteAddr: string | null;
  userAgent: string | null;
  sessionSid: string;
}): number | string {
  if (!input.isPublicUser) {
    return input.partnerId;
  }
  const message = `(${[
    pythonRepr(input.remoteAddr),
    pythonRepr(input.userAgent),
    pythonRepr(input.sessionSid),
  ].join(', ')})`;
  return createHash('sha1').update(message, 'utf8').digest('hex').slice(0, 32);
}

/**
 * Whether a 32-char token is anonymous (no partner) or the partner id it
 * encodes (website_visitor.py:92-103 `_compute_partner_id`).
 */
export function computePartnerId(accessToken: string): number | null {
  if (accessToken.length === 32) {
    return null;
  }
  return Number(accessToken);
}

/**
 * Visitor activity values (website_visitor.py:181-184 `_compute_time_statistics`):
 * connected when the last page view is less than five minutes old.
 */
export function computeTimeStatistics(input: {
  lastConnection: Date;
  now: Date;
  formatTimeAgo: (elapsedMs: number) => string;
}): { timeSinceLastAction: string; isConnected: boolean } {
  const elapsed = input.now.getTime() - input.lastConnection.getTime();
  return {
    timeSinceLastAction: input.formatTimeAgo(elapsed),
    isConnected: elapsed < 5 * 60 * 1000,
  };
}

/**
 * Domain of the inactive visitors cleaned by the cron
 * (website_visitor.py:336-347 `_inactive_visitors_domain`): no partner and no
 * connection for 'website.visitor.live.days' days, 60 by default.
 */
export function inactiveVisitorsDomain(input: { liveDays: number | null | undefined; now: Date }): {
  lastConnectionBefore: Date;
  partnerIdIsFalse: true;
} {
  const delayDays = input.liveDays || 60;
  return {
    lastConnectionBefore: new Date(input.now.getTime() - delayDays * 24 * 60 * 60 * 1000),
    partnerIdIsFalse: true,
  };
}

/**
 * Visitor timezone (website_visitor.py:375-382 `_get_visitor_timezone`): the
 * cookie when it is a known timezone, else the logged-in user's, else none.
 */
export function getVisitorTimezone(input: {
  cookieTimezone: string | null | undefined;
  validTimezones: ReadonlySet<string>;
  isPublicUser: boolean;
  userTimezone: string | null | undefined;
}): string | null {
  if (input.cookieTimezone && input.validTimezones.has(input.cookieTimezone)) {
    return input.cookieTimezone;
  }
  if (!input.isPublicUser) {
    return input.userTimezone || null;
  }
  return null;
}

/**
 * A new visit is counted when the last connection is more than eight hours old
 * (website_visitor.py:361-373 `_update_visitor_last_visit`, and the SQL upsert
 * at 249-255).
 */
export function shouldIncrementVisitCount(lastConnection: Date, now: Date): boolean {
  return lastConnection.getTime() < now.getTime() - 8 * 60 * 60 * 1000;
}

/** Context of the "Contact Visitor" composer (website_visitor.py:192-197). */
export function prepareMessageComposerContext(partnerId: number): {
  default_model: 'res.partner';
  default_res_ids: number[];
  default_partner_ids: number[];
} {
  return {
    default_model: 'res.partner',
    default_res_ids: [partnerId],
    default_partner_ids: [partnerId],
  };
}

/** The composer is available only with a partner email (website_visitor.py:186-190). */
export function checkForMessageComposer(partnerEmail: string | false | null | undefined): boolean {
  return Boolean(partnerEmail);
}

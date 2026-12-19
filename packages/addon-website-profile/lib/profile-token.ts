// Pure ports of the website_profile email-validation helpers.
// Source: odoo-old/addons/website_profile/models/res_users.py (pinned
// 67611077d3ee):
// - VALIDATION_KARMA_GAIN             :11
// - _generate_profile_token          :26-40
// - _send_profile_validation_email   :42-66
// - _process_profile_validation_token :68-73

import { createHash } from 'node:crypto';

/** Karma granted when a validation token is accepted (res_users.py:11). */
export const VALIDATION_KARMA_GAIN = 3;

export interface ProfileUuidResolution {
  readonly uuid: string;
  /** The value ir.config_parameter must store, or null when nothing changes. */
  readonly valueToStore: string | null;
}

/**
 * The uuid part of _generate_profile_token (res_users.py:31-34): the stored
 * ir.config_parameter 'website_profile.uuid' when truthy, otherwise a freshly
 * generated uuid that must be stored back. get_str returns '' for a missing
 * parameter, so the empty string counts as absent.
 */
export function resolveProfileUuid(
  storedUuid: string | null | undefined,
  generateUuid: () => string,
): ProfileUuidResolution {
  if (storedUuid) {
    return { uuid: storedUuid, valueToStore: null };
  }
  const uuid = generateUuid();
  return { uuid, valueToStore: uuid };
}

/**
 * The midnight timestamp that Python's
 * datetime.now().replace(hour=0, minute=0, second=0, microsecond=0) formats at
 * res_users.py:35-40. Local Y/M/D is used because Odoo's datetime.now() is
 * naive local time.
 */
export function formatMidnight(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} 00:00:00`;
}

export interface ProfileTokenInput {
  readonly now: Date;
  readonly profileUuid: string;
  readonly userId: number;
  readonly email: string;
}

/**
 * The '%s-%s-%s-%s' payload hashed by _generate_profile_token
 * (res_users.py:35-40): midnight, the profile uuid, the user id and the
 * email.
 */
export function profileTokenPayload(input: ProfileTokenInput): string {
  return `${formatMidnight(input.now)}-${input.profileUuid}-${input.userId}-${input.email}`;
}

/**
 * _generate_profile_token (res_users.py:26-40): the lowercase hex SHA-256 of
 * the UTF-8 payload. The uuid lookup/store is the caller's (see
 * resolveProfileUuid).
 */
export function generateProfileToken(input: ProfileTokenInput): string {
  return createHash('sha256').update(profileTokenPayload(input), 'utf8').digest('hex');
}

export type ProfileValidationTokenResult =
  | { readonly accepted: true; readonly karma: number }
  | { readonly accepted: false };

/**
 * _process_profile_validation_token (res_users.py:68-73): the token must
 * equal the freshly generated one AND the user karma must be exactly 0; the
 * write sets karma to VALIDATION_KARMA_GAIN. Odoo returns the write result
 * (True) or False; the accepted result carries the new karma instead.
 */
export function processProfileValidationToken(input: {
  readonly token: string;
  readonly validationToken: string;
  readonly karma: number;
}): ProfileValidationTokenResult {
  if (input.token === input.validationToken && input.karma === 0) {
    return { accepted: true, karma: VALIDATION_KARMA_GAIN };
  }
  return { accepted: false };
}

export type UrlParam = readonly [key: string, value: string];

export interface ProfileValidationParamsInput {
  readonly token: string;
  readonly userId: number;
  readonly email: string;
  /**
   * **kwargs of _send_profile_validation_email, appended after the three
   * defaults (res_users.py:53).
   */
  readonly extra?: Readonly<Record<string, string | number | null | undefined>>;
}

/**
 * The params dict of _send_profile_validation_email (res_users.py:48-53):
 * token, user_id and email in that insertion order, then any extra kwargs.
 * Odoo's url_encode skips None values (odoo/_monkeypatches/werkzeug.py:470-472);
 * null and undefined are skipped here. An empty string is kept.
 */
export function profileValidationParams(input: ProfileValidationParamsInput): UrlParam[] {
  const params: UrlParam[] = [
    ['token', input.token],
    ['user_id', String(input.userId)],
    ['email', input.email],
  ];
  for (const [key, value] of Object.entries(input.extra ?? {})) {
    if (value === null || value === undefined) {
      continue;
    }
    params.push([key, String(value)]);
  }
  return params;
}

/**
 * urllib quote_plus as Odoo's url_encode applies it
 * (odoo/_monkeypatches/werkzeug.py:465-490,586-591): UTF-8 percent encoding
 * with letters, digits and _.-~ safe, space as '+', and everything else
 * (including '/', ':' and '@') escaped.
 */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/**
 * url_encode (odoo/_monkeypatches/werkzeug.py:884-912): key=value pairs joined
 * by the separator, each side quote_plus encoded.
 */
export function urlEncode(params: readonly UrlParam[], separator = '&'): string {
  return params.map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join(separator);
}

/**
 * The token URL of _send_profile_validation_email (res_users.py:54):
 * get_base_url() + '/profile/validate_email?' + url_encode(params).
 */
export function buildProfileValidationUrl(input: {
  readonly baseUrl: string;
  readonly params: readonly UrlParam[];
}): string {
  return `${input.baseUrl}/profile/validate_email?${urlEncode(input.params)}`;
}

export interface ProfileValidationEmailPlanInput extends Omit<ProfileTokenInput, 'email'> {
  readonly email: string | null | undefined;
  /** Whether env.ref('website_profile.validation_email') found a template. */
  readonly hasTemplate: boolean;
  readonly baseUrl: string;
  readonly extraParams?: Readonly<Record<string, string | number | null | undefined>>;
}

export interface ProfileValidationEmailPlan {
  /** False only when the user has no email (res_users.py:43-44). */
  readonly send: boolean;
  /** The token URL handed to the mail template, when there is a template. */
  readonly tokenUrl: string | null;
}

/**
 * The pure part of _send_profile_validation_email (res_users.py:42-66): no
 * email means no send; otherwise a token URL is built only when the mail
 * template exists, and Odoo still returns True without one. Sending the mail
 * and the sudo/context/layout values are outside this package.
 */
export function planProfileValidationEmail(
  input: ProfileValidationEmailPlanInput,
): ProfileValidationEmailPlan {
  if (!input.email) {
    return { send: false, tokenUrl: null };
  }
  if (!input.hasTemplate) {
    return { send: true, tokenUrl: null };
  }
  const token = generateProfileToken({
    now: input.now,
    profileUuid: input.profileUuid,
    userId: input.userId,
    email: input.email,
  });
  const params = profileValidationParams({
    token,
    userId: input.userId,
    email: input.email,
    extra: input.extraParams,
  });
  return { send: true, tokenUrl: buildProfileValidationUrl({ baseUrl: input.baseUrl, params }) };
}

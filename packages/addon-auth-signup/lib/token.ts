// Port of the signup token lifecycle in auth_signup/models/res_partner.py
// (Odoo 20 @ 67611077d3ee): token generation, expiration defaults, payload
// values and the token-to-partner validity decision. The signature codec is
// ./hash-sign, a port of odoo/tools/misc.py hash_sign/verify_hash_signed.
// Browsing the partner, writing signup_type and building the URL stay with the
// caller.

import { randomInt } from 'node:crypto';

import { hashSign, SignupTokenError, verifyHashSigned } from './hash-sign';

/** `random_token`: the 62 characters of `random_token` (res_partner.py:15-18). */
export const SIGNUP_TOKEN_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** `random_token`: 20 characters, about 120 bits of entropy. */
export const SIGNUP_TOKEN_LENGTH = 20;

/** `_generate_signup_token`: fallback `auth_signup.signup.validity.hours`. */
export const DEFAULT_SIGNUP_VALIDITY_HOURS = 144;

/** `_generate_signup_token`: fallback `auth_signup.reset_password.validity.hours`. */
export const DEFAULT_RESET_VALIDITY_HOURS = 4;

/** The HMAC scope `_generate_signup_token` passes to `hash_sign`. */
export const SIGNUP_TOKEN_SCOPE = 'signup';

/** `_generate_signup_token`: `[partner.id, user_ids.ids, login_date, signup_type]`. */
export type SignupTokenPayload = [number, number[], number | null, string | null];

export interface SignupTokenPartner {
  readonly id: number;
  readonly userIds: readonly number[];
  readonly loginDates: readonly (Date | null)[];
  readonly signupType: string | null;
}

/**
 * `random_token` (models/res_partner.py:15-18): 20 characters drawn from the
 * alphabet. Odoo uses `random.SystemRandom`; the default index source is
 * node's cryptographic `randomInt`, and tests may inject a deterministic one.
 */
export function randomSignupToken(
  randomIndex: (maxExclusive: number) => number = (maxExclusive) => randomInt(maxExclusive),
): string {
  let token = '';
  for (let index = 0; index < SIGNUP_TOKEN_LENGTH; index += 1) {
    token += SIGNUP_TOKEN_ALPHABET[randomIndex(SIGNUP_TOKEN_ALPHABET.length)];
  }
  return token;
}

/**
 * `_get_login_date` (models/res_partner.py:165-171): the latest login date of
 * the partner's users as an integer timestamp, or null when none logged in.
 */
export function getLoginDate(loginDates: readonly (Date | null)[]): number | null {
  let latest: number | null = null;
  for (const loginDate of loginDates) {
    if (!loginDate) {
      continue;
    }
    const seconds = Math.trunc(loginDate.getTime() / 1000);
    if (latest === null || seconds > latest) {
      latest = seconds;
    }
  }
  return latest;
}

export interface SignupExpirationOptions {
  /** Explicit expiration in hours; Odoo's `expiration` argument wins when set. */
  readonly expirationHours?: number | null;
  /** `auth_signup.signup.validity.hours`; 0 or absent falls back to 144. */
  readonly signupValidityHours?: number | null;
  /** `auth_signup.reset_password.validity.hours`; 0 or absent falls back to 4. */
  readonly resetValidityHours?: number | null;
}

/**
 * `_generate_signup_token` (models/res_partner.py:173-194): an explicit
 * expiration wins, then a reset token uses the reset parameter or 4 hours and
 * any other token the signup parameter or 144 hours.
 */
export function signupTokenExpirationHours(
  signupType: string | null,
  options: SignupExpirationOptions = {},
): number {
  if (options.expirationHours) {
    return options.expirationHours;
  }
  if (signupType === 'reset') {
    return options.resetValidityHours || DEFAULT_RESET_VALIDITY_HOURS;
  }
  return options.signupValidityHours || DEFAULT_SIGNUP_VALIDITY_HOURS;
}

export interface SignupTokenValues {
  readonly partnerId: number;
  readonly userIds: readonly number[];
  readonly loginDate: number | null;
  readonly signupType: string | null;
}

/** `_generate_signup_token`: the signed payload list, in Odoo order. */
export function signupTokenPayload(values: SignupTokenValues): SignupTokenPayload {
  return [values.partnerId, [...values.userIds], values.loginDate, values.signupType];
}

export interface GenerateSignupTokenOptions extends SignupExpirationOptions {
  readonly partnerId: number;
  readonly userIds: readonly number[];
  readonly loginDates: readonly (Date | null)[];
  readonly signupType: string | null;
  readonly secret: string;
  /** Clock used for the expiration timestamp; defaults to now. */
  readonly now?: Date;
}

/**
 * `_generate_signup_token` (models/res_partner.py:173-194): the signed token
 * for one partner. The expiration is `now + hours` truncated to a timestamp,
 * exactly like Odoo's `int(expiration.timestamp())`.
 */
export function generateSignupToken(options: GenerateSignupTokenOptions): string {
  const now = options.now ?? new Date();
  const hours = signupTokenExpirationHours(options.signupType, options);
  const expirationTimestamp = Math.trunc(now.getTime() / 1000) + hours * 3600;
  return hashSign({
    secret: options.secret,
    scope: SIGNUP_TOKEN_SCOPE,
    messageValues: signupTokenPayload({
      partnerId: options.partnerId,
      userIds: options.userIds,
      loginDate: getLoginDate(options.loginDates),
      signupType: options.signupType,
    }),
    expirationTimestamp,
  });
}

export interface DecodeSignupTokenOptions {
  readonly secret: string;
  readonly token: string;
  readonly now?: Date;
}

/**
 * `_get_partner_from_token` (models/res_partner.py:196-203), payload half:
 * the four decoded values when the signature is valid and unexpired. A token
 * Odoo would reject by raising is rejected here as null, which is how every
 * Odoo caller treats it.
 */
export function decodeSignupToken(options: DecodeSignupTokenOptions): SignupTokenPayload | null {
  let decoded: unknown;
  try {
    decoded = verifyHashSigned({
      secret: options.secret,
      scope: SIGNUP_TOKEN_SCOPE,
      payload: options.token,
      now: options.now,
    });
  } catch (error) {
    if (error instanceof SignupTokenError) {
      return null;
    }
    throw error;
  }
  if (!isSignupTokenPayload(decoded)) {
    return null;
  }
  return decoded;
}

function isSignupTokenPayload(value: unknown): value is SignupTokenPayload {
  if (!Array.isArray(value) || value.length !== 4) {
    return false;
  }
  const [partnerId, userIds, loginDate, signupType] = value as unknown[];
  return (
    typeof partnerId === 'number' &&
    Array.isArray(userIds) &&
    userIds.every((userId) => typeof userId === 'number') &&
    (loginDate === null || typeof loginDate === 'number') &&
    (signupType === null || typeof signupType === 'string')
  );
}

/**
 * `_get_partner_from_token` (models/res_partner.py:196-203), comparison
 * half: the payload belongs to the partner when the id, the user ids, the
 * current login date and signup_type all still match. A login invalidates the
 * token because it changes the login date.
 */
export function matchesSignupPartner(
  payload: SignupTokenPayload,
  partner: SignupTokenPartner,
): boolean {
  const [partnerId, userIds, loginDate, signupType] = payload;
  return (
    partnerId === partner.id &&
    loginDate === getLoginDate(partner.loginDates) &&
    userIds.length === partner.userIds.length &&
    userIds.every((userId, index) => userId === partner.userIds[index]) &&
    signupType === partner.signupType
  );
}

export interface PartnerFromSignupTokenOptions extends DecodeSignupTokenOptions {
  /** The caller's browse of `payload[0]`; null when the partner is gone. */
  readonly lookupPartner: (partnerId: number) => SignupTokenPartner | null;
}

/** `_get_partner_from_token` (models/res_partner.py:196-203) end to end. */
export function partnerFromSignupToken(
  options: PartnerFromSignupTokenOptions,
): SignupTokenPartner | null {
  const payload = decodeSignupToken(options);
  if (!payload) {
    return null;
  }
  const partner = options.lookupPartner(payload[0]);
  if (!partner || !matchesSignupPartner(payload, partner)) {
    return null;
  }
  return partner;
}

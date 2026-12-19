// Port of the signup decisions in auth_signup/models/res_users.py and the
// invitation helpers of models/res_partner.py (Odoo 20 @ 67611077d3ee).
// Creating users, writing values and sending mail stay with the caller.

import { generateSignupToken, type SignupTokenPartner } from './token';

/** A values dict as Odoo passes it: field name to value. */
export type SignupValues = Record<string, unknown>;

/** The partner facts `res.users.signup` reads (models/res_users.py:44-95). */
export interface SignupPartner {
  readonly id: number;
  readonly name: string;
  readonly countryId: number | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly lang: string | null;
  readonly tz: string | null;
  readonly companyId: number | null;
  /** `partner.user_ids`, in Odoo recordset order. */
  readonly userIds: readonly number[];
  /** `partner.user_ids[0].login` when there is a user. */
  readonly firstUserLogin: string;
}

export type SignupPreparation =
  | {
      readonly kind: 'existing-user';
      readonly values: SignupValues;
      readonly login: string;
      readonly password: unknown;
      /** Odoo invalidates the token before the branch: `signup_type = False`. */
      readonly invalidateSignupToken: true;
    }
  | {
      readonly kind: 'new-user';
      readonly values: SignupValues;
      readonly login: unknown;
      readonly password: unknown;
      readonly invalidateSignupToken: boolean;
    };

export interface PrepareSignupOptions {
  readonly token: string | null;
  /** The partner the token resolved to; required in the token branch. */
  readonly partner?: SignupPartner | null;
}

/**
 * `res.users.signup` (models/res_users.py:44-95), the pure decisions: with a
 * token, geolocation values already known on the partner are not overwritten,
 * an existing user keeps its login, name and timezone, and a new user takes
 * the partner's name, id, email fallback and company. Without a token the
 * email falls back to the login. Returns the values to write and the
 * (login, password) pair Odoo returns.
 */
export function prepareSignupValues(
  values: SignupValues,
  options: PrepareSignupOptions,
): SignupPreparation {
  const prepared: SignupValues = { ...values };
  if (options.token) {
    const partner = options.partner;
    if (!partner) {
      throw new Error('prepareSignupValues: a token needs its partner');
    }
    // Avoid overwriting existing (presumably correct) values with geolocation.
    if (partner.countryId || partner.zip || partner.city) {
      delete prepared.city;
      delete prepared.country_id;
    }
    if (partner.lang) {
      delete prepared.lang;
    }
    if (partner.userIds.length > 0) {
      delete prepared.login;
      delete prepared.name;
      if (partner.tz) {
        // Only keep existing users' tz; new users get it at first login.
        delete prepared.tz;
      }
      return {
        kind: 'existing-user',
        values: prepared,
        login: partner.firstUserLogin,
        password: prepared.password,
        invalidateSignupToken: true,
      };
    }
    prepared.name = partner.name;
    prepared.partner_id = partner.id;
    prepared.email = prepared.email || prepared.login;
    if (partner.companyId) {
      prepared.company_id = partner.companyId;
      prepared.company_ids = [[6, 0, [partner.companyId]]];
    }
    return {
      kind: 'new-user',
      values: prepared,
      login: prepared.login,
      password: prepared.password,
      invalidateSignupToken: true,
    };
  }
  prepared.email = prepared.email || prepared.login;
  return {
    kind: 'new-user',
    values: prepared,
    login: prepared.login,
    password: prepared.password,
    invalidateSignupToken: false,
  };
}

export type SignupFailureKind = 'signup-error' | 'user-error';

export interface SignupFailure {
  readonly kind: SignupFailureKind;
  readonly message: string;
}

export interface CheckSignupCreateUserOptions {
  readonly values: SignupValues;
  /** `_get_signup_invitation_scope()`. */
  readonly invitationScope: string;
  /** Result of searching the email domain with active_test disabled. */
  readonly emailAlreadyRegistered: boolean;
}

/**
 * `_signup_create_user` (models/res_users.py:101-111): uninvited signup needs
 * the b2c scope (SignupError), and an email already used by another user is a
 * UserError. Null means both checks pass.
 */
export function checkSignupCreateUser(options: CheckSignupCreateUserOptions): SignupFailure | null {
  if (!Object.hasOwn(options.values, 'partner_id') && options.invitationScope !== 'b2c') {
    return { kind: 'signup-error', message: 'Signup is not allowed for uninvited users' };
  }
  if (options.values.email && options.emailAlreadyRegistered) {
    return {
      kind: 'user-error',
      message: 'Another user is already registered using this email address.',
    };
  }
  return null;
}

export interface CheckTemplateUserOptions {
  readonly templateUserExists: boolean;
  readonly values: SignupValues;
}

/**
 * `_create_user_from_template` (models/res_users.py:120-138): the three
 * ValueError checks, in Odoo order. Null means the copy may proceed.
 */
export function checkTemplateUserValues(options: CheckTemplateUserOptions): string | null {
  if (!options.templateUserExists) {
    return 'Signup: invalid template user';
  }
  if (!options.values.login) {
    return 'Signup: no login given for new user';
  }
  if (!options.values.partner_id && !options.values.name) {
    return 'Signup: no name or partner given for new user';
  }
  return null;
}

export interface SignupTokenInfoPartner {
  readonly name: string;
  readonly userLogins: readonly string[];
  readonly email: string | null;
}

export interface SignupTokenInfo {
  readonly db: string;
  readonly token: string;
  readonly name: string;
  readonly login?: string;
  readonly email?: string;
}

export interface RetrieveSignupInfoOptions {
  readonly db: string;
  readonly token: string;
  /** The partner resolved from the token, or null when it is invalid. */
  readonly partner: SignupTokenInfoPartner | null;
}

/**
 * `_signup_retrieve_info` (models/res_partner.py:135-163): the form values a
 * valid token carries. An existing user contributes its login; a partner
 * without a user contributes its email as both login and email. Null when the
 * token has no partner.
 */
export function retrieveSignupInfo(options: RetrieveSignupInfoOptions): SignupTokenInfo | null {
  const partner = options.partner;
  if (!partner) {
    return null;
  }
  if (partner.userLogins.length > 0) {
    return {
      db: options.db,
      token: options.token,
      name: partner.name,
      login: partner.userLogins[0],
    };
  }
  const login = partner.email || '';
  return { db: options.db, token: options.token, name: partner.name, login, email: login };
}

/** One partner fact set for `signup_get_auth_param`. */
export interface SignupAuthPartner extends SignupTokenPartner {
  readonly firstUserLogin: string;
}

export interface GetSignupAuthParamOptions {
  /** `_get_signup_invitation_scope() == 'b2c'`. */
  readonly allowSignup: boolean;
  readonly partners: readonly SignupAuthPartner[];
  readonly secret: string;
  readonly now?: Date;
  readonly signupValidityHours?: number | null;
  readonly resetValidityHours?: number | null;
}

export type SignupAuthParam =
  | { readonly auth_signup_token: string }
  | { readonly auth_login: string };

/**
 * `signup_get_auth_param` (models/res_partner.py:93-110): in the free-signup
 * scope a partner without a user gets a freshly prepared signup token
 * (`signup_prepare` sets signup_type 'signup'), otherwise a partner with a
 * user gets its first login. Partners with no user and no free signup get
 * nothing. The `signup_type` write is the caller's.
 */
export function getSignupAuthParam(
  options: GetSignupAuthParamOptions,
): Record<number, SignupAuthParam> {
  const result: Record<number, SignupAuthParam> = {};
  for (const partner of options.partners) {
    if (options.allowSignup && partner.userIds.length === 0) {
      result[partner.id] = {
        auth_signup_token: generateSignupToken({
          partnerId: partner.id,
          userIds: partner.userIds,
          loginDates: partner.loginDates,
          signupType: 'signup',
          secret: options.secret,
          now: options.now,
          signupValidityHours: options.signupValidityHours,
          resetValidityHours: options.resetValidityHours,
        }),
      };
    } else if (partner.userIds.length > 0) {
      result[partner.id] = { auth_login: partner.firstUserLogin };
    }
  }
  return result;
}

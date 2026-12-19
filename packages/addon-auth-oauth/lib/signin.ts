// Signin and signup decisions of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/models/res_users.py
//   _generate_signup_values :89-106
//   _auth_oauth_signin      :108-137
//   auth_oauth              :139-154
//   _check_credentials      :156-171

import { parseOAuthState } from './state';

export interface OAuthSigninParams {
  readonly access_token?: string | null;
  readonly state?: string | null;
}

export interface SignupValidation {
  readonly user_id: string;
  readonly email?: string | null;
  readonly name?: string | null;
}

export interface SignupValues {
  readonly name: string | null;
  readonly login: string | null;
  readonly email: string | null;
  readonly oauth_provider_id: number | string;
  readonly oauth_uid: string;
  readonly oauth_access_token: string;
  readonly active: true;
  readonly tz?: string;
}

export interface GenerateSignupValuesInput {
  readonly provider: number | string;
  readonly validation: SignupValidation;
  readonly accessToken: string;
  readonly signupTz?: string | null;
}

/**
 * `_generate_signup_values`: the login and email are the userinfo email or
 * `provider_<id>_user_<uid>`, the name is the userinfo name or that email,
 * the provider and uid are stored, the access token is kept and the user is
 * active; the context timezone is added only when set.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:89-106.
 */
export function generateSignupValues(input: GenerateSignupValuesInput): SignupValues {
  const oauthUid = input.validation.user_id;
  const fallback = `provider_${input.provider}_user_${oauthUid}`;
  const email = input.validation.email !== undefined ? input.validation.email : fallback;
  const name = input.validation.name !== undefined ? input.validation.name : email;
  const values: {
    name: string | null;
    login: string | null;
    email: string | null;
    oauth_provider_id: number | string;
    oauth_uid: string;
    oauth_access_token: string;
    active: true;
    tz?: string;
  } = {
    name,
    login: email,
    email,
    oauth_provider_id: input.provider,
    oauth_uid: oauthUid,
    oauth_access_token: input.accessToken,
    active: true,
  };
  if (input.signupTz) {
    values.tz = input.signupTz;
  }
  return values;
}

export interface PlanOAuthSigninInput {
  readonly provider: number | string;
  readonly validation: SignupValidation;
  readonly params: OAuthSigninParams;
  /** The login of the single user matching provider and uid, or null. */
  readonly existingLogin: string | null;
  readonly noUserCreation?: boolean;
  readonly signupTz?: string | null;
}

export type OAuthSigninPlan =
  | {
      readonly kind: 'existing';
      readonly login: string;
      readonly write: { readonly oauth_access_token: string };
    }
  | { readonly kind: 'none' }
  | {
      readonly kind: 'signup';
      readonly values: SignupValues;
      readonly token: string | null;
    }
  | {
      readonly kind: 'error';
      readonly error: 'missing-access-token' | 'invalid-state';
    };

/**
 * `_auth_oauth_signin`: an existing user gets the access token written and its
 * login returned; otherwise, unless user creation is disabled, the state's
 * signup token and the generated values are handed to signup. The search,
 * the uniqueness assertion, the write and the signup call are the caller's;
 * a missing access token or unreadable state is an error here where Odoo
 * would raise.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:108-137.
 */
export function planOAuthSignin(input: PlanOAuthSigninInput): OAuthSigninPlan {
  const accessToken = input.params.access_token;
  if (input.existingLogin !== null) {
    if (accessToken === undefined || accessToken === null) {
      return { kind: 'error', error: 'missing-access-token' };
    }
    return {
      kind: 'existing',
      login: input.existingLogin,
      write: { oauth_access_token: accessToken },
    };
  }
  if (input.noUserCreation) {
    return { kind: 'none' };
  }
  const parsed = parseOAuthState(input.params.state ?? '');
  if (!parsed.ok) {
    return { kind: 'error', error: 'invalid-state' };
  }
  if (accessToken === undefined || accessToken === null) {
    return { kind: 'error', error: 'missing-access-token' };
  }
  return {
    kind: 'signup',
    values: generateSignupValues({
      provider: input.provider,
      validation: input.validation,
      accessToken,
      signupTz: input.signupTz,
    }),
    token: parsed.state.t ?? null,
  };
}

/**
 * `params.get('access_token')`: the token or null.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:146.
 */
export function accessTokenFromParams(params: OAuthSigninParams): string | null {
  return params.access_token ?? null;
}

export type AuthOAuthResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly dbName: string;
        readonly login: string;
        readonly accessToken: string | null;
      };
    }
  | { readonly ok: false; readonly error: 'access-denied' };

export interface AuthOAuthResultInput {
  readonly dbName: string;
  readonly login: string | null | undefined;
  readonly accessToken: string | null;
}

/**
 * The tail of `auth_oauth`: a falsy login is an AccessDenied, otherwise the
 * credentials are `(dbname, login, access_token)`.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:139-154.
 */
export function resolveAuthOAuthResult(input: AuthOAuthResultInput): AuthOAuthResult {
  if (!input.login) {
    return { ok: false, error: 'access-denied' };
  }
  return {
    ok: true,
    value: {
      dbName: input.dbName,
      login: input.login,
      accessToken: input.accessToken,
    },
  };
}

export interface OAuthCredential {
  readonly type?: string;
  readonly token?: string | null;
}

export interface OAuthCredentialContext {
  readonly uid: number;
  readonly interactive: boolean;
  readonly rpcApiKeysOnly: boolean;
  readonly userActive: boolean;
  readonly storedToken?: string | null;
}

export type OAuthCredentialDecision =
  | { readonly allowed: false }
  | {
      readonly allowed: true;
      readonly uid: number;
      readonly authMethod: 'oauth';
      readonly mfa: 'default';
    };

/**
 * The OAuth branch of `_check_credentials` after the password check failed:
 * only an `oauth_token` credential with a token, when passwords are allowed
 * (interactive or no RPC-API-keys-only), the user is active and the stored
 * token equals the credential token. The search is the caller's and supplies
 * `storedToken`.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:156-171.
 */
export function checkOAuthTokenCredential(
  credential: OAuthCredential,
  context: OAuthCredentialContext,
): OAuthCredentialDecision {
  if (credential.type !== 'oauth_token' || !credential.token) {
    return { allowed: false };
  }
  const passwordAllowed = context.interactive || !context.rpcApiKeysOnly;
  if (passwordAllowed && context.userActive && context.storedToken === credential.token) {
    return {
      allowed: true,
      uid: context.uid,
      authMethod: 'oauth',
      mfa: 'default',
    };
  }
  return { allowed: false };
}

// Userinfo normalization of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/models/res_users.py:62-87

export type UserInfo = Record<string, unknown>;

/**
 * `_auth_oauth_validate` error guard: a truthy `error` in the validation data
 * is raised as an exception with that value.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:67-68.
 */
export function userInfoError(validation: UserInfo): unknown | null {
  return validation.error ? validation.error : null;
}

/**
 * `validation.update(data)`: the data endpoint's fields override the userinfo
 * ones.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:69-71.
 */
export function mergeUserInfo(validation: UserInfo, data: UserInfo): UserInfo {
  return { ...validation, ...data };
}

/** The subject keys, most standard first. */
export const OAUTH_SUBJECT_KEYS = ['sub', 'id', 'user_id'] as const;

/** English source of the translated AccessDenied message. */
export const MISSING_SUBJECT_IDENTITY = 'Missing subject identity';

export type NormalizedUserInfo =
  | { readonly ok: true; readonly value: UserInfo }
  | { readonly ok: false; readonly error: 'missing-subject-identity' };

/**
 * The subject-key unification of `_auth_oauth_validate`: every candidate key
 * is popped, the first truthy one in `sub`, `id`, `user_id` order becomes
 * `user_id`, and no subject is an AccessDenied. Odoo mutates the validation
 * dict; this port returns a copy.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:72-87.
 */
export function normalizeUserInfo(validation: UserInfo): NormalizedUserInfo {
  const value = { ...validation };
  const candidates = OAUTH_SUBJECT_KEYS.map((key) => {
    const entry = value[key];
    delete value[key];
    return entry;
  });
  const subject = candidates.find((candidate) => Boolean(candidate));
  if (!subject) {
    return { ok: false, error: 'missing-subject-identity' };
  }
  value.user_id = subject;
  return { ok: true, value };
}

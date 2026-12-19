// Pure port of base_setup's res.users.web_create_users plan.
//
// Source: odoo-old/addons/base_setup/models/res_users.py
// (Odoo 20 @ 67611077d3ee). Searching the deactivated users, writing,
// creating and the active_test/signup_valid contexts stay in the caller.

/** The UserError raised when Discuss' `email_normalized` field is absent (:16-17). */
export const DISCUSS_REQUIRED_ERROR =
  'You have to install the Discuss application to use this feature.';

export interface ParsedContact {
  readonly name: string;
  /** `parse_contact_from_email(...)[1]`, the normalized email. */
  readonly email: string;
}

/**
 * `odoo.tools.mail.parse_contact_from_email` (odoo/tools/mail.py:1118-1147),
 * not ported here. The caller supplies it, so the plan stays pure.
 */
export type ContactParser = (text: string) => ParsedContact;

/** A user returned by the deactivated-users search (:20-22). */
export interface DeactivatedUser {
  readonly id: number;
  readonly login: string;
  readonly email: string | null;
  readonly emailNormalized: string | null;
}

/** The default values created for one new user (:34). */
export interface WebCreateUserValues {
  readonly login: string;
  readonly name: string;
  readonly email: string;
  readonly active: true;
}

export interface WebCreateUsersPlan {
  /** The UserError message, or null when the plan can run. */
  readonly error: string | null;
  /** Users to reactivate (`user.active = True`, :23-24). */
  readonly reactivateIds: number[];
  /** `mapped('email_normalized')` of the reactivated users (:25). */
  readonly done: Array<string | null>;
  /** Values for each new user (`self.with_context(signup_valid=True).create(...)`, :29-35). */
  readonly createValues: WebCreateUserValues[];
}

export type UserDomainLeaf = readonly [field: string, operator: string, value: unknown];
export type UserDomain = ReadonlyArray<UserDomainLeaf | '|'>;

/**
 * The search domain of `web_create_users` (:20-22): inactive users whose
 * login matches a raw or a normalized email, or whose normalized email
 * matches. The caller runs it with `active_test=False`.
 */
export function buildDeactivatedUserDomain(
  emails: readonly string[],
  emailsNormalized: readonly string[],
): UserDomain {
  return [
    ['active', '=', false],
    '|',
    ['login', 'in', [...emails, ...emailsNormalized]],
    ['email_normalized', 'in', [...emailsNormalized]],
  ];
}

/**
 * `web_create_users` (:13-37): every email is parsed first, then without the
 * Discuss field the call errors before searching. Otherwise the deactivated
 * users returned by `searchDeactivatedUsers` are reactivated, and each
 * remaining raw email is parsed and created as an active user unless its
 * normalized form is already done. Odoo iterates a Python set, so its creation
 * order is arbitrary; this plan keeps the input order and creates each raw
 * email once.
 */
export function planWebCreateUsers(input: {
  readonly emails: readonly string[];
  readonly hasEmailNormalizedField: boolean;
  readonly parseContact: ContactParser;
  /** Runs the `buildDeactivatedUserDomain` search with `active_test=False`. */
  readonly searchDeactivatedUsers: (domain: UserDomain) => readonly DeactivatedUser[];
}): WebCreateUsersPlan {
  const emailsNormalized = input.emails.map((email) => input.parseContact(email).email);
  if (!input.hasEmailNormalizedField) {
    return { error: DISCUSS_REQUIRED_ERROR, reactivateIds: [], done: [], createValues: [] };
  }
  const deactivatedUsers = input.searchDeactivatedUsers(
    buildDeactivatedUserDomain(input.emails, emailsNormalized),
  );
  const done = deactivatedUsers.map((user) => user.emailNormalized);
  const existingEmails = new Set(deactivatedUsers.map((user) => user.email));
  const seen = new Set<string>();
  const createValues: WebCreateUserValues[] = [];
  for (const email of input.emails) {
    if (seen.has(email) || existingEmails.has(email)) {
      continue;
    }
    seen.add(email);
    const { name, email: emailNormalized } = input.parseContact(email);
    if (done.includes(emailNormalized)) {
      continue;
    }
    createValues.push({
      login: emailNormalized,
      name: name || emailNormalized,
      email: emailNormalized,
      active: true,
    });
  }
  return {
    error: null,
    reactivateIds: deactivatedUsers.map((user) => user.id),
    done,
    createValues,
  };
}

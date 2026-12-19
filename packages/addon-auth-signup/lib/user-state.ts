// Port of the remaining pure decisions in auth_signup/models/res_users.py
// (Odoo 20 @ 67611077d3ee): the user status compute, the web-create-users
// plan and the unregistered-user reminder values. The search, the writes,
// the template send and the cron progress stay with the caller.

export type UserState = 'new' | 'active' | 'inactive';

export interface UserStateFacts {
  readonly active: boolean;
  readonly loginDate: Date | null;
}

/** `_compute_state` (models/res_users.py:39-42): inactive, active or invited. */
export function computeUserState(user: UserStateFacts): UserState {
  if (!user.active) {
    return 'inactive';
  }
  return user.loginDate ? 'active' : 'new';
}

export interface WebCreateUserCandidate {
  readonly id: number;
  readonly state: string;
  readonly login: string | null;
  readonly email: string | null;
}

/**
 * `web_create_users` (models/res_users.py:298-305), the search half: invited
 * users whose login or email is in the submitted list.
 */
export function selectInactiveWebCreateUsers(
  candidates: readonly WebCreateUserCandidate[],
  emails: readonly string[],
): WebCreateUserCandidate[] {
  return candidates.filter(
    (candidate) =>
      candidate.state === 'new' &&
      ((candidate.login !== null && emails.includes(candidate.login)) ||
        (candidate.email !== null && emails.includes(candidate.email))),
  );
}

export interface WebCreateUsersPlan {
  /** `set(emails) - set(inactive_users.mapped('email'))`, input order kept. */
  readonly newEmails: string[];
  readonly inactiveUserIds: number[];
  readonly resetInactiveUsers: boolean;
}

/**
 * `web_create_users` (models/res_users.py:298-305), the plan: create only the
 * emails that have no invited user yet, then send the reset/signup mail to the
 * invited ones. Odoo passes a Python set to the super call, so its order is
 * unspecified; this port keeps the submitted order.
 */
export function planWebCreateUsers(
  emails: readonly string[],
  inactiveUsers: readonly Pick<WebCreateUserCandidate, 'id' | 'email'>[],
): WebCreateUsersPlan {
  const knownEmails = new Set(inactiveUsers.map((user) => user.email));
  const newEmails = [...new Set(emails)].filter((email) => !knownEmails.has(email));
  return {
    newEmails,
    inactiveUserIds: inactiveUsers.map((user) => user.id),
    resetInactiveUsers: inactiveUsers.length > 0,
  };
}

export interface ReminderWindow {
  readonly min: Date;
  readonly max: Date;
}

/**
 * `send_unregistered_user_reminder` (models/res_users.py:269-296): users
 * created in the [today - after_days, + 1 day) window.
 */
export function unregisteredReminderWindow(afterDays: number, today: Date): ReminderWindow {
  const dayMs = 24 * 60 * 60 * 1000;
  const min = new Date(today.getTime() - afterDays * dayMs);
  return { min, max: new Date(min.getTime() + dayMs) };
}

/** `send_unregistered_user_reminder`: `f"{u.name} ({u.login})"` per user. */
export function formatInvitedUsers(
  users: readonly { readonly name: string | null; readonly login: string | null }[],
): string[] {
  return users.map((user) => `${user.name ?? ''} (${user.login ?? ''})`);
}

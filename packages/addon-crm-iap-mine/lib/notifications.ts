// Pure ports of crm.iap.lead.helpers._notify_no_more_credit.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_helpers.py:9-30
// The mail template, iap.account and ir.config_parameter reads/writes stay in
// the caller; these helpers decide the guard and the email values.

/** One record that may have created a lead mining request. */
export interface CreatorRecord {
  readonly createUid: bigint | null;
}

/** A `res.users` candidate, with the email `search_read` would return. */
export interface UserEmail {
  readonly id: bigint;
  readonly email: string | null;
}

export interface NoCreditEmailValues {
  readonly email_to: string;
}

/**
 * The `ir.config_parameter` guard: notify only when the parameter is not yet
 * set, so people are not spammed every hour.
 */
export function shouldNotifyNoCredit(alreadyNotified: boolean): boolean {
  return !alreadyNotified;
}

/**
 * The distinct creator emails in first-seen order. Odoo builds two sets, so
 * its order is arbitrary; first-seen is deterministic.
 */
export function collectCreatorEmails(
  records: readonly CreatorRecord[],
  users: readonly UserEmail[],
): readonly string[] {
  const creatorIds = new Set<bigint>();
  for (const record of records) {
    if (record.createUid !== null) {
      creatorIds.add(record.createUid);
    }
  }
  const usersById = new Map(users.map((user) => [user.id, user]));
  const emails = new Set<string>();
  for (const creatorId of creatorIds) {
    const email = usersById.get(creatorId)?.email;
    if (email) {
      emails.add(email);
    }
  }
  return [...emails];
}

/** `email_values = {'email_to': ','.join(emails)}` for the no-credit mail. */
export function buildNoCreditEmailValues(
  records: readonly CreatorRecord[],
  users: readonly UserEmail[],
): NoCreditEmailValues {
  return { email_to: collectCreatorEmails(records, users).join(',') };
}

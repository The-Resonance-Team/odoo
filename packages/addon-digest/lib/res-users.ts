// res.users digest extension.
// Source: odoo-old/addons/digest/models/res_users.py (pinned 67611077d3ee):5-19.

export interface DigestUser {
  readonly id: bigint;
  /** res.users.share: portal and public users are not digest recipients. */
  readonly share: boolean;
}

export interface DefaultDigestSubscriptionInput {
  /** `digest.default_digest_emails` config parameter. */
  readonly digestEmails: boolean;
  /** `digest.default_digest_id` config parameter; 0 or null when unset. */
  readonly digestId: bigint | null;
  /** Whether the configured digest still exists (Odoo's `.exists()`). */
  readonly digestExists: boolean;
  readonly users: readonly DigestUser[];
}

/**
 * res.users.create (:8-19): new non-shared users are subscribed to the default
 * digest when emails are enabled and the configured digest exists. The many2many
 * union is the caller's write; the port returns the user ids to add.
 */
export function planDefaultDigestSubscription(
  input: DefaultDigestSubscriptionInput,
): readonly bigint[] {
  const usersToSubscribe = input.users.filter((user) => !user.share);
  if (
    !input.digestEmails ||
    !input.digestId ||
    !input.digestExists ||
    usersToSubscribe.length === 0
  ) {
    return [];
  }
  return usersToSubscribe.map((user) => user.id);
}

// Pure port of Odoo 20 microsoft_account/models/res_users.py (pinned
// odoo-old 67611077d3ee). The field definitions and the write stay with the
// caller.

/**
 * `fields.Datetime.now() + timedelta(seconds=ttl) if ttl else False`
 * (res_users.py:21): a falsy TTL gives no validity, so the caller stores null.
 */
export function computeMicrosoftTokenValidity(
  now: Date,
  ttl: number | null | undefined,
): Date | null {
  if (!ttl) return null;
  return new Date(now.getTime() + ttl * 1000);
}

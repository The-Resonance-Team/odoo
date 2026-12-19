// TOTP rate-limit decisions of Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/models/res_users.py (pinned 67611077d3ee)
//
// The auth.totp.rate.limit.log search_count/create/unlink and the request's IP
// are the caller's; only the limits and the block decision are ported.

export const TOTP_RATE_LIMITS = {
  send_email: { limit: 5, intervalSeconds: 3600 },
  code_check: { limit: 5, intervalSeconds: 3600 },
} as const;

export type TotpLimitType = keyof typeof TOTP_RATE_LIMITS;

/**
 * The block branch of _totp_rate_limit (res_users.py:120-138): at or above the
 * limit of rows in the interval the action is refused.
 */
export function isTotpRateLimited(limitType: TotpLimitType, count: number): boolean {
  return count >= TOTP_RATE_LIMITS[limitType].limit;
}

/** The AccessDenied description per limit type (res_users.py:133-138). */
export function totpRateLimitMessage(limitType: TotpLimitType): string {
  switch (limitType) {
    case 'send_email':
      return 'You reached the limit of authentication mails sent for your account, please try again later.';
    case 'code_check':
      return 'You reached the limit of code verifications for your account, please try again later.';
  }
}

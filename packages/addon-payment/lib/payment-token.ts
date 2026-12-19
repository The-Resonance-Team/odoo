// `payment.token` pure behavior.
// Source: Odoo 20 addons/payment/models/payment_token.py.

/**
 * Build the token display name, `•••• 1234` style.
 *
 * Odoo `_build_display_name` (payment_token.py:127-164): without a creation
 * date the name is empty; without payment details it is the creation date;
 * otherwise the details are left-padded with up to four bullets and a space
 * when there is room (`shouldPad`), or trimmed from the left when the maximum
 * length is exceeded. Lengths are counted in code points like Python.
 */
export function buildDisplayName(
  token: {
    readonly paymentDetails?: string | null;
    readonly createDate?: Date | null;
  },
  maxLength = 34,
  shouldPad = true,
): string {
  if (!token.createDate) return '';
  const details = [...(token.paymentDetails ?? '')];
  const paddingLength = maxLength - details.length;
  if (details.length === 0) {
    const date = token.createDate;
    const pad = (value: number): string => String(value).padStart(2, '0');
    const dateString = `${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())}`;
    return `Payment details saved on ${dateString}`;
  }
  if (paddingLength >= 2) {
    const padding = shouldPad ? '•'.repeat(Math.min(paddingLength - 1, 4)) + ' ' : '';
    return `${padding}${details.join('')}`;
  }
  if (paddingLength > 0) return details.join('');
  return maxLength > 0 ? details.slice(-maxLength).join('') : '';
}

/**
 * Check that tokens may be unarchived.
 *
 * Odoo `write` (payment_token.py:86-104) refuses to unarchive a token whose
 * payment method or provider is inactive. Returns Odoo's error message, or
 * null when the write is allowed. Only relevant when setting active to true.
 */
export function checkTokenCanBeUnarchived(
  tokens: readonly {
    readonly paymentMethodActive: boolean;
    readonly providerActive: boolean;
  }[],
): string | null {
  if (tokens.some((token) => !token.paymentMethodActive || !token.providerActive)) {
    return "You can't unarchive tokens linked to inactive payment methods or archived providers.";
  }
  return null;
}

/**
 * `_check_partner_is_never_public` (payment_token.py:106-113): no token may
 * be assigned to the public partner.
 */
export function checkPartnerIsNotPublic(isPublic: boolean): string | null {
  return isPublic ? 'No token can be assigned to the public partner.' : null;
}

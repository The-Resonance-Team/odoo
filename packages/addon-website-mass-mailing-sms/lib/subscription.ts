// Odoo 20 source: odoo-old/addons/website_mass_mailing_sms/controllers/main.py.
// MassMailController._get_value (:10-17), _get_fname (:19-23).

/** Plain inputs backing the request state read by _get_value. */
export interface SubscriptionValueContext {
  /** Result of the super() _get_value call (None for 'mobile' in Odoo 20). */
  baseValue: string | null | undefined;
  /** Subscription type, e.g. 'email' or 'mobile'. */
  subscriptionType: string;
  /** request.env.user._is_public(). */
  isPublicUser: boolean;
  /** request.env.user.partner_id.phone (only used when isPublicUser is false). */
  userPhone?: string | null;
  /** request.session.get('mass_mailing_mobile'). */
  sessionMobile?: string | null;
}

/**
 * Pure port of MassMailController._get_value (:10-17): the super() value wins;
 * only for 'mobile' does a logged-in user's partner phone or the session's
 * remembered mobile fill in. A logged-in user without a phone does NOT fall
 * back to the session value, because the session branch is an elif of the
 * public-user check.
 */
export function resolveSubscriptionValue(
  context: SubscriptionValueContext,
): string | null | undefined {
  const { baseValue, subscriptionType, isPublicUser, userPhone, sessionMobile } = context;
  if (baseValue || subscriptionType !== 'mobile') {
    return baseValue;
  }
  if (!isPublicUser) {
    return userPhone ?? null;
  }
  return sessionMobile || null;
}

/**
 * Pure port of MassMailController._get_fname (:19-23): 'mobile' fills in the
 * empty super() field name for mobile subscriptions, matching
 * website_mass_mailing's '' for any other non-'email' type.
 */
export function resolveSubscriptionFieldName(
  baseFieldName: string | null | undefined,
  subscriptionType: string,
): string {
  if (!baseFieldName && subscriptionType === 'mobile') {
    return 'mobile';
  }
  return baseFieldName || '';
}

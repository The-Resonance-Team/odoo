export const RECAPTCHA_SUBSCRIBE_ACTION = 'website_mass_mailing_subscribe';
export const NEWSLETTER_SUBSCRIBE_SUCCESS = 'Thanks for subscribing!';
export const INVALID_SUBSCRIPTION_TYPE = 'Invalid subscription type';
export const INVALID_MAILING_LIST = 'Invalid mailing list.';

export type ToastType = 'success' | 'danger';
export type Toast = { toastType: ToastType; toastContent: string };

export type SubscriptionType = 'email' | 'mobile';

export function subscriptionFieldName(subscriptionType: string): 'email' | '' {
  return subscriptionType === 'email' ? 'email' : '';
}

export function subscriptionSessionKey(fieldName: string): string {
  return `mass_mailing_${fieldName}`;
}

/**
 * Resolve the visitor identifier used by is_subscriber.
 * Mirrors MassMailController._get_value: only email subscriptions expose a
 * value (logged-in user's email, or the session's mass_mailing_email for
 * public visitors). Other subscription types return an empty string.
 */
export function resolveVisitorSubscriptionValue(input: {
  subscriptionType: string;
  isPublicUser: boolean;
  userEmail?: string | null;
  sessionMassMailingEmail?: string | null;
}): string {
  if (input.subscriptionType !== 'email') {
    return '';
  }
  if (!input.isPublicUser) {
    return input.userEmail ?? '';
  }
  return input.sessionMassMailingEmail ?? '';
}

export type IsSubscriberInput = {
  listExists: boolean;
  listActive: boolean;
  isInternalUser: boolean;
  subscriptionType: string;
  isPublicUser: boolean;
  userEmail?: string | null;
  sessionMassMailingEmail?: string | null;
  subscriptionCount: number;
};

export type IsSubscriberResult = {
  isSubscriber: boolean;
  value: string;
  warnMissingList: boolean;
};

/**
 * Pure decision for /website_mass_mailing/is_subscriber.
 *
 * Odoo warns internal users when the target list is missing or inactive.
 * A subscription is only considered when a non-empty value and a supported
 * field name are available; the subscription count is then authoritative.
 */
export function computeIsSubscriber(input: IsSubscriberInput): IsSubscriberResult {
  if (input.isInternalUser && !(input.listExists && input.listActive)) {
    return { isSubscriber: false, value: '', warnMissingList: true };
  }

  const value = resolveVisitorSubscriptionValue(input);
  const fieldName = subscriptionFieldName(input.subscriptionType);
  const isSubscriber = Boolean(value) && fieldName !== '' && input.subscriptionCount > 0;

  return { isSubscriber, value, warnMissingList: false };
}

export type ParsedSubscriptionContact = {
  name: string;
  value: string;
};

export type SubscriptionContactInput = {
  subscriptionType: string;
  value: string;
  parsedEmailName?: string | null;
  parsedEmailValue?: string | null;
  addressName?: string | null;
};

/**
 * Resolve the contact name/value written by subscribe_to_newsletter.
 *
 * For email subscriptions Odoo parses the formatted email (tools.parse_contact_from_email)
 * and falls back to address_name when parsing yields no name. For mobile
 * subscriptions the raw value is used as both name and value. Unknown types are
 * invalid and must be rejected by the caller.
 */
export function resolveSubscriptionContact(
  input: SubscriptionContactInput,
): ParsedSubscriptionContact | null {
  if (input.subscriptionType === 'email') {
    const value = input.parsedEmailValue ?? input.value;
    const parsedName = input.parsedEmailName ?? '';
    const name = parsedName || (input.addressName ?? '');
    return { name, value };
  }
  if (input.subscriptionType === 'mobile') {
    return { name: input.value, value: input.value };
  }
  return null;
}

export function subscriptionNormalizedField(
  subscriptionType: string,
): 'email_normalized' | 'phone_sanitized' | '' {
  if (subscriptionType === 'email') {
    return 'email_normalized';
  }
  if (subscriptionType === 'mobile') {
    return 'phone_sanitized';
  }
  return '';
}

export type PrivateListGuardInput = {
  listExists: boolean;
  isInternalUser: boolean;
  isPublicList: boolean;
};

/**
 * Odoo's subscribe_to_newsletter returns an "Invalid mailing list." danger
 * toast when the target list exists but is not public and the caller is not an
 * internal user. The public /subscribe route ignores this return value but the
 * early return still prevents subscription creation.
 */
export function isPrivateListSubscriptionBlocked(input: PrivateListGuardInput): boolean {
  return input.listExists && !input.isInternalUser && !input.isPublicList;
}

export function privateListBlockedToast(): Toast {
  return { toastType: 'danger', toastContent: INVALID_MAILING_LIST };
}

export function subscribeSuccessToast(): Toast {
  return { toastType: 'success', toastContent: NEWSLETTER_SUBSCRIBE_SUCCESS };
}

export function recaptchaErrorToast(message: string): Toast {
  return { toastType: 'danger', toastContent: message };
}

export type ExistingSubscriptionDecision =
  | { kind: 'reactivate_opt_out' }
  | { kind: 'already_subscribed' }
  | { kind: 'none' };

export function decideExistingSubscription(input: {
  hasSubscription: boolean;
  subscriptionOptOut: boolean;
}): ExistingSubscriptionDecision {
  if (!input.hasSubscription) {
    return { kind: 'none' };
  }
  if (input.subscriptionOptOut) {
    return { kind: 'reactivate_opt_out' };
  }
  return { kind: 'already_subscribed' };
}

export type NewSubscriptionPlan =
  | { kind: 'use_authenticated_partner_update' }
  | { kind: 'create_contact_and_subscription' };

/**
 * Decide how subscribe_to_newsletter creates a missing subscription.
 * Odoo reuses the logged-in partner path only for email subscriptions whose
 * normalized value matches the current partner's normalized email.
 */
export function planNewSubscription(input: {
  isPublicUser: boolean;
  partnerNormalizedEmail?: string | null;
  submittedValue: string;
  subscriptionType: string;
}): NewSubscriptionPlan {
  if (
    input.subscriptionType === 'email' &&
    !input.isPublicUser &&
    Boolean(input.partnerNormalizedEmail) &&
    input.partnerNormalizedEmail === input.submittedValue
  ) {
    return { kind: 'use_authenticated_partner_update' };
  }
  return { kind: 'create_contact_and_subscription' };
}

import { describe, expect, it } from 'bun:test';

import {
  INVALID_MAILING_LIST,
  INVALID_SUBSCRIPTION_TYPE,
  NEWSLETTER_SUBSCRIBE_SUCCESS,
  RECAPTCHA_SUBSCRIBE_ACTION,
  computeIsSubscriber,
  decideExistingSubscription,
  isPrivateListSubscriptionBlocked,
  planNewSubscription,
  privateListBlockedToast,
  recaptchaErrorToast,
  resolveSubscriptionContact,
  resolveVisitorSubscriptionValue,
  subscribeSuccessToast,
  subscriptionFieldName,
  subscriptionNormalizedField,
  subscriptionSessionKey,
} from '../lib/subscription';

describe('subscriptionFieldName', () => {
  it('maps email to email and everything else to empty string', () => {
    expect(subscriptionFieldName('email')).toBe('email');
    expect(subscriptionFieldName('mobile')).toBe('');
    expect(subscriptionFieldName('')).toBe('');
  });
});

describe('subscriptionSessionKey', () => {
  it('uses the Odoo mass_mailing_<fname> session key shape', () => {
    expect(subscriptionSessionKey('email')).toBe('mass_mailing_email');
  });
});

describe('resolveVisitorSubscriptionValue', () => {
  it('uses the logged-in user email for non-public email subscriptions', () => {
    expect(
      resolveVisitorSubscriptionValue({
        subscriptionType: 'email',
        isPublicUser: false,
        userEmail: 'admin@example.com',
        sessionMassMailingEmail: 'stale@example.com',
      }),
    ).toBe('admin@example.com');
  });

  it('uses the session email for public email subscriptions', () => {
    expect(
      resolveVisitorSubscriptionValue({
        subscriptionType: 'email',
        isPublicUser: true,
        sessionMassMailingEmail: 'visitor@example.com',
      }),
    ).toBe('visitor@example.com');
  });

  it('returns empty string when no email value is available or type is unsupported', () => {
    expect(resolveVisitorSubscriptionValue({ subscriptionType: 'email', isPublicUser: true })).toBe(
      '',
    );
    expect(
      resolveVisitorSubscriptionValue({
        subscriptionType: 'mobile',
        isPublicUser: false,
        userEmail: 'admin@example.com',
      }),
    ).toBe('');
  });
});

describe('computeIsSubscriber', () => {
  it('warns internal users when the target list is missing or inactive', () => {
    expect(
      computeIsSubscriber({
        listExists: false,
        listActive: false,
        isInternalUser: true,
        subscriptionType: 'email',
        isPublicUser: false,
        userEmail: 'admin@example.com',
        subscriptionCount: 0,
      }),
    ).toEqual({ isSubscriber: false, value: '', warnMissingList: true });
  });

  it('does not warn public users for missing lists', () => {
    expect(
      computeIsSubscriber({
        listExists: false,
        listActive: false,
        isInternalUser: false,
        subscriptionType: 'email',
        isPublicUser: true,
        sessionMassMailingEmail: 'visitor@example.com',
        subscriptionCount: 0,
      }),
    ).toEqual({ isSubscriber: false, value: 'visitor@example.com', warnMissingList: false });
  });

  it('marks the visitor as subscriber only when value, field and count match', () => {
    expect(
      computeIsSubscriber({
        listExists: true,
        listActive: true,
        isInternalUser: false,
        subscriptionType: 'email',
        isPublicUser: true,
        sessionMassMailingEmail: 'visitor@example.com',
        subscriptionCount: 2,
      }),
    ).toEqual({ isSubscriber: true, value: 'visitor@example.com', warnMissingList: false });

    expect(
      computeIsSubscriber({
        listExists: true,
        listActive: true,
        isInternalUser: false,
        subscriptionType: 'email',
        isPublicUser: true,
        sessionMassMailingEmail: 'visitor@example.com',
        subscriptionCount: 0,
      }),
    ).toEqual({ isSubscriber: false, value: 'visitor@example.com', warnMissingList: false });
  });

  it('returns not subscribed when the subscription type has no supported field', () => {
    expect(
      computeIsSubscriber({
        listExists: true,
        listActive: true,
        isInternalUser: false,
        subscriptionType: 'mobile',
        isPublicUser: false,
        userEmail: 'admin@example.com',
        subscriptionCount: 1,
      }),
    ).toEqual({ isSubscriber: false, value: '', warnMissingList: false });
  });
});

describe('resolveSubscriptionContact', () => {
  it('uses parsed email name/value and falls back to address_name', () => {
    expect(
      resolveSubscriptionContact({
        subscriptionType: 'email',
        value: '"Ea-Nasir" eanasir@ur.example.com',
        parsedEmailName: 'Ea-Nasir',
        parsedEmailValue: 'eanasir@ur.example.com',
      }),
    ).toEqual({ name: 'Ea-Nasir', value: 'eanasir@ur.example.com' });

    expect(
      resolveSubscriptionContact({
        subscriptionType: 'email',
        value: 'eanasir@ur.example.com',
        parsedEmailName: '',
        parsedEmailValue: 'eanasir@ur.example.com',
        addressName: 'Fallback Name',
      }),
    ).toEqual({ name: 'Fallback Name', value: 'eanasir@ur.example.com' });
  });

  it('uses the raw value as mobile contact name and value', () => {
    expect(
      resolveSubscriptionContact({ subscriptionType: 'mobile', value: '+32499123456' }),
    ).toEqual({ name: '+32499123456', value: '+32499123456' });
  });

  it('rejects unsupported subscription types', () => {
    expect(resolveSubscriptionContact({ subscriptionType: 'fax', value: '123' })).toBeNull();
  });
});

describe('subscriptionNormalizedField', () => {
  it('maps subscription type to the Odoo normalized contact field', () => {
    expect(subscriptionNormalizedField('email')).toBe('email_normalized');
    expect(subscriptionNormalizedField('mobile')).toBe('phone_sanitized');
    expect(subscriptionNormalizedField('fax')).toBe('');
  });
});

describe('private list guard', () => {
  it('blocks only existing non-public lists for non-internal users', () => {
    expect(
      isPrivateListSubscriptionBlocked({
        listExists: true,
        isInternalUser: false,
        isPublicList: false,
      }),
    ).toBe(true);
    expect(
      isPrivateListSubscriptionBlocked({
        listExists: true,
        isInternalUser: true,
        isPublicList: false,
      }),
    ).toBe(false);
    expect(
      isPrivateListSubscriptionBlocked({
        listExists: true,
        isInternalUser: false,
        isPublicList: true,
      }),
    ).toBe(false);
    expect(
      isPrivateListSubscriptionBlocked({
        listExists: false,
        isInternalUser: false,
        isPublicList: false,
      }),
    ).toBe(false);
  });

  it('returns the Odoo danger toast payload', () => {
    expect(privateListBlockedToast()).toEqual({
      toastType: 'danger',
      toastContent: INVALID_MAILING_LIST,
    });
  });
});

describe('subscribe decisions', () => {
  it('reactivates opted-out subscriptions and keeps active ones as-is', () => {
    expect(decideExistingSubscription({ hasSubscription: true, subscriptionOptOut: true })).toEqual(
      { kind: 'reactivate_opt_out' },
    );
    expect(
      decideExistingSubscription({ hasSubscription: true, subscriptionOptOut: false }),
    ).toEqual({ kind: 'already_subscribed' });
    expect(
      decideExistingSubscription({ hasSubscription: false, subscriptionOptOut: false }),
    ).toEqual({ kind: 'none' });
  });

  it('uses the authenticated partner update path only for matching email subscriptions', () => {
    expect(
      planNewSubscription({
        isPublicUser: false,
        partnerNormalizedEmail: 'me@example.com',
        submittedValue: 'me@example.com',
        subscriptionType: 'email',
      }),
    ).toEqual({ kind: 'use_authenticated_partner_update' });

    expect(
      planNewSubscription({
        isPublicUser: false,
        partnerNormalizedEmail: 'me@example.com',
        submittedValue: 'other@example.com',
        subscriptionType: 'email',
      }),
    ).toEqual({ kind: 'create_contact_and_subscription' });

    expect(
      planNewSubscription({
        isPublicUser: true,
        partnerNormalizedEmail: 'me@example.com',
        submittedValue: 'me@example.com',
        subscriptionType: 'email',
      }),
    ).toEqual({ kind: 'create_contact_and_subscription' });
  });
});

describe('toast helpers', () => {
  it('exposes Odoo subscribe/recaptcha responses', () => {
    expect(subscribeSuccessToast()).toEqual({
      toastType: 'success',
      toastContent: NEWSLETTER_SUBSCRIBE_SUCCESS,
    });
    expect(recaptchaErrorToast('bad token')).toEqual({
      toastType: 'danger',
      toastContent: 'bad token',
    });
    expect(RECAPTCHA_SUBSCRIBE_ACTION).toBe('website_mass_mailing_subscribe');
    expect(INVALID_SUBSCRIPTION_TYPE).toBe('Invalid subscription type');
  });
});

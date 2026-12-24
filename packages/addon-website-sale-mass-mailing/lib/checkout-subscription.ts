// Pure port of the checkout newsletter subscription decision in Odoo 20
// website_sale_mass_mailing.
// Source: odoo-old/addons/website_sale_mass_mailing/controllers/main.py:12-21
// The super() chain, the website newsletter list lookup and
// MassMailController.subscribe_to_newsletter stay with the caller.

import { NEWSLETTER_FORM_FIELD } from './newsletter-settings';

/** The address values passed to `_handle_extra_form_data` by the portal form. */
export interface CheckoutAddressValues {
  readonly email?: string | null;
  readonly name?: string | null;
  readonly [field: string]: unknown;
}

/** The keyword arguments `_handle_extra_form_data` (:14-20) passes on. */
export interface NewsletterSubscriptionArguments {
  readonly subscriptionType: 'email';
  readonly value: string;
  readonly listId: number | null | undefined;
  readonly fname: 'email';
  readonly addressName: string | null | undefined;
}

/**
 * `_handle_extra_form_data` (:14): subscribe only when the extra form data
 * carries `newsletter` and the address carries `email`.
 */
export function shouldSubscribeToNewsletter(
  extraFormData: Readonly<Record<string, unknown>>,
  addressValues: CheckoutAddressValues,
): boolean {
  return Boolean(extraFormData[NEWSLETTER_FORM_FIELD]) && Boolean(addressValues.email);
}

/**
 * `_handle_extra_form_data` (:14-20): the plain arguments for
 * `MassMailController.subscribe_to_newsletter`. `newsletterListId` is
 * `self.env.website.newsletter_id`, resolved by the caller.
 */
export function planNewsletterSubscription(
  extraFormData: Readonly<Record<string, unknown>>,
  addressValues: CheckoutAddressValues,
  newsletterListId?: number | null,
): NewsletterSubscriptionArguments | null {
  const email = addressValues.email;
  if (!shouldSubscribeToNewsletter(extraFormData, addressValues) || !email) {
    return null;
  }
  return {
    subscriptionType: 'email',
    value: email,
    listId: newsletterListId,
    fname: 'email',
    addressName: addressValues.name,
  };
}

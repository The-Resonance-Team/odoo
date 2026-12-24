import { describe, expect, test } from 'bun:test';

import { planNewsletterSubscription, shouldSubscribeToNewsletter } from '../index';

// Odoo source: odoo-old/addons/website_sale_mass_mailing/controllers/main.py:12-21
//   _handle_extra_form_data: subscribe when extra_form_data.get('newsletter')
//   and address_values.get('email'), with subscription_type='email',
//   value=address_values['email'], list_id=self.env.website.newsletter_id,
//   fname='email', address_name=address_values['name'].
// website_sale_mass_mailing has no Odoo test for this controller hook; the
// cases below derive from the source.

describe('shouldSubscribeToNewsletter (_handle_extra_form_data, :14)', () => {
  test('newsletter checked with an email', () => {
    expect(shouldSubscribeToNewsletter({ newsletter: 'on' }, { email: 'a@b.com' })).toBe(true);
    expect(shouldSubscribeToNewsletter({ newsletter: true }, { email: 'a@b.com' })).toBe(true);
  });

  test('requires the newsletter checkbox', () => {
    expect(shouldSubscribeToNewsletter({}, { email: 'a@b.com' })).toBe(false);
    expect(shouldSubscribeToNewsletter({ newsletter: false }, { email: 'a@b.com' })).toBe(false);
    expect(shouldSubscribeToNewsletter({ newsletter: '' }, { email: 'a@b.com' })).toBe(false);
  });

  test('requires an address email', () => {
    expect(shouldSubscribeToNewsletter({ newsletter: true }, {})).toBe(false);
    expect(shouldSubscribeToNewsletter({ newsletter: true }, { email: '' })).toBe(false);
    expect(shouldSubscribeToNewsletter({ newsletter: true }, { email: null })).toBe(false);
  });
});

describe('planNewsletterSubscription (_handle_extra_form_data, :14-20)', () => {
  test('the exact subscribe_to_newsletter arguments', () => {
    expect(
      planNewsletterSubscription(
        { newsletter: 'on', other: 'ignored' },
        { email: 'jane@example.com', name: 'Jane Doe', phone: '123' },
        7,
      ),
    ).toEqual({
      subscriptionType: 'email',
      value: 'jane@example.com',
      listId: 7,
      fname: 'email',
      addressName: 'Jane Doe',
    });
  });

  test('no subscription when the checkbox is unchecked or email is missing', () => {
    expect(planNewsletterSubscription({}, { email: 'jane@example.com' }, 7)).toBeNull();
    expect(planNewsletterSubscription({ newsletter: 'on' }, { name: 'Jane' }, 7)).toBeNull();
  });

  test('missing name and mailing list pass through as undefined', () => {
    expect(planNewsletterSubscription({ newsletter: true }, { email: 'a@b.com' })).toEqual({
      subscriptionType: 'email',
      value: 'a@b.com',
      listId: undefined,
      fname: 'email',
      addressName: undefined,
    });
  });

  test('the inputs are not mutated', () => {
    const extraFormData = { newsletter: 'on' };
    const addressValues = { email: 'a@b.com', name: 'A' };
    planNewsletterSubscription(extraFormData, addressValues, 3);
    expect(extraFormData).toEqual({ newsletter: 'on' });
    expect(addressValues).toEqual({ email: 'a@b.com', name: 'A' });
  });
});

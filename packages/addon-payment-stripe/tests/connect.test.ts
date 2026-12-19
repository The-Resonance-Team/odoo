import { describe, expect, test } from 'bun:test';

import { buildAccountLinkPayload, buildConnectAccountPayload } from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_provider.py:416-477.

describe('buildConnectAccountPayload (payment_provider.py:416-439)', () => {
  test('maps the company country and fills every Stripe field', () => {
    expect(
      buildConnectAccountPayload({
        name: 'Resonance SAS',
        countryCode: 'RE',
        email: 'contact@example.com',
        city: 'Saint-Denis',
        street: '1 rue de Paris',
        street2: 'Batiment B',
        zip: '97400',
        stateName: 'La Réunion',
      }),
    ).toEqual({
      type: 'standard',
      country: 'FR',
      email: 'contact@example.com',
      business_type: 'company',
      'company[address][city]': 'Saint-Denis',
      'company[address][country]': 'FR',
      'company[address][line1]': '1 rue de Paris',
      'company[address][line2]': 'Batiment B',
      'company[address][postal_code]': '97400',
      'company[address][state]': 'La Réunion',
      'company[name]': 'Resonance SAS',
      'business_profile[name]': 'Resonance SAS',
    });
  });

  test('missing optional values stay null for the HTTP client to drop', () => {
    const payload = buildConnectAccountPayload({
      name: 'Resonance SAS',
      countryCode: null,
      email: null,
      city: null,
      street: null,
      street2: null,
      zip: null,
      stateName: null,
    });
    expect(payload.country).toBeNull();
    expect(payload.email).toBeNull();
    expect(payload['company[address][country]']).toBeNull();
  });
});

describe('buildAccountLinkPayload (payment_provider.py:442-477)', () => {
  test('return and refresh URLs carry the provider, menu and account ids', () => {
    expect(
      buildAccountLinkPayload({
        baseUrl: 'http://localhost:8069',
        providerId: 7,
        connectedAccountId: 'acct_1',
        menuId: 42,
      }),
    ).toEqual({
      account: 'acct_1',
      return_url: 'http://localhost:8069/payment/stripe/onboarding/return?provider_id=7&menu_id=42',
      refresh_url:
        'http://localhost:8069/payment/stripe/onboarding/refresh?provider_id=7&menu_id=42&account_id=acct_1',
      type: 'account_onboarding',
    });
  });

  test('a missing menu id is stringified like Odoo url_encode does', () => {
    expect(
      buildAccountLinkPayload({
        baseUrl: 'http://localhost:8069',
        providerId: 7,
        connectedAccountId: 'acct_1',
        menuId: null,
      }).return_url,
    ).toBe('http://localhost:8069/payment/stripe/onboarding/return?provider_id=7&menu_id=None');
  });
});

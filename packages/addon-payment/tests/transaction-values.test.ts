import { describe, expect, test } from 'bun:test';

import {
  buildProcessingValues,
  buildStatusNotification,
  buildTransactionCreateValues,
  computePrimaryPaymentMethodId,
  defaultLineItems,
  defaultMandateValues,
  defaultSpecificCreateValues,
  defaultSpecificProcessingValues,
  defaultSpecificRenderingValues,
  getLastTransaction,
  postProcessDefault,
  selectTransactionsToPostProcess,
  type ProcessingValuesInput,
} from '../index';

// Source: addons/payment/models/payment_transaction.py and
// tests/test_payment_transaction.py.

const now = new Date('2011-11-02T12:00:21Z');

describe('transaction create values (payment_transaction.py:269-345)', () => {
  const partner = {
    name: 'Norbert Buyer',
    parentName: 'Parent',
    lang: 'en_US',
    normalizedEmails: ['norbert.buyer@example.com'],
    street: 'Huge Street',
    street2: '2/543',
    zip: '1000',
    city: 'Sin City',
    stateId: 3,
    countryId: 4,
    phone: '0032 12 34 56 78',
  };
  const base = {
    values: { provider_id: 1, partner_id: 2 },
    provider: { code: 'none', isLive: true },
    partner,
    existingReferences: [] as string[],
    now,
  };

  test('the reference is computed and partner values duplicated', () => {
    const values = buildTransactionCreateValues(base);
    expect(values.reference).toBe('tx-20111102120021');
    expect(values.is_live).toBe(true);
    expect(values).toMatchObject({
      partner_name: 'Norbert Buyer',
      partner_lang: 'en_US',
      partner_email: 'norbert.buyer@example.com',
      partner_address: 'Huge Street 2/543',
      partner_zip: '1000',
      partner_city: 'Sin City',
      partner_state_id: 3,
      partner_country_id: 4,
      partner_phone: '0032 12 34 56 78',
    });
  });

  test('an existing reference is kept', () => {
    expect(
      buildTransactionCreateValues({ ...base, values: { ...base.values, reference: 'R-1' } })
        .reference,
    ).toBe('R-1');
  });

  test('the partner name falls back to the parent name', () => {
    expect(
      buildTransactionCreateValues({ ...base, partner: { ...partner, name: null } }).partner_name,
    ).toBe('Parent');
  });

  test('provider prefix and specific values are applied', () => {
    const values = buildTransactionCreateValues({
      ...base,
      values: {},
      computeReferencePrefix: () => 'INV-1',
      specificCreateValues: (code, current) => ({
        invoiced: code,
        reference: `${current.reference}-s`,
      }),
    });
    expect(values.reference).toBe('INV-1-s');
    expect(values.invoiced).toBe('none');
    expect(defaultSpecificCreateValues()).toEqual({});
  });
});

describe('processing values (payment_transaction.py:597-700)', () => {
  const input: ProcessingValuesInput = {
    providerId: 1,
    providerCode: 'none',
    reference: 'TX',
    amount: 100,
    currencyId: 2,
    partnerId: 3,
    tokenize: false,
    operation: 'online_redirect',
    state: 'draft',
    stateMessage: null,
  };

  test('the generic values keep Odoo keys', () => {
    expect(buildProcessingValues(input)).toEqual({
      provider_id: 1,
      provider_code: 'none',
      reference: 'TX',
      amount: 100,
      currency_id: 2,
      partner_id: 3,
      should_tokenize: false,
      state: 'draft',
      state_message: null,
    });
  });

  test('specific values are merged before the redirect rendering', () => {
    const values = buildProcessingValues(input, {
      specificProcessingValues: () => ({ amount: 42 }),
      hasRedirectForm: true,
      specificRenderingValues: (current) => ({ amount: current.amount }),
      renderRedirectForm: (rendering) => `<form>${rendering.amount}</form>`,
    });
    expect(values.amount).toBe(42);
    expect(values.redirect_form_html).toBe('<form>42</form>');
  });

  test('the redirect form is only rendered for redirect and validation flows', () => {
    expect(
      buildProcessingValues({ ...input, operation: 'online_direct' }, { hasRedirectForm: true }),
    ).not.toHaveProperty('redirect_form_html');
    expect(
      buildProcessingValues({ ...input, operation: 'validation' }, { hasRedirectForm: true }),
    ).toHaveProperty('redirect_form_html');
    expect(buildProcessingValues(input)).not.toHaveProperty('redirect_form_html');
  });

  test('state and message are read last', () => {
    const values = buildProcessingValues(input, {
      specificProcessingValues: () => ({ state: 'hacked', state_message: 'hacked' }),
    });
    expect(values.state).toBe('draft');
    expect(values.state_message).toBeNull();
  });

  test('the hook defaults are empty', () => {
    expect(defaultSpecificProcessingValues()).toEqual({});
    expect(defaultSpecificRenderingValues()).toEqual({});
    expect(defaultMandateValues()).toEqual({});
    expect(defaultLineItems()).toEqual({});
  });
});

describe('transaction helpers', () => {
  test('primary payment method resolution', () => {
    expect(computePrimaryPaymentMethodId({ id: 5, primaryPaymentMethodId: null })).toBe(5);
    expect(computePrimaryPaymentMethodId({ id: 5, primaryPaymentMethodId: 3 })).toBe(3);
  });

  test('the status notification payload', () => {
    expect(
      buildStatusNotification({
        reference: 'TX',
        providerCode: 'none',
        state: 'done',
        landingRoute: '/shop/confirmation',
      }),
    ).toEqual({
      reference: 'TX',
      provider_code: 'none',
      state: 'done',
      landing_route: '/shop/confirmation',
    });
  });

  test('the last non-draft transaction is the highest id', () => {
    expect(
      getLastTransaction([
        { id: 1, state: 'draft' },
        { id: 3, state: 'done' },
        { id: 2, state: 'pending' },
      ]),
    ).toEqual({ id: 3, state: 'done' });
    expect(getLastTransaction([{ id: 1, state: 'draft' }])).toBeUndefined();
    expect(getLastTransaction([])).toBeUndefined();
  });

  test('default post-processing flags a copy', () => {
    const transaction = { isPostProcessed: false, reference: 'TX' };
    const processed = postProcessDefault(transaction);
    expect(processed).toEqual({ isPostProcessed: true, reference: 'TX' });
    expect(transaction.isPostProcessed).toBe(false);
  });

  test('post-processing selection skips old and processed transactions', () => {
    const clock = new Date('2026-01-10T00:00:00Z');
    const recent = {
      id: 1,
      isPostProcessed: false,
      lastStateChange: new Date('2026-01-09T23:00:00Z'),
    };
    const old = {
      id: 2,
      isPostProcessed: false,
      lastStateChange: new Date('2026-01-08T00:00:00Z'),
    };
    const processed = {
      id: 3,
      isPostProcessed: true,
      lastStateChange: new Date('2026-01-09T23:00:00Z'),
    };
    expect(selectTransactionsToPostProcess([recent, old, processed], clock)).toEqual([recent]);
  });
});

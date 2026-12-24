import { describe, expect, test } from 'bun:test';

import { buildTransactionData, planAuthorizeTransaction, splitPartnerName } from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/models/authorize_request.py
// and payment_transaction.py

function transaction(overrides: Record<string, unknown> = {}) {
  return {
    amount: 10,
    reference: 'INV/2024/0001',
    partnerName: 'Jane Doe',
    partnerEmail: 'jane@example.com',
    partnerAddress: '1 Main St',
    partnerCity: 'Springfield',
    partnerStateName: 'IL',
    partnerZip: '62701',
    partnerCountryName: 'United States',
    partnerIsCompany: false,
    customerIpAddress: '10.0.0.1',
    ...overrides,
  };
}

const opaqueData = { dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'abc' };

function authenticate(overrides: Record<string, unknown> = {}) {
  return planAuthorizeTransaction({
    operation: 'authorize',
    transaction: transaction(),
    opaqueData,
    ...overrides,
  });
}

describe('splitPartnerName', () => {
  test('the last word is the last name', () => {
    expect(splitPartnerName('John Doe')).toEqual(['John', 'Doe']);
    expect(splitPartnerName('John Ronald Reuel Tolkien')).toEqual(['John Ronald Reuel', 'Tolkien']);
  });

  test('a single word has no last name', () => {
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
  });

  test('an empty name returns two empty strings instead of raising', () => {
    // Odoo indexes parts[0] and raises IndexError on an empty name.
    expect(splitPartnerName('   ')).toEqual(['', '']);
  });
});

describe('buildTransactionData', () => {
  test('a token becomes the profile payment data', () => {
    expect(
      buildTransactionData({ token: { authorizeProfile: '987', providerRef: '123' } }),
    ).toEqual({
      profile: {
        customerProfileId: '987',
        paymentProfile: { paymentProfileId: '123' },
      },
    });
  });

  test('opaque data becomes the payment data', () => {
    expect(buildTransactionData({ opaqueData })).toEqual({ payment: { opaqueData } });
  });

  test('exactly one of token or opaque data is required', () => {
    expect(() => buildTransactionData({})).toThrow('Exactly one of token or opaque_data');
    expect(() =>
      buildTransactionData({
        token: { authorizeProfile: '1', providerRef: '2' },
        opaqueData,
      }),
    ).toThrow('Exactly one of token or opaque_data');
  });
});

describe('planAuthorizeTransaction', () => {
  test('authorize-only builds an authOnlyTransaction with the billTo block', () => {
    const plan = authenticate();
    expect(plan.call.operation).toBe('createTransactionRequest');
    expect(plan.responseOperation).toBe('auth_only');
    expect(plan.appendTransactionErrors).toBe(false);
    expect(plan.call.data).toEqual({
      transactionRequest: {
        transactionType: 'authOnlyTransaction',
        amount: '10.0',
        payment: { opaqueData },
        order: { invoiceNumber: 'INV/2024/0001', description: 'INV/2024/0001' },
        customer: { email: 'jane@example.com' },
        billTo: {
          firstName: 'Jane',
          lastName: 'Doe',
          company: '',
          address: '1 Main St',
          city: 'Springfield',
          state: 'IL',
          zip: '62701',
          country: 'United States',
        },
        customerIP: '10.0.0.1',
      },
    });
  });

  test('the transactionRequest keys keep the Authorize XSD order', () => {
    const request = (authenticate().call.data as { transactionRequest: Record<string, unknown> })
      .transactionRequest;
    expect(Object.keys(request)).toEqual([
      'transactionType',
      'amount',
      'payment',
      'order',
      'customer',
      'billTo',
      'customerIP',
    ]);
  });

  test('a company keeps its whole name as last name and company', () => {
    const plan = authenticate({
      transaction: transaction({ partnerName: 'ACME Corp', partnerIsCompany: true }),
    });
    const billTo = (plan.call.data as { transactionRequest: { billTo: Record<string, unknown> } })
      .transactionRequest.billTo;
    expect(billTo.firstName).toBe('');
    expect(billTo.lastName).toBe('ACME Corp');
    expect(billTo.company).toBe('ACME Corp');
  });

  test('a token sends the profile and no billTo', () => {
    const plan = planAuthorizeTransaction({
      operation: 'authorize',
      transaction: transaction(),
      token: { authorizeProfile: '987', providerRef: '123' },
    });
    const request = (plan.call.data as { transactionRequest: Record<string, unknown> })
      .transactionRequest;
    expect(request.profile).toEqual({
      customerProfileId: '987',
      paymentProfile: { paymentProfileId: '123' },
    });
    expect('billTo' in request).toBe(false);
    expect(Object.keys(request)).toEqual([
      'transactionType',
      'amount',
      'profile',
      'order',
      'customer',
      'customerIP',
    ]);
  });

  test('opaque data still sends the billTo block of a new payment', () => {
    const request = (authenticate().call.data as { transactionRequest: Record<string, unknown> })
      .transactionRequest;
    expect(request.payment).toEqual({ opaqueData });
    expect('billTo' in request).toBe(true);
  });

  test('the capture variant uses authCaptureTransaction and reports errors', () => {
    const plan = authenticate({ operation: 'authAndCapture' });
    expect(plan.responseOperation).toBe('auth_capture');
    expect(plan.appendTransactionErrors).toBe(true);
    expect(
      (plan.call.data as { transactionRequest: Record<string, unknown> }).transactionRequest
        .transactionType,
    ).toBe('authCaptureTransaction');
  });

  test('the reference is truncated to the order field limits', () => {
    const reference = 'R'.repeat(300);
    const plan = authenticate({ transaction: transaction({ reference }) });
    const order = (plan.call.data as { transactionRequest: { order: Record<string, string> } })
      .transactionRequest.order;
    expect(order.invoiceNumber).toHaveLength(20);
    expect(order.description).toHaveLength(255);
  });

  test('the partner name and address are truncated to the API limits', () => {
    const plan = authenticate({
      transaction: transaction({
        partnerName: 'N'.repeat(80) + ' ' + 'L'.repeat(80),
        partnerAddress: 'A'.repeat(80),
        partnerCity: 'C'.repeat(60),
        partnerStateName: 'S'.repeat(60),
        partnerZip: 'Z'.repeat(40),
        partnerCountryName: 'K'.repeat(80),
      }),
    });
    const billTo = (plan.call.data as { transactionRequest: { billTo: Record<string, string> } })
      .transactionRequest.billTo;
    expect(billTo.firstName).toHaveLength(50);
    expect(billTo.lastName).toHaveLength(50);
    expect(billTo.address).toHaveLength(60);
    expect(billTo.city).toHaveLength(40);
    expect(billTo.state).toHaveLength(40);
    expect(billTo.zip).toHaveLength(20);
    expect(billTo.country).toHaveLength(60);
  });

  test('the amount uses the Python float spelling', () => {
    const plan = authenticate({ transaction: transaction({ amount: 10.5 }) });
    expect(
      (plan.call.data as { transactionRequest: Record<string, unknown> }).transactionRequest.amount,
    ).toBe('10.5');
  });
});

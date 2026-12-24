import { describe, expect, test } from 'bun:test';

import {
  buildWebhookSignaturePayload,
  getCaptureNotificationData,
  getCaptureNotificationReference,
  getCaptureOrderCardFailure,
  getCheckoutNotificationUpdates,
  getMerchantNotificationMerchantId,
  getRedirectionAction,
  getSetupTokenExchangePayload,
  getSetupTokenExchangeRecord,
  getVaultNotificationOrderId,
  getWebhookHandler,
  isWebhookSignatureVerified,
  withCanceledStatus,
} from '@odoo/addon-payment-paypal';

describe('webhook dispatch', () => {
  test('each event family has its handler', () => {
    expect(getWebhookHandler('CHECKOUT.ORDER.APPROVED')).toBe('checkout');
    expect(getWebhookHandler('CHECKOUT.PAYMENT-APPROVAL.REVERSED')).toBe('checkout');
    expect(getWebhookHandler('PAYMENT.CAPTURE.COMPLETED')).toBe('capture');
    expect(getWebhookHandler('VAULT.PAYMENT-TOKEN.CREATED')).toBe('vault');
    expect(getWebhookHandler('CUSTOMER.MERCHANT-INTEGRATION.SELLER-EMAIL-CONFIRMED')).toBe(
      'merchant',
    );
    expect(getWebhookHandler('UNKNOWN')).toBeNull();
    expect(getWebhookHandler(null)).toBeNull();
  });
});

describe('checkout notification', () => {
  const resource = {
    id: 'ORDER1',
    intent: 'CAPTURE',
    status: 'COMPLETED',
    payment_source: { paypal: { account_id: 'A' } },
    purchase_units: [{ reference_id: 'REF1' }],
  };

  test('normal events keep the normalized status', () => {
    expect(
      getCheckoutNotificationUpdates({ eventType: 'CHECKOUT.ORDER.APPROVED', resource }),
    ).toMatchObject({ id: 'ORDER1', status: 'COMPLETED', reference_id: 'REF1' });
  });

  test('a declined order gets DECLINED and the first error description', () => {
    const declined = {
      ...resource,
      status: 'PAYER_ACTION_REQUIRED',
      purchase_units: [
        {
          reference_id: 'REF1',
          most_recent_errors: [
            { issue: 'PAYMENT_SOURCE_CANNOT_BE_USED', description: 'Cannot use it.' },
          ],
        },
      ],
    };
    expect(
      getCheckoutNotificationUpdates({
        eventType: 'CHECKOUT.ORDER.DECLINED',
        resource: declined,
      }),
    ).toMatchObject({ status: 'DECLINED', state_message: 'Cannot use it.' });
  });
});

describe('capture notification', () => {
  const resource = {
    id: 'CAP1',
    status: 'DENIED',
    amount: { currency_code: 'EUR', value: '10.0' },
    supplementary_data: { related_ids: { order_id: 'ORDER1' } },
  };

  test('the order id is read from the supplementary data', () => {
    expect(getCaptureNotificationReference(resource)).toBe('ORDER1');
    expect(getCaptureNotificationReference({})).toBeNull();
  });

  test('the recorded values echo the reference and capture members', () => {
    expect(getCaptureNotificationData(resource, 'REF1')).toEqual({
      reference_id: 'REF1',
      id: 'CAP1',
      status: 'DENIED',
      amount: { currency_code: 'EUR', value: '10.0' },
    });
  });
});

describe('merchant and vault notifications', () => {
  test('merchant account and vault order ids', () => {
    expect(getMerchantNotificationMerchantId({ resource: { merchant_id: 'M1' } })).toBe('M1');
    expect(getMerchantNotificationMerchantId({})).toBeNull();
    expect(getVaultNotificationOrderId({ resource: { metadata: { order_id: 'ORDER1' } } })).toBe(
      'ORDER1',
    );
    expect(getVaultNotificationOrderId({})).toBeNull();
  });
});

describe('notification origin verification', () => {
  test('the signature payload reads headers case-insensitively', () => {
    const payload = buildWebhookSignaturePayload({
      headers: {
        'paypal-transmission-id': 'T1',
        'PAYPAL-TRANSMISSION-TIME': '2026-01-01T00:00:00Z',
        'Paypal-Cert-Url': 'https://cert',
        'PAYPAL-AUTH-ALGO': 'SHA256withRSA',
        'PAYPAL-TRANSMISSION-SIG': 'SIG',
      },
      webhookId: 'W1',
      paymentData: { id: 'ORDER1' },
    });
    expect(payload).toEqual({
      transmission_id: 'T1',
      transmission_time: '2026-01-01T00:00:00Z',
      cert_url: 'https://cert',
      auth_algo: 'SHA256withRSA',
      transmission_sig: 'SIG',
      webhook_id: 'W1',
      webhook_event: { id: 'ORDER1' },
    });
    expect(
      buildWebhookSignaturePayload({ headers: {}, webhookId: null, paymentData: {} })
        .transmission_id,
    ).toBeNull();
  });

  test('only SUCCESS verifies the notification', () => {
    expect(isWebhookSignatureVerified({ verification_status: 'SUCCESS' })).toBe(true);
    expect(isWebhookSignatureVerified({ verification_status: 'FAILURE' })).toBe(false);
    expect(isWebhookSignatureVerified({})).toBe(false);
  });
});

describe('capture order card authentication', () => {
  test('a failed liability shift fails the transaction', () => {
    expect(getCaptureOrderCardFailure({})).toBeNull();
    expect(
      getCaptureOrderCardFailure({
        payment_source: { card: { authentication_result: { liability_shift: 'NO' } } },
      }),
    ).toEqual({ status: 'FAILED', state_message: '3D Secure authentication failed.' });
    expect(
      getCaptureOrderCardFailure({
        payment_source: { card: { authentication_result: { liability_shift: 'POSSIBLE' } } },
      }),
    ).toBeNull();
  });
});

describe('setup token exchange', () => {
  test('request payload', () => {
    expect(getSetupTokenExchangePayload('SETUP1')).toEqual({
      payment_source: { token: { id: 'SETUP1', type: 'SETUP_TOKEN' } },
    });
  });

  test('normalized record merges the vault source', () => {
    expect(
      getSetupTokenExchangeRecord(
        { id: 'V1', payment_source: { card: { last_digits: '1111' } } },
        'card',
      ),
    ).toEqual({
      id: 'V1',
      status: 'COMPLETED',
      payment_source: {
        card: {
          last_digits: '1111',
          attributes: { vault: { id: 'V1', customer: {} } },
        },
      },
    });
  });
});

describe('redirection branch selection', () => {
  test('validation exchanges or cancels the setup token', () => {
    expect(
      getRedirectionAction({
        operation: 'validation',
        paymentMethodCode: 'card',
        isCanceled: false,
      }),
    ).toBe('exchange_setup_token');
    expect(
      getRedirectionAction({
        operation: 'validation',
        paymentMethodCode: 'card',
        isCanceled: true,
      }),
    ).toBe('cancel_setup_token');
  });

  test('wallet and card capture, other methods fetch the order', () => {
    expect(
      getRedirectionAction({
        operation: 'online_direct',
        paymentMethodCode: 'paypal',
        isCanceled: false,
      }),
    ).toBe('capture_order');
    expect(
      getRedirectionAction({
        operation: 'online_direct',
        paymentMethodCode: 'card',
        isCanceled: false,
      }),
    ).toBe('capture_order');
    expect(
      getRedirectionAction({
        operation: 'online_redirect',
        paymentMethodCode: 'bancontact',
        isCanceled: false,
      }),
    ).toBe('fetch_order');
  });

  test('a canceled fetch-order payment is recorded as CANCELED', () => {
    expect(withCanceledStatus({ status: 'PENDING' }, true)).toEqual({ status: 'CANCELED' });
    expect(withCanceledStatus({ status: 'PENDING' }, false)).toEqual({ status: 'PENDING' });
  });
});

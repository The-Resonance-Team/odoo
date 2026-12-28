import { describe, expect, test } from 'bun:test';

import {
  BANCONTACT_KIOSK_NOTIFICATION,
  BANCONTACT_PROVIDER,
  buildKioskBancontactPaymentRequest,
  findUnsupportedKioskStickerMethod,
  getBancontactErrorMessage,
  isBancontactSticker,
  isKioskStickerUnsupported,
  planKioskWebhookNotification,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_bancontact_pay/ (pinned
// 67611077d3ee). Odoo cases: tests/test_models.py (constraint on both
// pos.config and pos.payment.method) and tests/test_webhook.py (kiosk
// webhook success/error payloads and the notify name). The controller
// payload is transcribed from controllers/kiosk.py.

describe('isBancontactSticker (pos.payment.method/pos.config constrains)', () => {
  test('a bancontact sticker method is detected', () => {
    expect(
      isBancontactSticker({ paymentProvider: BANCONTACT_PROVIDER, bancontactUsage: 'sticker' }),
    ).toBe(true);
  });

  test('a bancontact display method is not a sticker', () => {
    expect(
      isBancontactSticker({ paymentProvider: 'bancontact_pay', bancontactUsage: 'display' }),
    ).toBe(false);
  });

  test('a non-bancontact or unset method is not a sticker', () => {
    expect(isBancontactSticker({ paymentProvider: 'adyen', bancontactUsage: 'sticker' })).toBe(
      false,
    );
    expect(isBancontactSticker({ paymentProvider: null, bancontactUsage: null })).toBe(false);
  });
});

describe('isKioskStickerUnsupported (_check_unsupported_kiosks)', () => {
  test('kiosk + bancontact sticker is unsupported', () => {
    expect(
      isKioskStickerUnsupported(
        { selfOrderingMode: 'kiosk' },
        { paymentProvider: 'bancontact_pay', bancontactUsage: 'sticker' },
      ),
    ).toBe(true);
  });

  test('kiosk + bancontact display is supported', () => {
    // Odoo test_models.py: linking the display method to a kiosk config is allowed.
    expect(
      isKioskStickerUnsupported(
        { selfOrderingMode: 'kiosk' },
        { paymentProvider: 'bancontact_pay', bancontactUsage: 'display' },
      ),
    ).toBe(false);
  });

  test('non-kiosk modes allow a sticker method', () => {
    const sticker = { paymentProvider: 'bancontact_pay', bancontactUsage: 'sticker' } as const;
    expect(isKioskStickerUnsupported({ selfOrderingMode: 'mobile' }, sticker)).toBe(false);
    expect(isKioskStickerUnsupported({ selfOrderingMode: 'consultation' }, sticker)).toBe(false);
    expect(isKioskStickerUnsupported({ selfOrderingMode: 'nothing' }, sticker)).toBe(false);
    expect(isKioskStickerUnsupported({ selfOrderingMode: null }, sticker)).toBe(false);
  });
});

describe('findUnsupportedKioskStickerMethod (config-side constrain)', () => {
  const sticker = { paymentProvider: 'bancontact_pay', bancontactUsage: 'sticker' } as const;
  const display = { paymentProvider: 'bancontact_pay', bancontactUsage: 'display' } as const;

  test('returns the offending sticker method for a kiosk', () => {
    expect(findUnsupportedKioskStickerMethod({ selfOrderingMode: 'kiosk' }, [display, sticker])).toBe(
      sticker,
    );
  });

  test('returns null when no method is an unsupported sticker', () => {
    expect(findUnsupportedKioskStickerMethod({ selfOrderingMode: 'kiosk' }, [display])).toBeNull();
    expect(findUnsupportedKioskStickerMethod({ selfOrderingMode: 'mobile' }, [sticker])).toBeNull();
    expect(findUnsupportedKioskStickerMethod({ selfOrderingMode: 'kiosk' }, [])).toBeNull();
  });
});

describe('getBancontactErrorMessage (_get_bancontact_error_message)', () => {
  test('cancelled and expired map to the kiosk messages', () => {
    // Odoo test_webhook.py: CANCELLED -> "Payment cancelled", EXPIRED -> "Payment expired".
    expect(getBancontactErrorMessage('CANCELLED')).toBe('Payment cancelled');
    expect(getBancontactErrorMessage('EXPIRED')).toBe('Payment expired');
  });

  test('other statuses carry no specific error message', () => {
    expect(getBancontactErrorMessage('SUCCEEDED')).toBeNull();
    expect(getBancontactErrorMessage('AUTHORIZATION_FAILED')).toBeNull();
    expect(getBancontactErrorMessage('FAILED')).toBeNull();
    expect(getBancontactErrorMessage('UNKNOWN')).toBeNull();
  });
});

describe('planKioskWebhookNotification (_notify_pos)', () => {
  test('a kiosk receives a success notification on SUCCEEDED', () => {
    // Odoo test_webhook.py: test_bancontact_webhook_success.
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'kiosk',
        bancontactId: 'any_id',
        bancontactStatus: 'SUCCEEDED',
      }),
    ).toEqual({
      status: 'success',
      error: null,
      bancontactId: 'any_id',
    });
  });

  test('a kiosk receives a fail notification with the mapped error', () => {
    // Odoo test_webhook.py: test_bancontact_webhook_error.
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'kiosk',
        bancontactId: 'any_id_CANCELLED',
        bancontactStatus: 'CANCELLED',
      }),
    ).toEqual({
      status: 'fail',
      error: 'Payment cancelled',
      bancontactId: 'any_id_CANCELLED',
    });
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'kiosk',
        bancontactId: 'any_id_EXPIRED',
        bancontactStatus: 'EXPIRED',
      }),
    ).toEqual({ status: 'fail', error: 'Payment expired', bancontactId: 'any_id_EXPIRED' });
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'kiosk',
        bancontactId: 'any_id_FAILED',
        bancontactStatus: 'FAILED',
      }),
    ).toEqual({ status: 'fail', error: null, bancontactId: 'any_id_FAILED' });
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'kiosk',
        bancontactId: 'any_id_AUTHORIZATION_FAILED',
        bancontactStatus: 'AUTHORIZATION_FAILED',
      }),
    ).toEqual({ status: 'fail', error: null, bancontactId: 'any_id_AUTHORIZATION_FAILED' });
  });

  test('non-kiosk configs produce no kiosk notification', () => {
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: 'mobile',
        bancontactId: 'x',
        bancontactStatus: 'SUCCEEDED',
      }),
    ).toBeNull();
    expect(
      planKioskWebhookNotification({
        selfOrderingMode: null,
        bancontactId: 'x',
        bancontactStatus: 'FAILED',
      }),
    ).toBeNull();
  });

  test('the notification name matches Odoo', () => {
    expect(BANCONTACT_KIOSK_NOTIFICATION).toBe('FINALIZE_BANCONTACT_PAY_KIOSK_PAYMENT');
  });
});

describe('buildKioskBancontactPaymentRequest (bancontact_pay_create_payment_from_kiosk)', () => {
  const base = {
    orderExists: true,
    methodExists: true,
    methodPaymentProvider: 'bancontact_pay',
    methodConfigIds: [1n, 2n],
    configId: 2n,
    lineUuid: 'line-uuid',
    orderAmountTotal: 12.5,
    orderCurrencyName: 'EUR',
    companyName: 'My Company',
    configName: 'Kiosk 1',
  } as const;

  test('builds the create_bancontact_payment payload', () => {
    // Odoo controllers/kiosk.py: uuid=line_uuid, configId, amount=order.amount_total,
    // currency=order.currency_id.name, description formatted with company/config.
    expect(buildKioskBancontactPaymentRequest(base)).toEqual({
      ok: true,
      payload: {
        uuid: 'line-uuid',
        configId: 2n,
        amount: 12.5,
        currency: 'EUR',
        description: 'Payment at My Company\nKiosk: Kiosk 1',
      },
    });
  });

  test('rejects a missing order or method', () => {
    expect(buildKioskBancontactPaymentRequest({ ...base, orderExists: false })).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    expect(buildKioskBancontactPaymentRequest({ ...base, methodExists: false })).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
  });

  test('rejects a non-bancontact method or a method not on the config', () => {
    expect(
      buildKioskBancontactPaymentRequest({ ...base, methodPaymentProvider: 'adyen' }),
    ).toEqual({ ok: false, reason: 'unauthorized' });
    expect(buildKioskBancontactPaymentRequest({ ...base, methodPaymentProvider: null })).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    expect(buildKioskBancontactPaymentRequest({ ...base, methodConfigIds: [1n] })).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    expect(buildKioskBancontactPaymentRequest({ ...base, methodConfigIds: [] })).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
  });
});

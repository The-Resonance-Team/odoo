import { describe, expect, test } from 'bun:test';

import {
  CUSTOM_PROCESS_URL,
  CUSTOM_STATE_DONE_KEY,
  PAYMENT_STATUS_URL,
  applyCustomUpdates,
  buildProcessingPayload,
  canBuildCustomQrCode,
  extractAmountData,
  filterTransactionsForReceivedMessage,
  getCommunication,
  getSentMessage,
  getSpecificRenderingValues,
  getStatusMessage,
  isHtmlEmpty,
  requiresPaymentInstructions,
} from '../index';

// Odoo 20 source: addons/payment_custom/models/payment_transaction.py

describe('getSpecificRenderingValues (_get_specific_rendering_values)', () => {
  test('returns the custom process URL and reference param', () => {
    expect(getSpecificRenderingValues('SO001')).toEqual({
      api_url: CUSTOM_PROCESS_URL,
      url_params: { reference: 'SO001' },
    });
    expect(CUSTOM_PROCESS_URL).toBe('/payment/custom/process');
  });
});

describe('applyCustomUpdates (_apply_updates)', () => {
  test('confirms pay_on_invoice immediately', () => {
    expect(applyCustomUpdates('pay_on_invoice', {})).toBe('done');
  });

  test('confirms when the payload carries the confirmed key', () => {
    expect(applyCustomUpdates('wire_transfer', { [CUSTOM_STATE_DONE_KEY]: true })).toBe('done');
    expect(applyCustomUpdates('wire_transfer', { confirmed: 'yes' })).toBe('done');
  });

  test('keeps wire transfer pending without confirmation', () => {
    expect(applyCustomUpdates('wire_transfer', {})).toBe('pending');
    expect(applyCustomUpdates('wire_transfer', { reference: 'SO001' })).toBe('pending');
  });
});

describe('extractAmountData (_extract_amount_data)', () => {
  test('skips amount validation for custom providers', () => {
    expect(extractAmountData('custom')).toBeNull();
  });

  test('delegates for other providers', () => {
    expect(extractAmountData('stripe')).toBe('delegate');
  });
});

describe('filterTransactionsForReceivedMessage (_log_received_message)', () => {
  test('removes custom provider transactions', () => {
    const txs = [
      { id: 1, providerCode: 'custom' },
      { id: 2, providerCode: 'stripe' },
      { id: 3, providerCode: 'custom' },
    ];
    expect(filterTransactionsForReceivedMessage(txs)).toEqual([{ id: 2, providerCode: 'stripe' }]);
  });
});

describe('getSentMessage (_get_sent_message)', () => {
  test('returns the custom message for custom providers', () => {
    expect(getSentMessage('custom', 'Wire Transfer')).toBe(
      'The customer has selected Wire Transfer to make the payment.',
    );
  });

  test('delegates for other providers', () => {
    expect(getSentMessage('stripe', 'Stripe')).toBeNull();
  });
});

describe('isHtmlEmpty', () => {
  test('treats null/empty/whitespace as empty', () => {
    expect(isHtmlEmpty(null)).toBe(true);
    expect(isHtmlEmpty(undefined)).toBe(true);
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('   ')).toBe(true);
  });

  test('treats empty markup as empty', () => {
    expect(isHtmlEmpty('<p><br></p>')).toBe(true);
    expect(isHtmlEmpty('<p>&nbsp;</p>')).toBe(true);
  });

  test('treats markup with text as non-empty', () => {
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
  });
});

describe('getStatusMessage (_get_status_message)', () => {
  test('shows finalize message for pending custom tx with no status message', () => {
    expect(getStatusMessage({ providerCode: 'custom', state: 'pending', statusMessage: '' })).toBe(
      '<h4>Finalize your payment</h4>',
    );
    expect(
      getStatusMessage({ providerCode: 'custom', state: 'pending', statusMessage: '<p><br></p>' }),
    ).toBe('<h4>Finalize your payment</h4>');
  });

  test('keeps existing message or non-matching states/providers', () => {
    expect(
      getStatusMessage({ providerCode: 'custom', state: 'pending', statusMessage: '<p>Wait</p>' }),
    ).toBeNull();
    expect(
      getStatusMessage({ providerCode: 'custom', state: 'done', statusMessage: '' }),
    ).toBeNull();
    expect(
      getStatusMessage({ providerCode: 'stripe', state: 'pending', statusMessage: '' }),
    ).toBeNull();
  });
});

describe('requiresPaymentInstructions (_requires_payment_instructions)', () => {
  test('requires instructions for wire transfer', () => {
    expect(requiresPaymentInstructions('wire_transfer')).toBe(true);
  });

  test('delegates for other modes', () => {
    expect(requiresPaymentInstructions('pay_on_invoice')).toBe('delegate');
    expect(requiresPaymentInstructions(null)).toBe('delegate');
  });
});

describe('getCommunication (_get_communication)', () => {
  test('falls back to transaction reference', () => {
    expect(getCommunication({ transactionReference: 'TX001' })).toBe('TX001');
  });

  test('prefers invoice payment reference', () => {
    expect(
      getCommunication({
        invoicePaymentReference: 'INV/2024/001',
        saleOrderReference: 'SO001',
        transactionReference: 'TX001',
      }),
    ).toBe('INV/2024/001');
  });

  test('uses sale order reference when no invoice reference', () => {
    expect(
      getCommunication({
        saleOrderReference: 'SO001',
        transactionReference: 'TX001',
      }),
    ).toBe('SO001');
  });

  test('ignores empty invoice/sale references', () => {
    expect(
      getCommunication({
        invoicePaymentReference: '',
        saleOrderReference: '',
        transactionReference: 'TX001',
      }),
    ).toBe('TX001');
  });
});

describe('canBuildCustomQrCode (_get_custom_qr_code eligibility)', () => {
  test('requires QR enabled and a bank account', () => {
    expect(canBuildCustomQrCode({ qrCodeEnabled: true, hasBankAccount: true })).toBe(true);
    expect(canBuildCustomQrCode({ qrCodeEnabled: true, hasBankAccount: false })).toBe(false);
    expect(canBuildCustomQrCode({ qrCodeEnabled: false, hasBankAccount: true })).toBe(false);
  });
});

describe('buildProcessingPayload (custom controller)', () => {
  test('keeps only the reference', () => {
    expect(buildProcessingPayload('SO001')).toEqual({ reference: 'SO001' });
    expect(buildProcessingPayload(undefined)).toEqual({ reference: null });
  });

  test('status redirect target is /payment/status', () => {
    expect(PAYMENT_STATUS_URL).toBe('/payment/status');
  });
});

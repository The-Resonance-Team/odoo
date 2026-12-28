import { describe, expect, it } from 'bun:test';

import {
  buildC2bRegisterPayload,
  buildQrCodePayload,
  buildSafaricomPassword,
  buildStkPushPayload,
  extractC2bTransaction,
  formatSafaricomPhone,
  getBusinessShortcode,
  getSafaricomEndpoints,
  getTillNumberFromShortCode,
  isStkPushAccepted,
  parseStkCallback,
  selectC2bShortCode,
  selectPartyB,
  shouldCreateC2bTransaction,
} from '../index';

describe('getSafaricomEndpoints', () => {
  it('uses sandbox endpoints in test mode', () => {
    expect(getSafaricomEndpoints(true)).toEqual({
      stkPush: 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      oauth: 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      c2bRegister: 'https://sandbox.safaricom.co.ke/mpesa/c2b/v2/registerurl',
      qrCode: 'https://sandbox.safaricom.co.ke/mpesa/qrcode/v1/generate',
    });
  });

  it('uses production endpoints when not in test mode', () => {
    const ep = getSafaricomEndpoints(false);
    expect(ep.stkPush).toBe('https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest');
    expect(ep.oauth).toBe(
      'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
    );
    expect(ep.c2bRegister).toBe('https://api.safaricom.co.ke/mpesa/c2b/v2/registerurl');
    expect(ep.qrCode).toBe('https://api.safaricom.co.ke/mpesa/qrcode/v1/generate');
  });
});

describe('business shortcode helpers', () => {
  it('splits business shortcode on dash (Odoo _get_business_shortcode/_get_till_number)', () => {
    expect(getBusinessShortcode('174379-174379')).toBe('174379');
    expect(getTillNumberFromShortCode('174379-174379')).toBe('174379');
  });

  it('returns empty second segment when dash is missing', () => {
    expect(getBusinessShortcode('174379')).toBe('174379');
    expect(getTillNumberFromShortCode('174379')).toBe('');
  });
});

describe('formatSafaricomPhone', () => {
  it('strips non-digits and prefixes 254', () => {
    expect(formatSafaricomPhone('0712345678')).toBe('254712345678');
    expect(formatSafaricomPhone('+254 712 345 678')).toBe('254712345678');
  });

  it('keeps an already-prefixed 254 number', () => {
    expect(formatSafaricomPhone('254712345678')).toBe('254712345678');
  });

  it('strips leading zeros before prefixing', () => {
    expect(formatSafaricomPhone('000712345678')).toBe('254712345678');
  });
});

describe('buildSafaricomPassword', () => {
  it('base64-encodes shortcode + passkey + timestamp', () => {
    // base64('174379' + 'test_passkey' + '20240101120000')
    expect(buildSafaricomPassword('174379-999', 'test_passkey', '20240101120000')).toBe(
      'MTc0Mzc5dGVzdF9wYXNza2V5MjAyNDAxMDExMjAwMDA=',
    );
  });
});

describe('selectPartyB', () => {
  it('uses paybill transaction type and number', () => {
    expect(selectPartyB('paybill', '600000', '700000')).toEqual({
      transactionType: 'CustomerPayBillOnline',
      partyB: '600000',
    });
  });

  it('uses till transaction type and number', () => {
    expect(selectPartyB('till', '600000', '700000')).toEqual({
      transactionType: 'CustomerBuyGoodsOnline',
      partyB: '700000',
    });
  });
});

describe('buildStkPushPayload', () => {
  it('builds the Odoo STK push payload shape', () => {
    const payload = buildStkPushPayload({
      businessShortCode: '174379-174379',
      password: 'cHdk',
      timestamp: '20240101120000',
      amount: 100.9,
      phoneNumber: '0712345678',
      identifierType: 'till',
      paybillNumber: '600000',
      tillNumber: '700000',
      callbackUrl: 'https://example.com/pos_safaricom/callback?payload=signed',
      accountReference: 'Order123',
      transactionDesc: 'Payment for Order123',
    });

    expect(payload).toEqual({
      BusinessShortCode: '174379',
      Password: 'cHdk',
      Timestamp: '20240101120000',
      TransactionType: 'CustomerBuyGoodsOnline',
      Amount: 100,
      PartyA: '254712345678',
      PartyB: '700000',
      PhoneNumber: '254712345678',
      CallBackURL: 'https://example.com/pos_safaricom/callback?payload=signed',
      AccountReference: 'Order123',
      TransactionDesc: 'Payment for Order123',
    });
  });

  it('selects paybill party and transaction type', () => {
    const payload = buildStkPushPayload({
      businessShortCode: '174379',
      password: 'p',
      timestamp: 't',
      amount: 1,
      phoneNumber: '254700000000',
      identifierType: 'paybill',
      paybillNumber: '600000',
      tillNumber: '700000',
      callbackUrl: 'https://cb',
      accountReference: 'ref',
      transactionDesc: 'desc',
    });
    expect(payload.TransactionType).toBe('CustomerPayBillOnline');
    expect(payload.PartyB).toBe('600000');
  });
});

describe('isStkPushAccepted', () => {
  it('accepts only ResponseCode 0', () => {
    expect(isStkPushAccepted({ ResponseCode: '0' })).toBe(true);
    expect(isStkPushAccepted({ ResponseCode: '1' })).toBe(false);
    expect(isStkPushAccepted({})).toBe(false);
  });
});

describe('parseStkCallback', () => {
  it('maps a successful callback with metadata to a POS notification', () => {
    const notification = parseStkCallback({
      ResultCode: 0,
      ResultDesc: 'The service request is processed successfully.',
      CheckoutRequestID: 'ws_CO_123456789',
      MerchantRequestID: '12345-67890-1',
      CallbackMetadata: {
        Item: [
          { Name: 'Amount', Value: 100 },
          { Name: 'MpesaReceiptNumber', Value: 'ABC123' },
          { Name: 'PhoneNumber', Value: 254712345678 },
        ],
      },
    });

    expect(notification).toEqual({
      merchant_request_id: '12345-67890-1',
      checkout_request_id: 'ws_CO_123456789',
      result_desc: 'The service request is processed successfully.',
      success: true,
      transaction_id: 'ABC123',
      phone_number: '254712345678',
    });
  });

  it('ignores metadata on failed callbacks', () => {
    const notification = parseStkCallback({
      ResultCode: 1032,
      ResultDesc: 'Request cancelled by user',
      CheckoutRequestID: 'co',
      MerchantRequestID: 'mr',
      CallbackMetadata: { Item: [{ Name: 'MpesaReceiptNumber', Value: 'SHOULD_NOT_LEAK' }] },
    });
    expect(notification.success).toBe(false);
    expect(notification.transaction_id).toBe('');
    expect(notification.phone_number).toBe('');
  });

  it('handles missing callback metadata safely', () => {
    const notification = parseStkCallback({ ResultCode: 0, ResultDesc: 'ok' });
    expect(notification.success).toBe(true);
    expect(notification.transaction_id).toBe('');
    expect(notification.phone_number).toBe('');
  });
});

describe('buildC2bRegisterPayload', () => {
  it('builds the Odoo C2B register payload and upgrades http to https', () => {
    const payload = buildC2bRegisterPayload({
      baseUrl: 'http://example.com',
      signedHashPayload: 'signed123',
      identifierType: 'paybill',
      paybillNumber: '600000',
      tillNumber: '700000',
    });
    expect(payload).toEqual({
      ShortCode: '600000',
      ResponseType: 'Completed',
      ValidationURL: 'https://example.com/c2b/validation/callback?payload=signed123',
      ConfirmationURL: 'https://example.com/c2b/confirmation/callback?payload=signed123',
    });
  });

  it('selects the till number for till identifier type', () => {
    expect(selectC2bShortCode('till', '600000', '700000')).toBe('700000');
    expect(selectC2bShortCode('paybill', '600000', '700000')).toBe('600000');
  });
});

describe('buildQrCodePayload', () => {
  it('builds the QR request body with Odoo defaults', () => {
    expect(
      buildQrCodePayload({
        merchantName: 'My Company',
        ref: 'ORDER-001',
        amount: 150.7,
        identifierType: 'paybill',
        paybillNumber: '600000',
        tillNumber: '700000',
      }),
    ).toEqual({
      MerchantName: 'My Company',
      RefNo: 'ORDER-001',
      Amount: 150,
      TrxCode: 'BG',
      CPI: '600000',
      Size: '300',
    });
  });

  it('uses till number as CPI and allows overrides', () => {
    const payload = buildQrCodePayload({
      merchantName: 'Co',
      amount: 10,
      identifierType: 'till',
      paybillNumber: '600000',
      tillNumber: '700000',
      trxCode: 'PB',
      size: '500',
      ref: 'R',
    });
    expect(payload.CPI).toBe('700000');
    expect(payload.TrxCode).toBe('PB');
    expect(payload.Size).toBe('500');
  });
});

describe('extractC2bTransaction / shouldCreateC2bTransaction', () => {
  it('extracts and normalizes a C2B confirmation (Odoo _create_payment_transaction)', () => {
    const at = new Date('2024-01-01T12:00:00Z');
    expect(
      extractC2bTransaction(
        {
          TransID: 'T123',
          TransAmount: '150.9',
          MSISDN: '254712345678',
          FirstName: 'Jane',
          MiddleName: '',
          LastName: 'Doe',
        },
        at,
      ),
    ).toEqual({
      trans_id: 'T123',
      name: 'Jane Doe',
      number: '254712345678',
      amount: 150,
      received_at: at,
    });
  });

  it('dedupes by trans_id like Odoo search-before-create', () => {
    expect(shouldCreateC2bTransaction(['A', 'B'], 'C')).toBe(true);
    expect(shouldCreateC2bTransaction(['A', 'B'], 'B')).toBe(false);
  });
});

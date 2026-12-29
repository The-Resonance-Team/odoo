import { describe, expect, test } from 'bun:test';

import {
  AUTHENTICATE_TEST_CALL,
  AUTH_ERROR_STATUS,
  AUTHORIZE_API_URLS,
  MERCHANT_DETAILS_CALL,
  apiCall,
  authorizeApiUrl,
  buildApiRequest,
  buildMerchantCustomerId,
  createCustomerProfileCall,
  customerProfileIds,
  customerProfileValues,
  deleteCustomerProfileCall,
  extractApiError,
  formatApiResponse,
  getCustomerPaymentProfileCall,
  PaymentAuthorizeError,
  paymentProfileDetails,
  redactApiCall,
  requestTransactionDetails,
  transactionDetailsCall,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/models/authorize_request.py

describe('authorizeApiUrl', () => {
  test('selects the live and test endpoints', () => {
    expect(authorizeApiUrl(true)).toBe(AUTHORIZE_API_URLS.live);
    expect(authorizeApiUrl(false)).toBe(AUTHORIZE_API_URLS.test);
    expect(authorizeApiUrl(true)).toBe('https://api.authorize.net/xml/v1/request.api');
    expect(authorizeApiUrl(false)).toBe('https://apitest.authorize.net/xml/v1/request.api');
  });
});

describe('buildApiRequest', () => {
  const credentials = { name: 'login', transactionKey: 'key' };

  test('wraps the merchant authentication and the data', () => {
    expect(buildApiRequest(apiCall('createTransactionRequest', { a: 1 }), credentials)).toEqual({
      createTransactionRequest: {
        merchantAuthentication: { name: 'login', transactionKey: 'key' },
        a: 1,
      },
    });
  });

  test('an operation without data still carries the credentials', () => {
    expect(buildApiRequest(MERCHANT_DETAILS_CALL, credentials)).toEqual({
      getMerchantDetailsRequest: {
        merchantAuthentication: { name: 'login', transactionKey: 'key' },
      },
    });
  });

  test('the logged request never contains the credentials', () => {
    const redacted = redactApiCall(apiCall('createTransactionRequest', { amount: '1.0' }));
    expect(redacted).toEqual({ createTransactionRequest: { amount: '1.0' } });
    expect(JSON.stringify(redacted)).not.toContain('transactionKey');
  });
});

describe('extractApiError', () => {
  test('an Error result returns the code and the message text', () => {
    expect(
      extractApiError({
        messages: { resultCode: 'Error', message: [{ code: 'E00040', text: 'Not found' }] },
      }),
    ).toEqual({ errCode: 'E00040', errMsg: 'Not found' });
  });

  test('transaction errors are appended on their own lines', () => {
    expect(
      extractApiError({
        messages: { resultCode: 'Error', message: [{ code: 'E1', text: 'First' }] },
        transactionResponse: { errors: [{ errorText: 'Card declined' }, { errorText: 'Bad zip' }] },
      }),
    ).toEqual({ errCode: 'E1', errMsg: 'First\nCard declined\nBad zip' });
  });

  test('a non-error result has no error', () => {
    expect(extractApiError({ messages: { resultCode: 'Ok', message: [] } })).toBeNull();
    expect(extractApiError({})).toBeNull();
    expect(extractApiError(null)).toBeNull();
  });
});

describe('formatApiResponse', () => {
  test('an error response uses the auth error status', () => {
    expect(
      formatApiResponse(
        { messages: { resultCode: 'Error', message: [{ code: 'E1', text: 'Nope' }] } },
        'auth_only',
      ),
    ).toEqual({ x_response_code: AUTH_ERROR_STATUS, x_response_reason_text: 'Nope' });
  });

  test('an already extracted error dict is formatted too', () => {
    expect(formatApiResponse({ errCode: 'E1', errMsg: 'Nope' }, 'auth_only')).toEqual({
      x_response_code: AUTH_ERROR_STATUS,
      x_response_reason_text: 'Nope',
    });
  });

  test('a transaction response is mapped to the Odoo response keys', () => {
    expect(
      formatApiResponse(
        {
          transactionResponse: {
            responseCode: '1',
            transId: '60123456789',
            accountType: 'creditCard',
          },
        },
        'auth_only',
      ),
    ).toEqual({
      x_response_code: '1',
      x_trans_id: '60123456789',
      x_type: 'auth_only',
      payment_method_code: 'creditCard',
    });
  });

  test('missing transaction fields become null', () => {
    expect(formatApiResponse({ transactionResponse: {} }, 'void')).toEqual({
      x_response_code: null,
      x_trans_id: null,
      x_type: 'void',
      payment_method_code: null,
    });
  });
});

describe('merchant customer ids', () => {
  test('prefixes ODOO with the partner id and eight uuid characters', () => {
    expect(buildMerchantCustomerId(7, 'abcdef1234567890')).toBe('ODOO-7-abcdef12');
  });

  test('truncates to the Authorize 20-character limit', () => {
    expect(buildMerchantCustomerId(123456789012345, 'abcdef12')).toBe('ODOO-123456789012345');
    expect(buildMerchantCustomerId(123456789012345, 'abcdef12')).toHaveLength(20);
  });

  test('the create call carries the transaction and the customer', () => {
    expect(
      createCustomerProfileCall({
        transactionId: '60123456789',
        partnerId: 7,
        email: 'jane@example.com',
        uuidHex: 'abcdef1234567890',
      }),
    ).toEqual({
      operation: 'createCustomerProfileFromTransactionRequest',
      data: {
        transId: '60123456789',
        customer: {
          merchantCustomerId: 'ODOO-7-abcdef12',
          email: 'jane@example.com',
        },
      },
    });
  });

  test('a missing partner email is sent as the empty string', () => {
    const call = createCustomerProfileCall({
      transactionId: '1',
      partnerId: 1,
      email: null,
      uuidHex: '00000000',
    });
    expect((call.data as { customer: { email: string } }).customer.email).toBe('');
  });
});

describe('customer profile responses', () => {
  test('reads the first profile and payment profile ids', () => {
    expect(
      customerProfileIds({
        customerProfileId: '987654321',
        customerPaymentProfileIdList: ['123456789'],
      }),
    ).toEqual({ profileId: '987654321', paymentProfileId: '123456789' });
  });

  test('a missing profile id or empty payment profile list fails', () => {
    expect(customerProfileIds({})).toBeNull();
    expect(
      customerProfileIds({ customerProfileId: '1', customerPaymentProfileIdList: [] }),
    ).toBeNull();
  });

  test('the payment profile call references both ids', () => {
    expect(getCustomerPaymentProfileCall({ profileId: '11', paymentProfileId: '22' })).toEqual({
      operation: 'getCustomerPaymentProfileRequest',
      data: { customerProfileId: '11', customerPaymentProfileId: '22' },
    });
  });

  test('the last four digits come from the card or the bank account', () => {
    expect(
      paymentProfileDetails({
        paymentProfile: { payment: { creditCard: { cardNumber: 'XXXXXXXXXXXX1234' } } },
      }),
    ).toBe('1234');
    expect(
      paymentProfileDetails({
        paymentProfile: { payment: { bankAccount: { accountNumber: 'XXXX5678' } } },
      }),
    ).toBe('5678');
    expect(paymentProfileDetails({})).toBe('');
  });

  test('the combined values carry the ids and the payment details', () => {
    expect(
      customerProfileValues(
        { customerProfileId: '11', customerPaymentProfileIdList: ['22'] },
        { paymentProfile: { payment: { creditCard: { cardNumber: 'XXXX9999' } } } },
      ),
    ).toEqual({ profileId: '11', paymentProfileId: '22', paymentDetails: '9999' });
  });

  test('a failed create has no combined values', () => {
    expect(customerProfileValues({}, {})).toBeNull();
  });
});

describe('other API calls', () => {
  test('delete and transaction details carry the ids', () => {
    expect(deleteCustomerProfileCall('11')).toEqual({
      operation: 'deleteCustomerProfileRequest',
      data: { customerProfileId: '11' },
    });
    expect(transactionDetailsCall('60123456789')).toEqual({
      operation: 'getTransactionDetailsRequest',
      data: { transId: '60123456789' },
    });
  });

  test('merchant details and authentication take no data', () => {
    expect(MERCHANT_DETAILS_CALL).toEqual({ operation: 'getMerchantDetailsRequest', data: null });
    expect(AUTHENTICATE_TEST_CALL).toEqual({ operation: 'authenticateTestRequest', data: null });
  });
});

describe('requestTransactionDetails', () => {
  test('the callback receives the transaction details call', async () => {
    const calls: unknown[] = [];
    const result = await requestTransactionDetails('601', async (call) => {
      calls.push(call);
      return { transaction: { transactionStatus: 'settledSuccessfully' } };
    });
    expect(calls).toEqual([
      { operation: 'getTransactionDetailsRequest', data: { transId: '601' } },
    ]);
    expect(result).toEqual({ transaction: { transactionStatus: 'settledSuccessfully' } });
  });

  test('a transport failure raises the typed transaction details error', async () => {
    // test_get_transaction_details_raises_on_timeout: Odoo catches the
    // requests exception and raises ValidationError.
    try {
      await requestTransactionDetails('601', async () => {
        throw new Error('timeout');
      });
      throw new Error('expected a rejection');
    } catch (error) {
      expect((error as PaymentAuthorizeError).code).toBe('transaction-details-unavailable');
      expect((error as PaymentAuthorizeError).message).toBe(
        'Could not retrieve the transaction details.',
      );
    }
  });
});

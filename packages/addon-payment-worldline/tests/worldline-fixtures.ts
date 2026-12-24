// Payment data from Odoo 20 payment_worldline tests/common.py and
// tests/test_worldline.py (pinned 67611077d3ee). Amount 1111.11 EUR and
// reference "Test Transaction" are PaymentCommon's defaults.

export const REFERENCE = 'Test Transaction';
export const AMOUNT = 1111.11;
export const EUR = { name: 'EUR', decimalPlaces: 2 } as const;

export const NOTIFICATION_AMOUNT_AND_CURRENCY = { amount: 111111, currencyCode: 'EUR' } as const;

export const PAYMENT_DATA = {
  payment: {
    paymentOutput: {
      references: { merchantReference: REFERENCE },
      cardPaymentMethodSpecificOutput: {
        paymentProductId: 1,
        card: { cardNumber: '******4242' },
        token: 'whateverToken',
      },
      amountOfMoney: NOTIFICATION_AMOUNT_AND_CURRENCY,
    },
    id: '1234567890_0',
    status: 'CAPTURED',
  },
} as const;

export const PAYMENT_DATA_INSUFFICIENT_FUNDS = {
  errorId: 'ffffffff-fff-fffff-ffff-ffffffffffff',
  errors: [
    {
      category: 'IO_ERROR',
      code: '9999',
      errorCode: '30511001',
      httpStatusCode: 402,
      id: 'EXTERNAL_ACQUIRER_ERROR',
      message: '',
      retriable: false,
    },
  ],
  paymentResult: {
    creationOutput: {
      externalReference: 'aaaaaaaa-5555-eeee-eeee-eeeeeeeeeeee',
      isNewToken: false,
      token: 'aaaaaaaa-5555-eeee-eeee-eeeeeeeeeeee',
      tokenizationSucceeded: false,
    },
    payment: {
      id: '7777777000_0',
      paymentOutput: {
        acquiredAmount: { amount: 0, currencyCode: 'EUR' },
        amountOfMoney: NOTIFICATION_AMOUNT_AND_CURRENCY,
        cardPaymentMethodSpecificOutput: {
          acquirerInformation: { name: 'Test Pay' },
          card: {
            bin: '50010000',
            cardNumber: '************7777',
            countryCode: 'BE',
            expiryDate: '1244',
          },
          fraudResults: { cvvResult: 'P', fraudServiceResult: 'accepted' },
          paymentProductId: 3,
          threeDSecureResults: { eci: '9', xid: 'zOMTQ5TcODUxMg==' },
          token: 'aaaaaaaa-5555-eeee-eeee-eeeeeeeeeeee',
        },
        customer: { device: { ipAddressCountryCode: '99' } },
        paymentMethod: 'card',
        references: { merchantReference: REFERENCE },
      },
      status: 'REJECTED',
      statusOutput: {
        errors: [
          {
            category: 'IO_ERROR',
            code: '9999',
            errorCode: '30511001',
            httpStatusCode: 402,
            id: 'EXTERNAL_ACQUIRER_ERROR',
            message: '',
            retriable: false,
          },
        ],
        isAuthorized: false,
        isCancellable: false,
        isRefundable: false,
        statusCategory: 'UNSUCCESSFUL',
        statusCode: 2,
      },
    },
  },
} as const;

export const PAYMENT_DATA_EXPIRED_CARD = {
  apiFullVersion: 'v1.1',
  apiVersion: 'v1',
  created: '2025-02-20T03:09:47.3706109+01:00',
  id: 'ffffffff-fff-fffff-ffff-ffffffffffff',
  merchantId: 'MyCompany',
  payment: {
    id: '9999999999_0',
    paymentOutput: {
      acquiredAmount: { amount: 0, currencyCode: 'EUR' },
      amountOfMoney: NOTIFICATION_AMOUNT_AND_CURRENCY,
      cardPaymentMethodSpecificOutput: {
        acquirerInformation: { name: 'Test Pay' },
        card: {
          bin: '47777700',
          cardNumber: '************9999',
          countryCode: 'FR',
          expiryDate: '1234',
        },
        fraudResults: { cvvResult: 'P', fraudServiceResult: 'accepted' },
        paymentProductId: 1,
        threeDSecureResults: { eci: '9' },
        token: 'ODOO-ALIAS-eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
      },
      customer: { device: { ipAddressCountryCode: '99' } },
      paymentMethod: 'card',
      references: { merchantReference: REFERENCE },
    },
    status: 'REJECTED',
    statusOutput: {
      errors: [
        {
          category: 'PAYMENT_PLATFORM_ERROR',
          code: '9999',
          errorCode: '30331001',
          httpStatusCode: 402,
          id: 'INVALID_CARD',
          message: '',
          retriable: false,
        },
      ],
      isAuthorized: false,
      isCancellable: false,
      isRefundable: false,
      statusCategory: 'UNSUCCESSFUL',
      statusCode: 2,
    },
  },
  type: 'payment.rejected',
} as const;

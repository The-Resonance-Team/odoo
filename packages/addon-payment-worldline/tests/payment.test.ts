import { describe, expect, test } from 'bun:test';

import { buildPaymentRequestPayload, generateIdempotencyKey } from '@odoo/addon-payment-worldline';

describe('_send_payment_request (payment_transaction.py)', () => {
  test('a token payment sends the unscheduled card-on-file input', () => {
    expect(
      buildPaymentRequestPayload({
        amount: 1111.11,
        currency: { name: 'EUR', decimalPlaces: 2 },
        reference: 'Test Transaction',
        tokenProviderRef: 'whateverToken',
      }),
    ).toEqual({
      cardPaymentMethodSpecificInput: {
        authorizationMode: 'SALE',
        token: 'whateverToken',
        unscheduledCardOnFileRequestor: 'merchantInitiated',
        unscheduledCardOnFileSequenceIndicator: 'subsequent',
      },
      order: {
        amountOfMoney: { amount: 111111, currencyCode: 'EUR' },
        references: { merchantReference: 'Test Transaction' },
      },
    });
  });
});

describe('payment_utils.generate_idempotency_key (payment/utils.py)', () => {
  // Expected sha1 values were computed independently with sha1sum.

  test('hashes the database uuid, the reference and the scope', () => {
    expect(
      generateIdempotencyKey({
        databaseUuid: 'db-uuid',
        reference: 'Test Transaction',
        scope: 'payment_request_token',
      }),
    ).toBe('7b234bf7f5b0dd26b0be43970124b4f9f09be925');
  });

  test('a missing scope adds nothing', () => {
    expect(generateIdempotencyKey({ databaseUuid: 'db-uuid', reference: 'Test Transaction' })).toBe(
      '7eabad9ec476cba7b8293334fdef4f88a4c3aaa9',
    );
  });
});

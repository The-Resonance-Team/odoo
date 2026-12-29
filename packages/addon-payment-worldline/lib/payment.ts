// Payment request payload and idempotency key of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/models/payment_transaction.py
// `_send_payment_request` and payment/utils.py `generate_idempotency_key`
// (pinned 67611077d3ee). The API call and the transaction record stay with
// the caller.

import { createHash } from 'node:crypto';

import type { AmountOfMoney, CheckoutCurrency } from './checkout';
import { toMinorCurrencyUnits } from './currency';

export interface PaymentRequestInput {
  readonly amount: number;
  readonly currency: CheckoutCurrency;
  readonly reference: string;
  /** The provider reference of the token to charge (`token_id.provider_ref`). */
  readonly tokenProviderRef: string;
}

export interface PaymentRequestPayload {
  readonly cardPaymentMethodSpecificInput: {
    readonly authorizationMode: string;
    readonly token: string;
    readonly unscheduledCardOnFileRequestor: string;
    readonly unscheduledCardOnFileSequenceIndicator: string;
  };
  readonly order: {
    readonly amountOfMoney: AmountOfMoney;
    readonly references: { readonly merchantReference: string };
  };
}

/** `_send_payment_request`: the payload for a merchant-initiated token payment. */
export function buildPaymentRequestPayload(input: PaymentRequestInput): PaymentRequestPayload {
  return {
    cardPaymentMethodSpecificInput: {
      authorizationMode: 'SALE', // Force the capture.
      token: input.tokenProviderRef,
      unscheduledCardOnFileRequestor: 'merchantInitiated',
      unscheduledCardOnFileSequenceIndicator: 'subsequent',
    },
    order: {
      amountOfMoney: {
        amount: toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces),
        currencyCode: input.currency.name,
      },
      references: { merchantReference: input.reference },
    },
  };
}

export interface IdempotencyKeyInput {
  readonly databaseUuid: string;
  readonly reference: string;
  readonly scope?: string | null;
}

/**
 * `payment_utils.generate_idempotency_key`: sha1 of the database UUID, the
 * transaction reference and the optional scope, as hex.
 */
export function generateIdempotencyKey(input: IdempotencyKeyInput): string {
  return createHash('sha1')
    .update(`${input.databaseUuid}${input.reference}${input.scope ?? ''}`)
    .digest('hex');
}

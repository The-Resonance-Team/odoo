import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/**
 * Pure predicates of the l10n_pl bank-account verification
 * (models/account_payment.py and wizard/account_payment_register.py).
 */

/** Government API checks apply from this amount up, in PLN (account_payment.py:32). */
export const PL_BANK_VERIFICATION_LIMIT = 15000;

export interface PlPaymentPartner {
  readonly countryCode: string | null;
}

export interface PlPaymentCurrency {
  readonly name: string;
  readonly rounding: number;
}

/**
 * account_payment.py:23-33. A payment is checked only when the partner is
 * Polish, the payment is outbound, at least one amount reaches 15000 and the
 * currency is PLN. amounts holds one value per move in a batch; any of them
 * reaching the limit triggers the check for the whole batch.
 */
export function paymentNeedsCheck(
  partner: PlPaymentPartner,
  paymentType: string,
  amounts: readonly number[],
  currency: PlPaymentCurrency,
): boolean {
  return (
    partner.countryCode === 'PL' &&
    paymentType === 'outbound' &&
    amounts.some(
      (amount) =>
        compareCurrencyAmounts(amount, PL_BANK_VERIFICATION_LIMIT, currency.rounding) >= 0,
    ) &&
    currency.name === 'PLN'
  );
}

export interface PlPaymentBatch {
  readonly partner: PlPaymentPartner;
  readonly paymentType: string;
  /** The batch moves' amount_total values. */
  readonly moveAmounts: readonly number[];
  /** The batch moves' currency. */
  readonly currency: PlPaymentCurrency;
}

/**
 * account_payment_register.py:49-63 (_batch_need_check): resolve the batch
 * partner, move amounts and currency, then apply _payment_need_check.
 */
export function batchNeedsCheck(batch: PlPaymentBatch): boolean {
  return paymentNeedsCheck(batch.partner, batch.paymentType, batch.moveAmounts, batch.currency);
}

/**
 * account_payment_register.py:95-99 (_get_partner_bank_from_batch) and the
 * `pay.partner_bank_id or partner.bank_ids[:1]` picks in
 * account_payment.py:48 and :66: an explicit bank wins, else the
 * partner's first bank, else none.
 */
export function partnerBankForPayment(
  partnerBankId: string | null,
  partnerBankIds: readonly string[],
): string | null {
  return partnerBankId ?? partnerBankIds[0] ?? null;
}

export type PlVerificationStatus =
  | 'valid'
  | 'invalid'
  | 'incomplete_partner'
  | 'not_found_partner'
  | 'error';

export interface PlVerificationStatusDefinition {
  readonly value: PlVerificationStatus;
  readonly label: string;
  /** The selection help text of bank_account_verification.py:20-44, one line per value. */
  readonly description: string;
}

/** bank_account_verification.py:20-44 verification_status selection and help. */
export const PL_VERIFICATION_STATUSES: readonly PlVerificationStatusDefinition[] = [
  {
    value: 'valid',
    label: 'Valid',
    description: 'The partner VAT is linked to the bank account used for this payment.',
  },
  {
    value: 'invalid',
    label: 'Invalid',
    description: 'The partner VAT is not linked to the bank account used for this payment.',
  },
  {
    value: 'incomplete_partner',
    label: 'Incomplete partner',
    description: 'The partner has no VAT or no bank account.',
  },
  {
    value: 'not_found_partner',
    label: 'Partner not found',
    description: 'Partner VAT not found in Government files.',
  },
  {
    value: 'error',
    label: 'An error occurred during check with Government API',
    description: 'An error occurred during check with Government API.',
  },
];

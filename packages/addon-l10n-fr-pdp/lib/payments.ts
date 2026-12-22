// Pure payment-info arithmetic of Odoo 20 l10n_fr_pdp's response wizard.
// Source: odoo-old/addons/l10n_fr_pdp/wizard/pdp_response_wizard.py:191-284,285-341
//
// The base lines and their tax details come from Odoo's tax engine (pkg-tax);
// the functions below take the aggregated tax details as values.

import { floatCompare, floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

/** _round_format_number_2 (pdp_response_wizard.py:270-277). */
export function roundFormatNumber2(value: number | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return floatRound(value, { precisionDigits: 2 }).toFixed(2);
}

/** _is_fully_paid (pdp_response_wizard.py:278-284). */
export function isFullyPaid(input: {
  readonly paymentState: string | null | undefined;
  readonly paidAmount: number;
  readonly amountTotalSigned: number;
  readonly currencyRounding: number;
}): boolean {
  if (input.paymentState !== 'paid') {
    return false;
  }
  return (
    floatCompare(Math.abs(input.paidAmount), Math.abs(input.amountTotalSigned), {
      precisionRounding: input.currencyRounding,
    }) >= 0
  );
}

export interface TaxDetailGroup {
  readonly taxPercent: number;
  readonly baseAmount: number;
  readonly taxAmount: number;
}

export interface PaymentCharacteristic {
  readonly amount_changed: boolean;
  readonly type_code: string;
  readonly amount: string | null;
  readonly currency: string;
  readonly tax_percent: string | null;
}

/** _get_payments_data_fully_paid (pdp_response_wizard.py:191-219). */
export function getPaymentsDataFullyPaid(input: {
  readonly taxDetails: readonly TaxDetailGroup[];
  readonly epdTaxDetails: readonly TaxDetailGroup[];
  readonly directionSign: number;
}): PaymentCharacteristic[] {
  // Odoo keys the tax details by tax amount, so a later group wins; a Map
  // reproduces that overwrite while keeping insertion order.
  const fullByPercent = new Map(input.taxDetails.map((details) => [details.taxPercent, details]));
  const epdByPercent = new Map(input.epdTaxDetails.map((details) => [details.taxPercent, details]));
  const collected = [...fullByPercent.values()].map((details) => ({
    amount_changed: false,
    type_code: 'MEN',
    amount: roundFormatNumber2(
      -input.directionSign * (details.baseAmount + details.taxAmount),
    ) as string,
    currency: 'EUR',
    tax_percent: roundFormatNumber2(details.taxPercent),
  }));
  const discounted = [...epdByPercent.values()].map((details) => ({
    amount_changed: false,
    type_code: 'ESC',
    amount: roundFormatNumber2(
      input.directionSign * (details.baseAmount + details.taxAmount),
    ) as string,
    currency: 'EUR',
    tax_percent: roundFormatNumber2(details.taxPercent),
  }));
  return [...collected, ...discounted];
}

/**
 * _get_payments_data (pdp_response_wizard.py:222-267): spread the collected
 * amount over the tax breakdown, capped by what is left to collect per rate
 * and by what was already collected when unreconciling.
 */
export function getPaymentsData(input: {
  readonly forcedAmount?: number | null;
  readonly fullyPaid: boolean;
  readonly paidLifecycleTotalAmount: number;
  readonly taxDetails: readonly TaxDetailGroup[];
  readonly alreadyCollectedAmounts: ReadonlyMap<number, number>;
  readonly directionSign: number;
  readonly lifecycleResidual: number;
  readonly currencyRounding: number;
  readonly fullyPaidPayment: () => PaymentCharacteristic[];
}): PaymentCharacteristic[] {
  if (!input.forcedAmount && input.fullyPaid && !input.paidLifecycleTotalAmount) {
    return input.fullyPaidPayment();
  }
  const collectedAmount = input.forcedAmount || -input.directionSign * input.lifecycleResidual;
  const collectedSign = collectedAmount < 0 ? -1 : 1;

  const collectedAmounts = new Map<number, number>();
  let collectedAmountResidual = Math.abs(collectedAmount);
  // Odoo builds to_pay as a dict keyed by tax percent: a later group wins.
  const toPayByPercent = new Map(
    input.taxDetails.map((details) => [
      details.taxPercent,
      -input.directionSign * (details.baseAmount + details.taxAmount),
    ]),
  );
  for (const [taxPercent, toPay] of toPayByPercent) {
    const alreadyCollected = input.alreadyCollectedAmounts.get(taxPercent) ?? 0;
    const leftToCollect =
      collectedSign === -input.directionSign
        ? Math.max(Math.abs(toPay - alreadyCollected), 0)
        : Math.max(Math.abs(alreadyCollected), 0);
    const available = Math.min(collectedAmountResidual, leftToCollect);
    if (floatIsZero(available, { precisionRounding: input.currencyRounding })) {
      continue;
    }
    collectedAmounts.set(taxPercent, collectedSign * available);
    collectedAmountResidual -= Math.abs(available);
    if (floatIsZero(collectedAmountResidual, { precisionRounding: input.currencyRounding })) {
      break;
    }
  }
  return [...collectedAmounts].map(([taxPercent, amount]) => ({
    amount_changed: false,
    type_code: 'MEN',
    amount: roundFormatNumber2(amount) as string,
    currency: 'EUR',
    tax_percent: roundFormatNumber2(taxPercent),
  }));
}

/** The forced amount of button_send (pdp_response_wizard.py:307-314). */
export function getForcedPaidAmount(input: {
  readonly status: string | null | undefined;
  readonly moveCount: number;
  readonly fullyPaid: boolean;
  readonly paidAmount: number;
  readonly amountTotal: number;
  readonly compareAmounts: (left: number, right: number) => number;
}): number | null {
  if (
    input.status === 'PD' &&
    input.moveCount === 1 &&
    !input.fullyPaid &&
    input.compareAmounts(input.paidAmount, input.amountTotal) < 0
  ) {
    return input.paidAmount;
  }
  return null;
}

/** The base additional info of button_send (pdp_response_wizard.py:324-326). */
export function getBaseResponseInfo(input: {
  readonly note: string | null | undefined;
  readonly reasonCode: string | null | undefined;
}): Record<string, string> {
  const info: Record<string, string> = {};
  if (input.note) {
    info.note = input.note;
  }
  if (input.reasonCode) {
    info.reason_code = input.reasonCode;
  }
  return info;
}

/** Locale list formatting (odoo/tools/i18n.py format_list); English is assumed. */
export function formatListNames(names: readonly string[]): string {
  if (!names.length) {
    return '';
  }
  if (names.length === 1) {
    return names[0];
  }
  if (names.length === 2) {
    return names[0] + ' and ' + names[1];
  }
  return names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
}

export interface ResponseSendErrorsInput {
  readonly status: string | null | undefined;
  readonly unsentMoveNames: readonly string[];
  readonly reasonCode: string | null | undefined;
  readonly note: string | null | undefined;
  readonly notCancelledMoveNames: readonly string[];
  readonly notApprovedMoveNames: readonly string[];
  readonly forcedAmount: number | null;
  readonly nonEurMove: boolean;
  readonly untaxedMoveNames: readonly string[];
  readonly upToDateMoveNames: readonly string[];
}

/**
 * button_send's validation messages (pdp_response_wizard.py:285-322), in
 * Odoo's order. Returns the first error, or null. The EUR/tax/residual checks
 * only run for a payment status.
 */
export function getResponseSendError(input: ResponseSendErrorsInput): string | null {
  if (!input.status) {
    return 'Please select a Status.';
  }
  if (input.unsentMoveNames.length) {
    return (
      'Some of the journal entries were not sent to the Approved Platform yet: ' +
      formatListNames(input.unsentMoveNames)
    );
  }
  if (input.status === 'refused' && !input.reasonCode) {
    return 'To refuse an invoice please select a Reason Code.';
  }
  if (input.status === 'refused' && !input.note) {
    return 'To refuse an invoice please enter a Note.';
  }
  if (input.status === 'suspended' && !input.reasonCode) {
    return 'To suspend an invoice please select a Reason Code.';
  }
  if (input.status === 'suspended' && !input.note) {
    return 'To suspend an invoice please enter a Note.';
  }
  if (
    (input.status === 'cancelled' || input.status === 'refused') &&
    input.notCancelledMoveNames.length
  ) {
    return (
      'Some of the journal entries are not cancelled: ' +
      formatListNames(input.notCancelledMoveNames)
    );
  }
  if (input.status === 'AP' && input.notApprovedMoveNames.length) {
    return (
      'Some of the journal entries are not posted: ' + formatListNames(input.notApprovedMoveNames)
    );
  }
  if (input.status === 'PD' && input.nonEurMove) {
    return 'Only journal entries in currency EUR are supported.';
  }
  if (input.status === 'PD' && input.untaxedMoveNames.length) {
    return (
      'Some of the journal entries are without tax: ' + formatListNames(input.untaxedMoveNames)
    );
  }
  if (input.status === 'PD' && !input.forcedAmount && input.upToDateMoveNames.length) {
    return (
      'Some of the journal entries have no payments to send: ' +
      formatListNames(input.upToDateMoveNames)
    );
  }
  return null;
}

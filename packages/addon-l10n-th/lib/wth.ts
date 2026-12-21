// Pure Thailand withholding and 50 Tawi decisions.
//
// Source: odoo-old/addons/l10n_th/models/account_payment.py (Odoo 20 @
// 67611077d3ee): the condition selection :14-35 and the 50 Tawi actions
// :47-110; wizards/account_payment_register.py :13-55. Payments, rendering
// and attachments stay in the caller.

/** `l10n_th_wth_condition` selection (account_payment.py:19-25). */
export const TH_WTH_CONDITIONS: readonly (readonly [string, string])[] = [
  ['at_source', 'Withhold at source'],
  ['forever', 'Paid by payer (Forever/Gross-up)'],
  ['one_time', 'Paid by payer (One-time)'],
];

export type ThWthCondition = 'at_source' | 'forever' | 'one_time';

export interface ThWthConditionInput {
  /** `withhold`: 'payment' means the withholding happens on the payment itself. */
  readonly withhold: string | null;
  readonly countryCode: string | null;
  readonly current: ThWthCondition | null;
  /** account.payment.register also requires `can_edit_wizard`; payments omit it. */
  readonly canEditWizard?: boolean;
}

/**
 * `_compute_l10n_th_wth_condition` (account_payment.py:32-41,
 * account_payment_register.py:31-40): default to 'at_source' for a Thai
 * payment that withholds on the bill, keeping a manual value; else reset
 * (null is Odoo's False).
 */
export function computeThWthCondition(input: ThWthConditionInput): ThWthCondition | null {
  const editable = input.canEditWizard ?? true;
  if (editable && input.withhold !== 'payment' && input.countryCode === 'TH') {
    return input.current ?? 'at_source';
  }
  return null;
}

export interface ThWthPaymentValsInput {
  readonly withhold: string | null;
  readonly countryCode: string | null;
  readonly condition: ThWthCondition | null;
}

/**
 * `_create_payment_vals_from_wizard` (account_payment_register.py:43-55):
 * the condition is copied to the payment only for a Thai non-'payment'
 * withholding. Null means "leave the payment default".
 */
export function thWthConditionForPaymentVals(input: ThWthPaymentValsInput): ThWthCondition | null {
  if (input.withhold === 'payment' || input.countryCode !== 'TH') {
    return null;
  }
  return input.condition;
}

export const TH_REPORT_50_TAWI_XMLID = 'l10n_th.action_report_50_tawi';

export interface ThTawiPaymentInput {
  readonly state: string;
  readonly paymentType: string;
  readonly countryCode: string | null;
  readonly withholdingLineIds: readonly unknown[];
  readonly displayName?: string;
}

/**
 * The valid-payment filter of `action_download_50_tawi_bulk`
 * (account_payment.py:59-63): paid or reconciled, outbound, Thai, and with at
 * least one withholding line.
 */
export function isThTawiEligible(payment: ThTawiPaymentInput): boolean {
  return (
    (payment.state === 'paid' || payment.state === 'reconciled') &&
    payment.paymentType !== 'inbound' &&
    payment.countryCode === 'TH' &&
    payment.withholdingLineIds.length > 0
  );
}

export interface ThTawiFilter {
  readonly valid: readonly ThTawiPaymentInput[];
  readonly invalid: readonly ThTawiPaymentInput[];
}

/** `valid_payments = self - invalid_payments`: both keep the input order. */
export function filterThTawiPayments(payments: readonly ThTawiPaymentInput[]): ThTawiFilter {
  const valid: ThTawiPaymentInput[] = [];
  const invalid: ThTawiPaymentInput[] = [];
  for (const payment of payments) {
    (isThTawiEligible(payment) ? valid : invalid).push(payment);
  }
  return { valid, invalid };
}

/** `'WHT_%s.pdf' % payment.name.replace('/', '-')` (account_payment.py:71). */
export function thTawiReportFilename(paymentName: string | null): string {
  return `WHT_${(paymentName ?? 'False').replaceAll('/', '-')}.pdf`;
}

/** The notification message shown when some payments are skipped (account_payment.py:89-91). */
export function thTawiInvalidMessage(displayNames: readonly string[]): string {
  return `Invalid payments skipped: ${displayNames.join(', ')}. The process will continue and print the valid payments.`;
}

/** The UserError message when no payment is eligible (account_payment.py:63-64). */
export const TH_TAWI_NO_ELIGIBLE_MESSAGE = 'No eligible payments found for 50 Tawi report.';

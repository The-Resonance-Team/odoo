// pos.order extensions for Saudi Arabia.
//
// Source: odoo-old/addons/l10n_sa_pos/models/pos_order.py:1-40 and the
// ADJUSTMENT_REASONS table it imports from
// odoo-old/addons/l10n_sa/models/zatca_mixin.py:6-12 (Odoo 20 @ 67611077d3ee).
//
// ORM fields, computes and recordsets are out of scope: these functions take
// plain values and return the computed value or the invoice values.

import { SA_COUNTRY_CODE } from './pos-config';

/**
 * `ADJUSTMENT_REASONS` (l10n_sa/models/zatca_mixin.py:6-12), which is also the
 * `l10n_sa_reason` selection of pos.order (pos_order.py:11).
 */
export const ADJUSTMENT_REASONS = [
  [
    'BR-KSA-17-reason-1',
    'Cancellation or suspension of the supplies after its occurrence either wholly or partially',
  ],
  [
    'BR-KSA-17-reason-2',
    'In case of essential change or amendment in the supply, which leads to the change of the VAT due',
  ],
  [
    'BR-KSA-17-reason-3',
    'Amendment of the supply value which is pre-agreed upon between the supplier and consumer',
  ],
  ['BR-KSA-17-reason-4', 'In case of goods or services refund'],
  ['BR-KSA-17-reason-5', "In case of change in Seller's or Buyer's information"],
] as const satisfies ReadonlyArray<readonly [string, string]>;

/**
 * `_compute_l10n_sa_reason_value` (pos_order.py:37-40):
 * `dict(ADJUSTMENT_REASONS).get(reason)`, undefined when no reason is set.
 */
export function l10nSaReasonValue(reason: string | false | null | undefined): string | undefined {
  return ADJUSTMENT_REASONS.find(([value]) => value === reason)?.[1];
}

/**
 * `_get_l10n_sa_totals` (pos_order.py:14-19): the totals the ZATCA QR encodes.
 * The returned keys are the Odoo contract's.
 */
export function saOrderTotals(
  amountTotal: number,
  amountTax: number,
): { total_amount: number; total_tax: number } {
  return { total_amount: amountTotal, total_tax: amountTax };
}

/** The UserError message of pos_order.py:26-29. */
export const MIXED_REASONS_ERROR =
  'You cannot create a consolidated invoice for POS orders with different ZATCA refund reasons.';

export type SaInvoiceValsInput = {
  /** `company_id.country_id.code`. */
  companyCountryCode: string | false | null | undefined;
  /** `mapped('l10n_sa_reason')`: one entry per order, false when unset. */
  reasons: ReadonlyArray<string | false>;
  /** `date_order`, read only when there is exactly one order. */
  dateOrder: Date;
  /** `fields.Datetime.now()` for a consolidated invoice. */
  now: Date;
};

export type SaInvoiceVals = {
  l10n_sa_confirmation_datetime?: Date;
  l10n_sa_reason?: string | false;
};

/**
 * `_prepare_invoice_vals` (pos_order.py:21-35): for a Saudi company, refuse a
 * consolidated invoice whose orders carry different ZATCA reasons and add the
 * confirmation datetime and reason. The single order keeps its `date_order`;
 * a consolidation uses `now`. Outside Saudi Arabia nothing is added.
 */
export function prepareInvoiceValsSa(input: SaInvoiceValsInput): SaInvoiceVals {
  if (input.companyCountryCode !== SA_COUNTRY_CODE) {
    return {};
  }
  const distinctReasons = new Set(input.reasons);
  if (distinctReasons.size > 1) {
    throw new Error(MIXED_REASONS_ERROR);
  }
  return {
    l10n_sa_confirmation_datetime: input.reasons.length === 1 ? input.dateOrder : input.now,
    l10n_sa_reason: input.reasons.length > 0 ? input.reasons[0] : false,
  };
}

/** The default reason of the ZATCA refund popup (add_zatca_refund_reason_popup.js:19). */
export const DEFAULT_ZATCA_REFUND_REASON = 'BR-KSA-17-reason-4';

/**
 * `AddZatcaRefundReasonPopup.setup` (add_zatca_refund_reason_popup.js:16-21):
 * the order's reason, or the goods/services refund reason when unset.
 */
export function defaultZatcaRefundReason(reason: string | false | null | undefined): string {
  return reason || DEFAULT_ZATCA_REFUND_REASON;
}

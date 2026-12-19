// Pure ports of the pos.order tax totals and price computes of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_order.py
//   is_refund_or_negative :412-413
//   _get_order_tax_totals :496-517
//   _compute_prices      :519-530
// and the base-line preparation of pos.order.line
// (pos_order_line.py:_prepare_base_lines_for_taxes_computation :286-...).
//
// The tax engine is pkg-tax: the caller prepares the base lines and this
// module only makes the PoS decisions around them.

import { computeBaseLinesTaxDetails, getTaxTotalsSummary } from '@odoo/pkg-tax';
import type {
  BaseLineInput,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  GroupTaxInput,
  TaxInput,
  TaxTotalsSummary,
} from '@odoo/pkg-tax';

export interface RefundSignInput {
  readonly isRefund: boolean;
  readonly amountTotal: number;
}

/** is_refund_or_negative: the refund flag or a negative order total. */
export function isRefundOrNegative(input: RefundSignInput): boolean {
  return input.isRefund || input.amountTotal < 0;
}

export interface OrderLineBaseLineInput {
  readonly id: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount?: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  /** `order.currency_rate`: foreign amount per unit of company currency. */
  readonly rate: number;
  /** `order.is_refund_or_negative()`: every line of the order is a refund or not. */
  readonly isRefundDocument: boolean;
}

/**
 * The quantity and refund part of _prepare_base_lines_for_taxes_computation:
 * the refund document negates every quantity and marks the line as refund.
 * Partner, account, uom, name and extra tax data are the caller's.
 */
export function prepareOrderLineBaseLine(input: OrderLineBaseLineInput): BaseLineInput {
  return {
    id: input.id,
    priceUnit: input.priceUnit,
    quantity: input.isRefundDocument ? -input.quantity : input.quantity,
    discount: input.discount,
    taxes: input.taxes,
    currency: input.currency,
    rate: input.rate,
    isRefund: input.isRefundDocument,
  };
}

/** `account.cash.rounding` values the PoS reads. */
export interface CashRoundingMethod {
  readonly rounding: number;
  readonly strategy: 'add_invoice_line' | 'biggest_tax';
  readonly roundingMethod: CashRoundingInput['roundingMethod'];
}

export interface CashRoundingSelectionInput {
  readonly onlyRoundCashMethod: boolean;
  readonly paymentMethodTypes: readonly string[];
  readonly roundingMethod?: CashRoundingMethod | null;
}

/**
 * The cash rounding selection of _get_order_tax_totals: rounding applies only
 * when the order has payments, restricted to cash payments when the config
 * only rounds the cash method. A missing rounding method is Odoo's empty
 * recordset, i.e. no rounding.
 */
export function selectCashRounding(input: CashRoundingSelectionInput): CashRoundingInput | null {
  const methods = input.onlyRoundCashMethod
    ? input.paymentMethodTypes.filter((type) => type === 'cash')
    : input.paymentMethodTypes;
  if (methods.length === 0 || !input.roundingMethod) return null;
  return input.roundingMethod;
}

export interface OrderTaxTotalsInput {
  readonly baseLines: readonly BaseLineInput[];
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  /** `selectCashRounding` output. */
  readonly cashRounding?: CashRoundingInput | null;
}

/**
 * _get_order_tax_totals: add and round the tax details of the base lines, then
 * build the totals summary with the PoS cash rounding. The base lines are the
 * caller's (`prepareOrderLineBaseLine` plus account, partner and uom data).
 */
export function computeOrderTaxTotals(input: OrderTaxTotalsInput): TaxTotalsSummary {
  const lines = computeBaseLinesTaxDetails(input.baseLines, input.company);
  return getTaxTotalsSummary(lines, input.currency, input.company, input.cashRounding ?? null);
}

export type OrderTaxTotals = Pick<
  TaxTotalsSummary,
  'totalAmountCurrency' | 'taxAmountCurrency' | 'cashRoundingBaseAmountCurrency'
>;

export interface OrderPricesInput {
  readonly taxTotals: OrderTaxTotals;
  readonly paymentAmounts: readonly number[];
  readonly isRefundOrNegative: boolean;
}

export interface OrderPrices {
  readonly amountPaid: number;
  readonly amountReturn: number;
  readonly amountTax: number;
  readonly amountTotal: number;
  readonly amountDifference: number;
}

/**
 * _compute_prices: the payment totals and the tax summary, with the refund
 * factor applied to the tax and total fields. The difference compares the
 * paid amount with the un-signed total, exactly like Odoo.
 */
export function computeOrderPrices(input: OrderPricesInput): OrderPrices {
  const roundingBase = input.taxTotals.cashRoundingBaseAmountCurrency ?? 0;
  const amountTotal = input.taxTotals.totalAmountCurrency - roundingBase;
  const refundFactor = input.isRefundOrNegative ? -1 : 1;
  const amountPaid = input.paymentAmounts.reduce((sum, amount) => sum + amount, 0);
  const negativePayments = input.paymentAmounts
    .filter((amount) => amount < 0)
    .reduce((sum, amount) => sum + amount, 0);
  // Odoo's -sum(...) of an empty list is the integer 0, never -0.0.
  const amountReturn = negativePayments === 0 ? 0 : -negativePayments;
  return {
    amountPaid,
    amountReturn,
    amountTax: refundFactor * input.taxTotals.taxAmountCurrency,
    amountTotal: refundFactor * amountTotal,
    amountDifference: amountPaid - amountTotal,
  };
}

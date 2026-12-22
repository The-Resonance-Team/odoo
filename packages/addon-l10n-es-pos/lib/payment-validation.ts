// Pure port of the Spain POS payment-validation decisions.
//
// Source: odoo-old/addons/l10n_es_pos/static/src/app/utils/order_payment_validation.js
// and static/src/app/services/pos_store.js (Odoo 20 @ 67611077d3ee). Dialogs,
// RPC calls and record writes stay in the caller: these functions decide the
// flags and values the patched methods would set.

import type { Id } from './types';

export interface SkipAutomaticInvoicingInput {
  readonly isSpanish: boolean;
  /** `order.uiState.is_settling_account`. */
  readonly isSettlingAccount: boolean;
  readonly lineCount: number;
  readonly toInvoice: boolean;
}

/**
 * `skipAutomaticInvoicing` (order_payment_validation.js:64-74): settling a
 * customer account with an empty order that is not being invoiced skips the
 * Spanish simplified-invoice branch entirely.
 */
export function skipAutomaticInvoicing(input: SkipAutomaticInvoicingInput): boolean {
  return input.isSpanish && input.isSettlingAccount && input.lineCount === 0 && !input.toInvoice;
}

export interface ShouldDownloadInvoiceInput {
  readonly isSpanish: boolean;
  readonly isSimplified: boolean;
  /** `pos.config.canInvoice`, the base method's guard. */
  readonly canInvoice: boolean;
}

/**
 * `shouldDownloadInvoice` (order_payment_validation.js:7-11): a Spanish POS
 * downloads the invoice unless it is a simplified one -- the base
 * `canInvoice` guard is bypassed. Other POS keep the base answer
 * (`canInvoice`).
 */
export function shouldDownloadInvoice(input: ShouldDownloadInvoiceInput): boolean {
  if (input.isSpanish) {
    return !input.isSimplified;
  }
  return input.canInvoice;
}

export interface InvoicePrintOrder {
  readonly toInvoice: boolean;
  readonly isSimplified: boolean;
}

/**
 * `_getCreateOrderContext` (pos_store.js:5-16): a Spanish POS asks the server
 * not to generate the invoice PDF when no order requires printing an invoice,
 * i.e. every order is a simplified invoice that is not being invoiced. `every`
 * on an empty list is true in JS, so an empty batch also disables the PDF.
 */
export function shouldDisableInvoicePdf(
  isSpanish: boolean,
  orders: readonly InvoicePrintOrder[],
): boolean {
  return isSpanish && orders.every((order) => !order.toInvoice && order.isSimplified);
}

export interface SimplifiedInvoiceValidationInput {
  readonly isSpanish: boolean;
  /** `order.uiState.is_settling_account`. */
  readonly isSettlingAccount: boolean;
  readonly lineCount: number;
  /** `order.to_invoice` before the branch. */
  readonly toInvoice: boolean;
  /** `order.is_l10n_es_simplified_invoice` before the branch. */
  readonly isSimplifiedInvoice: boolean;
  /** `order.canBeSimplifiedInvoiced()`. */
  readonly canBeSimplifiedInvoiced: boolean;
  /** `pos.config.raw.l10n_es_simplified_invoice_journal_id` is set. */
  readonly hasSimplifiedInvoiceJournal: boolean;
  /** A payment line uses a `pay_later` payment method. */
  readonly hasPayLaterPayment: boolean;
  readonly hasPartner: boolean;
  /** `order.pricelist_id`. */
  readonly orderPricelistId: Id | null;
  /** `config.pricelist_id`. */
  readonly configPricelistId: Id | null;
  /** `order.fiscal_position_id`. */
  readonly orderFiscalPositionId: Id | null;
  /** `config.default_fiscal_position_id`. */
  readonly configDefaultFiscalPositionId: Id | null;
}

export interface SimplifiedInvoiceValidationPlan {
  /** The Spanish branch ran: `is_spanish && !skipAutomaticInvoicing()`. */
  readonly applies: boolean;
  /** Final `order.is_l10n_es_simplified_invoice`. */
  readonly isSimplifiedInvoice: boolean;
  /** Final `order.to_invoice`. */
  readonly toInvoice: boolean;
  /** The "amount too large" alert is shown and validation stops. */
  readonly amountTooLarge: boolean;
  /** `_askForCustomerIfRequired()` returned false and validation stops. */
  readonly needsCustomer: boolean;
  /** `order.setPartner(config.simplified_partner_id)` runs. */
  readonly assignSimplifiedPartner: boolean;
  /** Pricelist to restore after the partner change, or null. */
  readonly restorePricelistId: Id | null;
  /** Fiscal position to restore after the partner change, or null. */
  readonly restoreFiscalPositionId: Id | null;
}

/**
 * `askBeforeValidation` (order_payment_validation.js:21-62) and
 * `_askForCustomerIfRequired` (order_payment_validation.js:392-406), for one
 * order. The simplified flag is the rounded amount decision AND not already
 * invoiced; an over-limit order that is not invoiced is refused with an alert;
 * a simplified order forces `to_invoice` when the simplified journal exists,
 * may require a customer for pay-later payments, and otherwise temporarily
 * assigns the simplified partner while restoring a manually chosen pricelist
 * and fiscal position.
 *
 * When the branch does not run, the previous flag and `to_invoice` are
 * returned unchanged. `amountTooLarge` and `needsCustomer` mean the patched
 * method returns false before calling `super()`.
 */
export function simplifiedInvoiceValidationPlan(
  input: SimplifiedInvoiceValidationInput,
): SimplifiedInvoiceValidationPlan {
  const applies = input.isSpanish && !skipAutomaticInvoicing(input);
  let isSimplifiedInvoice = input.isSimplifiedInvoice;
  let toInvoice = input.toInvoice;
  let amountTooLarge = false;
  let needsCustomer = false;
  let assignSimplifiedPartner = false;
  let restorePricelistId: Id | null = null;
  let restoreFiscalPositionId: Id | null = null;

  if (applies) {
    isSimplifiedInvoice = input.canBeSimplifiedInvoiced && !input.toInvoice;
    if (!isSimplifiedInvoice && !input.toInvoice) {
      amountTooLarge = true;
    } else if (isSimplifiedInvoice) {
      toInvoice = input.hasSimplifiedInvoiceJournal;
      needsCustomer = input.hasPayLaterPayment && !input.hasPartner;
      if (!needsCustomer && !input.hasPartner && toInvoice) {
        assignSimplifiedPartner = true;
        restorePricelistId =
          input.configPricelistId !== input.orderPricelistId ? input.orderPricelistId : null;
        restoreFiscalPositionId =
          input.configDefaultFiscalPositionId !== input.orderFiscalPositionId
            ? input.orderFiscalPositionId
            : null;
      }
    }
  }

  return {
    applies,
    isSimplifiedInvoice,
    toInvoice,
    amountTooLarge,
    needsCustomer,
    assignSimplifiedPartner,
    restorePricelistId,
    restoreFiscalPositionId,
  };
}

// Threshold warnings of invoices and sale orders.
//
// Sources: odoo-old/addons/l10n_it_edi_doi/models/account_move.py:98-143,
// models/sale_order.py:79-111 and the message builder in
// models/declaration_of_intent.py:172-193 (pinned Odoo 20). The ORM computes
// these warnings field by field; the port takes their stored values as inputs.

import { buildThresholdWarningMessage } from './declaration';
import { saleOrderAmountNotYetInvoiced } from './sale-order';
import { getValidityWarnings } from './validity';

import { SALE_MOVE_TYPES } from './move';

import type { DoiCurrencyRef, DoiDeclarationRecord, DoiNamedRef } from './types';
import type { DoiSaleOrder, DoiSaleOrderLine } from './sale-order';

/** `'{}\n\n{}'.format(...).strip()` (account_move.py:143, sale_order.py:111). */
export function composeDoiWarning(
  validityWarnings: readonly string[],
  thresholdWarning: string,
): string {
  return `${validityWarnings.join('\n')}\n\n${thresholdWarning}`.trim();
}

/** One invoice line of a move whose warning is computed. */
export interface DoiWarningInvoiceLine {
  readonly quantity: number;
  readonly uom: string;
  readonly saleLines: readonly DoiWarningSaleLine[];
}

/** One sale line, with its order and unit of measure. */
export interface DoiWarningSaleLine extends DoiSaleOrderLine {
  readonly orderId: number;
  readonly uom: string;
}

/** What `_compute_l10n_it_edi_doi_warning` (account_move.py:98-143) reads. */
export interface MoveDoiWarningInput {
  readonly declaration: DoiDeclarationRecord | null;
  readonly move: {
    readonly state: string;
    readonly moveType: string;
    readonly date: string;
    readonly doiAmount: number;
    readonly directionSign: 1 | -1;
    readonly lines: readonly DoiWarningInvoiceLine[];
  };
  readonly orders: readonly DoiSaleOrder[];
  /** `declaration.company_id.l10n_it_edi_doi_tax_id.ids`. */
  readonly declarationTaxIds: readonly number[];
  readonly company: DoiNamedRef | null;
  readonly commercialPartner: DoiNamedRef | null;
  readonly currency: DoiCurrencyRef | null;
  /** `invoice_line.product_uom_id._compute_quantity(quantity, sale_line.product_uom_id)`. */
  readonly convertQuantity: (quantity: number, fromUom: string, toUom: string) => number;
  readonly formatAmount: (amount: number) => string;
}

/**
 * `_compute_l10n_it_edi_doi_warning` (account_move.py:98-143): nothing unless
 * the move is a non-cancelled sale document with a declaration. For a move that
 * is not posted, the amounts are first replayed as posting would change them:
 * the move amount increases `invoiced`, and the quantities it invoices are
 * removed from the linked sale orders' not-yet-invoiced amount.
 */
export function moveDoiWarning(input: MoveDoiWarningInput): string {
  const { declaration } = input;
  if (
    !declaration ||
    !SALE_MOVE_TYPES.includes(input.move.moveType) ||
    input.move.state === 'cancel'
  ) {
    return '';
  }

  let declarationInvoiced = declaration.invoiced;
  let declarationNotYetInvoiced = declaration.notYetInvoiced;
  if (input.move.state !== 'posted') {
    // Exactly the 'posted' invoices are included in declaration.invoiced.
    declarationInvoiced += input.move.doiAmount;
    const additionalInvoicedQty = new Map<number, number>();
    const ordersById = new Map(input.orders.map((order) => [order.id, order]));
    const linkedOrders = new Map<number, DoiSaleOrder>();
    for (const line of input.move.lines) {
      for (const saleLine of line.saleLines) {
        const order = ordersById.get(saleLine.orderId);
        if (order && order.declarationId === declaration.id) {
          linkedOrders.set(order.id, order);
        }
        const qtyInvoiced =
          input.convertQuantity(line.quantity, line.uom, saleLine.uom) * -input.move.directionSign;
        if (saleLine.id !== null) {
          additionalInvoicedQty.set(
            saleLine.id,
            (additionalInvoicedQty.get(saleLine.id) ?? 0) + qtyInvoiced,
          );
        }
      }
    }
    const additional = Object.fromEntries(additionalInvoicedQty);
    for (const order of linkedOrders.values()) {
      const notYetInvoiced = order.notYetInvoiced;
      const afterPosting = saleOrderAmountNotYetInvoiced({
        declaration,
        orders: [order],
        declarationTaxIds: input.declarationTaxIds,
        additionalInvoicedQty: additional,
      });
      declarationNotYetInvoiced -= notYetInvoiced - afterPosting;
    }
  }

  const validityWarnings = getValidityWarnings({
    declaration,
    company: input.company,
    partner: input.commercialPartner,
    currency: input.currency,
    date: input.move.date,
    invoicedAmount: declarationInvoiced,
  });
  const thresholdWarning = buildThresholdWarningMessage({
    displayName: declaration.displayName,
    threshold: declaration.threshold,
    invoiced: declarationInvoiced,
    notYetInvoiced: declarationNotYetInvoiced,
    rounding: declaration.currency.rounding,
    formatAmount: input.formatAmount,
  });
  return composeDoiWarning(validityWarnings, thresholdWarning);
}

/** What `_compute_l10n_it_edi_doi_warning` (sale_order.py:79-111) reads. */
export interface SaleOrderDoiWarningInput {
  readonly declaration: DoiDeclarationRecord | null;
  readonly order: {
    readonly state: string;
    readonly date: string;
    readonly notYetInvoiced: number;
    /** `order._origin.l10n_it_edi_doi_not_yet_invoiced`. */
    readonly originNotYetInvoiced: number;
  };
  readonly company: DoiNamedRef | null;
  readonly commercialPartner: DoiNamedRef | null;
  readonly currency: DoiCurrencyRef | null;
  readonly formatAmount: (amount: number) => string;
}

/**
 * `_compute_l10n_it_edi_doi_warning` (sale_order.py:79-111): for a
 * non-cancelled order with a declaration, replace the stored contribution of
 * this order (only confirmed orders are stored) by its current amount before
 * building the message.
 */
export function saleOrderDoiWarning(input: SaleOrderDoiWarningInput): string {
  const { declaration } = input;
  if (!declaration || input.order.state === 'cancel') {
    return '';
  }

  let declarationNotYetInvoiced = declaration.notYetInvoiced;
  if (input.order.state === 'sale') {
    declarationNotYetInvoiced -= input.order.originNotYetInvoiced;
  }
  declarationNotYetInvoiced += input.order.notYetInvoiced;

  const validityWarnings = getValidityWarnings({
    declaration,
    company: input.company,
    partner: input.commercialPartner,
    currency: input.currency,
    date: input.order.date,
    salesOrder: true,
  });
  const thresholdWarning = buildThresholdWarningMessage({
    displayName: declaration.displayName,
    threshold: declaration.threshold,
    invoiced: declaration.invoiced,
    notYetInvoiced: declarationNotYetInvoiced,
    rounding: declaration.currency.rounding,
    formatAmount: input.formatAmount,
  });
  return composeDoiWarning(validityWarnings, thresholdWarning);
}

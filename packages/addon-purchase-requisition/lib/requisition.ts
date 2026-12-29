// Pure ports of purchase.requisition decisions
// (odoo-old/addons/purchase_requisition/models/purchase_requisition.py:47-160).
// The functions take plain values: recordsets, ir.sequence calls and DML stay
// with the caller. Dates are ISO strings ('YYYY-MM-DD'); Odoo Date fields
// compare as strings in that format.

import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionLineDisplayType, RequisitionState, RequisitionType } from './selections';

export const BLANKET_ORDER_SEQUENCE_CODE = 'purchase.requisition.blanket.order';
export const PURCHASE_TEMPLATE_SEQUENCE_CODE = 'purchase.requisition.purchase.template';

export const REQUISITION_DATE_ERROR =
  'End date cannot be earlier than start date. Please check dates for agreements: ';

export const BLANKET_ORDER_MISSING_PRICE_ERROR =
  'You cannot confirm a blanket order with lines missing a price.';
export const BLANKET_ORDER_MISSING_QUANTITY_ERROR =
  'You cannot confirm a blanket order with lines missing a quantity.';

export const REQUISITION_NOT_DRAFT_RENAME_ERROR =
  'You cannot change the Agreement Type or Company of a not draft purchase agreement.';

export const REQUISITION_DELETE_ERROR = 'You can only delete draft or cancelled requisitions.';

export const REQUISITION_CLOSE_ERROR =
  'To close this purchase requisition, cancel related Requests for Quotation.\n\n' +
  'Imagine the mess if someone confirms these duplicates: double the order, double the trouble :)';

/** purchase.order states that block closing an agreement (action_done). */
export const OPEN_PURCHASE_ORDER_STATES = ['draft', 'sent', 'to approve'] as const;

/** create: the sequence code of the agreement type (:86-95). */
export function selectRequisitionSequenceCode(requisitionType: RequisitionType): string {
  return requisitionType === 'blanket_order'
    ? BLANKET_ORDER_SEQUENCE_CODE
    : PURCHASE_TEMPLATE_SEQUENCE_CODE;
}

export interface RequisitionCurrencyInput {
  /** vendor_id.property_purchase_currency_id. */
  readonly vendorPurchaseCurrency: OpaqueId | null;
  /** company_id.currency_id. */
  readonly companyCurrency: OpaqueId;
}

/** _compute_currency_id: the vendor purchase currency, else the company currency (:64-70). */
export function computeRequisitionCurrencyId(input: RequisitionCurrencyInput): OpaqueId {
  return input.vendorPurchaseCurrency ?? input.companyCurrency;
}

/** _compute_orders_number: the number of linked purchase orders (:72-75). */
export function computeRequisitionOrderCount(purchaseOrderIds: readonly OpaqueId[]): number {
  return purchaseOrderIds.length;
}

/** A requisition as _check_dates reads it (:77-83). */
export interface RequisitionDates {
  readonly name: string;
  readonly dateStart: string | null;
  readonly dateEnd: string | null;
}

/**
 * _check_dates: the ValidationError message listing the agreements whose end
 * date is before their start date, or null when every pair is valid. A missing
 * start or end date is valid.
 */
export function validateRequisitionDates(requisitions: readonly RequisitionDates[]): string | null {
  const invalidNames = requisitions
    .filter((r) => r.dateEnd != null && r.dateStart != null && r.dateEnd < r.dateStart)
    .map((r) => r.name);
  return invalidNames.length ? REQUISITION_DATE_ERROR + invalidNames.join(', ') : null;
}

export interface RequisitionRenameInput {
  readonly requisitionType: RequisitionType;
  readonly companyId: OpaqueId;
  readonly state: RequisitionState;
  readonly changes: {
    readonly requisitionType?: RequisitionType;
    readonly companyId?: OpaqueId;
  };
}

export interface RequisitionRenamePlan {
  /** The agreement differs from the written values (requisitions_to_rename, :99-103). */
  readonly shouldRename: boolean;
  /** Set when the write raises for a non-draft agreement (:105-106). */
  readonly error: typeof REQUISITION_NOT_DRAFT_RENAME_ERROR | null;
  /** A purchase template clears date_start and date_end (:107-108). */
  readonly resetDates: boolean;
  /** The ir.sequence code for the new name (:109-110). */
  readonly sequenceCode: string | null;
}

/**
 * write: plan the rename after a type or company change. `state` is the
 * agreement state after the write.
 */
export function planRequisitionRename(input: RequisitionRenameInput): RequisitionRenamePlan {
  const requisitionType = input.changes.requisitionType ?? input.requisitionType;
  const companyId = input.changes.companyId ?? input.companyId;
  const shouldRename = requisitionType !== input.requisitionType || companyId !== input.companyId;
  if (!shouldRename) {
    return { shouldRename: false, error: null, resetDates: false, sequenceCode: null };
  }
  if (input.state !== 'draft') {
    return {
      shouldRename: true,
      error: REQUISITION_NOT_DRAFT_RENAME_ERROR,
      resetDates: false,
      sequenceCode: null,
    };
  }
  return {
    shouldRename: true,
    error: null,
    resetDates: requisitionType === 'purchase_template',
    sequenceCode: selectRequisitionSequenceCode(requisitionType),
  };
}

/** _unlink_if_draft_or_cancel: only draft and cancelled agreements are deletable (:157-160). */
export function isRequisitionDeletable(state: RequisitionState): boolean {
  return state === 'draft' || state === 'cancel';
}

/** A line as action_confirm reads it (:129-139). */
export interface RequisitionConfirmLine {
  readonly displayType: RequisitionLineDisplayType | null;
  readonly priceUnit: number;
  readonly productQty: number;
}

export type BlanketOrderConfirmationIssue =
  | { readonly kind: 'missing_price'; readonly lineIndex: number }
  | { readonly kind: 'missing_quantity'; readonly lineIndex: number };

/**
 * action_confirm: the first UserError of a blanket order confirmation, or
 * null. Product lines need a positive price then a positive quantity.
 */
export function validateBlanketOrderConfirmation(
  requisitionType: RequisitionType,
  lines: readonly RequisitionConfirmLine[],
): BlanketOrderConfirmationIssue | null {
  if (requisitionType !== 'blanket_order') return null;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    if (line.displayType) continue;
    if (line.priceUnit <= 0) return { kind: 'missing_price', lineIndex };
    if (line.productQty <= 0) return { kind: 'missing_quantity', lineIndex };
  }
  return null;
}

export interface PurchaseOrderState {
  readonly id: OpaqueId;
  readonly state: string;
}

/** action_cancel: only draft quotations are cancelled with the agreement (:118-127). */
export function filterCancellablePurchaseOrders<T extends PurchaseOrderState>(
  orders: readonly T[],
): readonly T[] {
  return orders.filter((order) => order.state === 'draft');
}

/** action_done: the purchase orders that block closing the agreement (:145-155). */
export function findBlockingPurchaseOrders<T extends PurchaseOrderState>(
  orders: readonly T[],
): readonly T[] {
  return orders.filter((order) =>
    (OPEN_PURCHASE_ORDER_STATES as readonly string[]).includes(order.state),
  );
}

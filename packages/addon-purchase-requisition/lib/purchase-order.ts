// Pure ports of purchase.order bridges
// (odoo-old/addons/purchase_requisition/models/purchase.py:7-101).
//
// The onchange's ORM reads and assignments stay with the caller: the partner,
// fiscal position, payment term, company and currency records are resolved
// outside. The tax mapping is addon-purchase's computePurchaseLineTaxIds (its
// _compute_tax_id port over pkg-tax mapTax), and the line values come from
// ./requisition-line.

import { computePurchaseLineTaxIds } from '@odoo/addon-purchase';

import type { FiscalPositionInput, MappedTaxInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionLineDisplayType, RequisitionType } from './selections';
import type { RequisitionOrderLineValues } from './requisition-line';
import { prepareRequisitionPurchaseOrderLine } from './requisition-line';

const DATE_LENGTH = 10;

// fields.Datetime.to_datetime: a Date is midnight, a datetime keeps its time.
function toDateTime(value: string): string {
  const normalized = value.replace('T', ' ');
  return normalized.length === DATE_LENGTH ? `${normalized} 00:00:00` : normalized;
}

/**
 * _onchange_requisition_id: append the agreement name to the purchase origin
 * as a ', '-separated segment, once (:44-53).
 */
export function appendRequisitionOrigin(
  origin: string | null,
  requisitionName: string | null,
): string | null {
  const hasOrigin = origin != null && origin !== '';
  if (!hasOrigin) return requisitionName;
  if (requisitionName != null && !origin.split(', ').includes(requisitionName)) {
    return `${origin}, ${requisitionName}`;
  }
  return origin;
}

/**
 * _onchange_requisition_id: the order date is now, or the agreement start
 * date when it is later (:54-57). Datetimes are ISO strings.
 */
export function computeRequisitionPurchaseDateOrder(now: string, dateStart: string | null): string {
  if (!dateStart) return now;
  const start = toDateTime(dateStart);
  return start > now ? start : now;
}

/** _onchange_requisition_id: existing lines are kept unless the order is draft (:60-62). */
export function shouldCreateRequisitionPurchaseOrderLines(orderState: string): boolean {
  return orderState === 'draft';
}

/** _onchange_requisition_id: the product name in the partner language and its purchase description (:65-69). */
export function computeRequisitionProductName(input: {
  readonly productDisplayName: string;
  readonly productDescriptionPurchase?: string | null;
}): string {
  return input.productDescriptionPurchase
    ? `${input.productDisplayName}\n${input.productDescriptionPurchase}`
    : input.productDisplayName;
}

/** _onchange_requisition_id: a blanket order copies no quantity, a purchase template copies it (:71). */
export function computeRequisitionPurchaseLineProductQty(
  requisitionType: RequisitionType,
  lineProductQty: number,
): number {
  return requisitionType === 'purchase_template' ? lineProductQty : 0;
}

/** _prepare_grouped_data: the agreement is an extra match field (:98-101). */
export function appendRequisitionGroupedMatchField<T>(
  matchFields: readonly T[],
  requisitionId: OpaqueId | null,
): readonly (T | OpaqueId | null)[] {
  return [...matchFields, requisitionId];
}

export interface RequisitionPurchaseOrderLineSource {
  readonly displayType: RequisitionLineDisplayType | null;
  /** purchase.requisition.line.name, used by a display line. */
  readonly lineName: string | null;
  /** The product display name in the partner language, used by a product line. */
  readonly productDisplayName: string | null;
  readonly productDescriptionPurchase?: string | null;
  readonly productDescriptionVariants?: string | null;
  readonly sequence: number;
  readonly productId: OpaqueId | null;
  readonly uomId: OpaqueId | null;
  readonly productQty: number;
  readonly priceUnit: number;
  /** product.supplier_taxes_id filtered by the agreement company. */
  readonly supplierTaxIds: readonly OpaqueId[];
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
}

export interface RequisitionPurchaseOrderLinesInput {
  readonly requisitionType: RequisitionType;
  readonly orderState: string;
  readonly dateStart: string | null;
  readonly now: string;
  readonly lines: readonly RequisitionPurchaseOrderLineSource[];
  readonly fiscalPosition?: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null;
  readonly taxes?: readonly MappedTaxInput[];
}

/**
 * _onchange_requisition_id: the purchase order line values, in order, for a
 * draft order. Display lines keep the agreement line name; product lines get
 * the partner-language name and purchase description, the agreement quantity
 * for a purchase template, the line price, the fiscal-position mapped taxes
 * and a planned date not before the agreement start. The caller wraps each in
 * a (0, 0, values) command and assigns them to order_line (:58-73).
 */
export function planRequisitionPurchaseOrderLines(
  input: RequisitionPurchaseOrderLinesInput,
): readonly RequisitionOrderLineValues[] {
  if (!shouldCreateRequisitionPurchaseOrderLines(input.orderState)) return [];
  const datePlanned = computeRequisitionPurchaseDateOrder(input.now, input.dateStart);
  return input.lines.map((line) => {
    if (line.displayType) {
      return prepareRequisitionPurchaseOrderLine({
        kind: 'display',
        displayType: line.displayType,
        name: line.lineName,
        sequence: line.sequence,
      });
    }
    return prepareRequisitionPurchaseOrderLine({
      kind: 'product',
      name: computeRequisitionProductName({
        productDisplayName: line.productDisplayName ?? '',
        productDescriptionPurchase: line.productDescriptionPurchase,
      }),
      productId: line.productId,
      uomId: line.uomId,
      productQty: computeRequisitionPurchaseLineProductQty(input.requisitionType, line.productQty),
      priceUnit: line.priceUnit,
      taxIds: computePurchaseLineTaxIds({
        productTaxIds: line.supplierTaxIds,
        fiscalPosition: input.fiscalPosition,
        taxes: input.taxes,
      }),
      datePlanned,
      analyticDistribution: line.analyticDistribution,
      sequence: line.sequence,
      productDescriptionVariants: line.productDescriptionVariants,
    });
  });
}

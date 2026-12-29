// Pure ports of purchase.requisition.line behavior
// (odoo-old/addons/purchase_requisition/models/purchase_requisition.py:163-388).
// Recordsets, creates/writes and unlinks stay with the caller; these
// functions decide and prepare plain values.

import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionLineDisplayType, RequisitionState, RequisitionType } from './selections';

export const SECTION_LINE_WITH_PRODUCT_ERROR = 'A section or note line cannot have a product.';
export const PRODUCT_REQUIRED_ON_LINE_ERROR = 'A product is required on purchase agreement lines.';
export const LINE_TYPE_CHANGE_ERROR =
  'You cannot change the type of a purchase agreement line. Instead you should delete the current line and create a new line of the proper type.';
export const BLANKET_ORDER_NON_POSITIVE_PRICE_ERROR =
  'You cannot have a negative or unit price of 0 for an already confirmed blanket order.';

export type RequisitionLineTypeError = 'section_with_product' | 'product_required';

/** _check_line_type: a section or note has no product, a product line needs one (:198-204). */
export function validateRequisitionLineType(input: {
  readonly displayType: RequisitionLineDisplayType | null;
  readonly productId: OpaqueId | null;
}): RequisitionLineTypeError | null {
  if (input.displayType && input.productId) return 'section_with_product';
  if (!input.displayType && !input.productId) return 'product_required';
  return null;
}

/** The English ValidationError message of a line type error. */
export function getRequisitionLineTypeErrorMessage(error: RequisitionLineTypeError): string {
  return error === 'section_with_product'
    ? SECTION_LINE_WITH_PRODUCT_ERROR
    : PRODUCT_REQUIRED_ON_LINE_ERROR;
}

/** _compute_price_subtotal: a section or note is zero, otherwise quantity times price (:206-209). */
export function computeRequisitionLinePriceSubtotal(
  displayType: RequisitionLineDisplayType | null,
  productQty: number,
  priceUnit: number,
): number {
  return displayType ? 0 : productQty * priceUnit;
}

export interface RequisitionParentLine {
  readonly id: OpaqueId;
  readonly requisitionId: OpaqueId | null;
  readonly displayType: RequisitionLineDisplayType | null;
  readonly sequence: number;
}

/**
 * _compute_parent_id: the section or subsection each line belongs to
 * (:211-230). Lines are grouped by agreement and walked in stable sequence
 * order: a section resets the subsection, a subsection belongs to the last
 * section, and any other line belongs to the last subsection or section.
 * Odoo assigns only the lines in `self`; per line the result is the same when
 * every line of the agreement is assigned.
 */
export function computeRequisitionLineParentIds(
  lines: readonly RequisitionParentLine[],
): ReadonlyMap<OpaqueId, OpaqueId | null> {
  const parents = new Map<OpaqueId, OpaqueId | null>();
  const byRequisition = new Map<OpaqueId | null, RequisitionParentLine[]>();
  for (const line of lines) {
    const group = byRequisition.get(line.requisitionId);
    if (group) group.push(line);
    else byRequisition.set(line.requisitionId, [line]);
  }
  for (const [requisitionId, group] of byRequisition) {
    if (requisitionId == null) {
      for (const line of group) parents.set(line.id, null);
      continue;
    }
    let lastSection: OpaqueId | null = null;
    let lastSubsection: OpaqueId | null = null;
    const sorted = [...group].sort((left, right) => left.sequence - right.sequence);
    for (const line of sorted) {
      if (line.displayType === 'line_section') {
        lastSection = line.id;
        parents.set(line.id, null);
        lastSubsection = null;
      } else if (line.displayType === 'line_subsection') {
        parents.set(line.id, lastSection);
        lastSubsection = line.id;
      } else {
        parents.set(line.id, lastSubsection ?? lastSection);
      }
    }
  }
  return parents;
}

export interface RequisitionSectionRef {
  readonly id: OpaqueId;
  readonly displayType: RequisitionLineDisplayType | null;
  readonly parentId: OpaqueId | null;
}

export interface RequisitionSectionChild {
  readonly parentId: OpaqueId | null;
  readonly parent: RequisitionSectionRef | null;
}

/** _is_line_in_section: a direct child, or a subsection child of a section (:353-363). */
export function isRequisitionLineInSection(
  section: RequisitionSectionRef,
  line: RequisitionSectionChild,
): boolean {
  if (line.parentId === section.id) return true;
  return (
    section.displayType === 'line_section' &&
    line.parentId != null &&
    line.parent?.displayType === 'line_subsection' &&
    line.parent.parentId === section.id
  );
}

/** _get_section_lines: the agreement lines that belong to the section (:349-351). */
export function getRequisitionSectionLines<T extends RequisitionSectionChild>(
  section: RequisitionSectionRef,
  lines: readonly T[],
): readonly T[] {
  return lines.filter((line) => isRequisitionLineInSection(section, line));
}

/** _get_section_totals: the sum of one field over the section lines (:343-347). */
export function computeRequisitionSectionTotals<T extends RequisitionSectionChild>(
  section: RequisitionSectionRef,
  lines: readonly T[],
  totalsField: (line: T) => number,
): number {
  return getRequisitionSectionLines(section, lines).reduce(
    (total, line) => total + totalsField(line),
    0,
  );
}

export interface RequisitionDisplayLineValues {
  readonly productId: null;
  readonly productQty: 0;
  readonly uomId: null;
  readonly priceUnit: 0;
}

/** _get_display_line_vals: the values a section or note line forces (:314-321). */
export function getRequisitionDisplayLineValues(): RequisitionDisplayLineValues {
  return { productId: null, productQty: 0, uomId: null, priceUnit: 0 };
}

/** write: the type of an agreement line is immutable (:290-293). */
export function canChangeRequisitionLineType(
  currentDisplayType: RequisitionLineDisplayType | null,
  nextDisplayType: RequisitionLineDisplayType | null,
): boolean {
  return currentDisplayType === nextDisplayType;
}

/**
 * create/write: a product line of a confirmed blanket order needs a positive
 * price (:279-282, :304-308).
 */
export function isBlanketOrderLinePriceValid(input: {
  readonly requisitionType: RequisitionType;
  readonly requisitionState: RequisitionState;
  readonly priceUnit: number;
}): boolean {
  if (input.requisitionType !== 'blanket_order') return true;
  if (
    input.requisitionState === 'draft' ||
    input.requisitionState === 'cancel' ||
    input.requisitionState === 'done'
  ) {
    return true;
  }
  return input.priceUnit > 0;
}

/** _create_supplier_info: only a product line of a blanket order with a vendor (:328-341). */
export function shouldCreateSupplierInfo(input: {
  readonly displayType: RequisitionLineDisplayType | null;
  readonly requisitionType: RequisitionType;
  readonly vendorId: OpaqueId | null;
}): boolean {
  return !input.displayType && input.requisitionType === 'blanket_order' && input.vendorId != null;
}

/** unlink: supplier infos are removed unless the agreement is draft, cancelled or done (:323-326). */
export function shouldUnlinkRequisitionSupplierInfo(state: RequisitionState): boolean {
  return state !== 'draft' && state !== 'cancel' && state !== 'done';
}

export interface RequisitionDisplayOrderLineInput {
  readonly kind: 'display';
  readonly displayType: RequisitionLineDisplayType;
  readonly name: string | null;
  readonly sequence: number;
}

export interface RequisitionProductOrderLineInput {
  readonly kind: 'product';
  readonly name: string;
  readonly productId: OpaqueId | null;
  readonly uomId: OpaqueId | null;
  readonly productQty: number;
  readonly priceUnit: number;
  readonly taxIds: readonly OpaqueId[];
  readonly datePlanned: string;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly sequence: number;
  readonly productDescriptionVariants?: string | null;
}

export type RequisitionOrderLineInput =
  | RequisitionDisplayOrderLineInput
  | RequisitionProductOrderLineInput;

export interface RequisitionDisplayOrderLineValues {
  readonly kind: 'display';
  readonly displayType: RequisitionLineDisplayType;
  readonly name: string | null;
  readonly sequence: number;
}

export interface RequisitionProductOrderLineValues {
  readonly kind: 'product';
  readonly name: string;
  readonly productId: OpaqueId | null;
  readonly uomId: OpaqueId | null;
  readonly productQty: number;
  readonly priceUnit: number;
  readonly taxIds: readonly OpaqueId[];
  readonly datePlanned: string;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly sequence: number;
}

export type RequisitionOrderLineValues =
  | RequisitionDisplayOrderLineValues
  | RequisitionProductOrderLineValues;

/**
 * _prepare_purchase_order_line: the purchase order line values of one
 * agreement line (:365-388). A display line keeps its type, name and
 * sequence; a product line appends the variant description to the name. The
 * (0, 0, values) command and the tax_ids (6, 0, ids) command are the caller's.
 */
export function prepareRequisitionPurchaseOrderLine(
  input: RequisitionOrderLineInput,
): RequisitionOrderLineValues {
  if (input.kind === 'display') {
    return {
      kind: 'display',
      displayType: input.displayType,
      name: input.name,
      sequence: input.sequence,
    };
  }
  const name = input.productDescriptionVariants
    ? `${input.name}\n${input.productDescriptionVariants}`
    : input.name;
  return {
    kind: 'product',
    name,
    productId: input.productId,
    uomId: input.uomId,
    productQty: input.productQty,
    priceUnit: input.priceUnit,
    taxIds: input.taxIds,
    datePlanned: input.datePlanned,
    analyticDistribution: input.analyticDistribution,
    sequence: input.sequence,
  };
}

// Pure project.task decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/project_task.py
//   _group_expand_sales_order        :61-74
//   _compute_sale_order_id          :76-98
//   _compute_partner_id             :100-104
//   _inverse_partner_id             :122-132
//   _compute_sale_line              :134-151
//   _compute_display_sale_order_button :153-163
//   _check_sale_line_type           :165-173
//   _rating_get_partner             :209-211
//   _compute_task_to_invoice        :213-219
//   _onchange_partner_id            :233-236
//   _get_projects_to_make_billable_domain :238-246
//   _get_template_default_context_whitelist :248-253
// Searches, access errors and writes stay in the caller.

/** A candidate sale order with the partner data the consistency check reads. */
export interface SaleOrderPartnerRef {
  readonly id: bigint;
  readonly partnerId: bigint | null;
  /** `(partner_id | partner_invoice_id | partner_shipping_id).commercial_partner_id`. */
  readonly consistentCommercialPartnerIds: readonly bigint[];
}

/** `_compute_sale_order_id` inputs (:76-98). */
export interface TaskSaleOrderInput {
  readonly allowBillable: boolean;
  readonly saleLineId: bigint | null;
  readonly saleLineOrderId: bigint | null;
  readonly projectSaleOrderId: bigint | null;
  readonly projectReinvoicedSaleOrderId: bigint | null;
  readonly currentSaleOrderId: bigint | null;
  readonly partnerId: bigint | null;
  /** The candidate orders by id, for the order selected by the chain. */
  readonly saleOrdersById: ReadonlyMap<bigint, SaleOrderPartnerRef>;
}

export interface TaskSaleOrderValues {
  readonly saleOrderId: bigint | null;
  readonly partnerId: bigint | null;
}

/**
 * `_compute_sale_order_id` (:76-98): the first order of the sale line, the
 * project, its reinvoiced order or the current value; a missing task partner
 * takes the order's partner, and the order is kept only when the task partner's
 * commercial entity matches one of the order's partners.
 */
export function computeTaskSaleOrderId(input: TaskSaleOrderInput): TaskSaleOrderValues {
  if (!input.allowBillable || input.saleLineId === null) {
    return { saleOrderId: null, partnerId: input.partnerId };
  }
  const selectedOrderId =
    input.saleLineOrderId ??
    input.projectSaleOrderId ??
    input.projectReinvoicedSaleOrderId ??
    input.currentSaleOrderId;
  const saleOrder =
    selectedOrderId !== null ? (input.saleOrdersById.get(selectedOrderId) ?? null) : null;
  let partnerId = input.partnerId;
  if (saleOrder && partnerId === null) {
    partnerId = saleOrder.partnerId;
  }
  if (
    saleOrder &&
    partnerId !== null &&
    saleOrder.consistentCommercialPartnerIds.includes(partnerId)
  ) {
    return { saleOrderId: saleOrder.id, partnerId };
  }
  return { saleOrderId: null, partnerId };
}

/**
 * `_compute_partner_id` (:100-104): only billable tasks (or new subtasks of a
 * billable parent) keep their partner; the others are cleared before the
 * standard compute runs.
 */
export function shouldKeepTaskPartner(input: {
  readonly allowBillable: boolean;
  readonly isNew: boolean;
  readonly parentAllowBillable: boolean;
}): boolean {
  return input.allowBillable || (input.isNew && input.parentAllowBillable);
}

/** `_compute_sale_line` inputs (:134-151). */
export interface TaskSaleLineInput {
  readonly allowBillable: boolean;
  readonly parentAllowBillable: boolean;
  readonly saleLineId: bigint | null;
  readonly parentSaleLineId: bigint | null;
  readonly parentPartnerCommercialId: bigint | null;
  readonly partnerCommercialId: bigint | null;
  readonly milestoneSaleLineId: bigint | null;
  readonly projectSaleLineId: bigint | null;
  readonly projectPartnerCommercialId: bigint | null;
}

/**
 * `_compute_sale_line` (:134-151): unset on non-billable tasks; otherwise an
 * empty line takes the parent's line (same commercial partner first), then the
 * milestone's, then the project's (same commercial partner).
 */
export function computeTaskSaleLine(input: TaskSaleLineInput): bigint | null {
  if (!input.allowBillable && !input.parentAllowBillable) {
    return null;
  }
  if (input.saleLineId !== null) {
    return input.saleLineId;
  }
  if (
    input.parentSaleLineId !== null &&
    input.parentPartnerCommercialId === input.partnerCommercialId
  ) {
    return input.parentSaleLineId;
  }
  if (input.milestoneSaleLineId !== null) {
    return input.milestoneSaleLineId;
  }
  if (
    input.projectSaleLineId !== null &&
    input.projectPartnerCommercialId === input.partnerCommercialId
  ) {
    return input.projectSaleLineId;
  }
  return null;
}

export interface InversePartnerInput {
  readonly saleOrderId: bigint | null;
  readonly partnerCommercialId: bigint | null;
  readonly consistentCommercialPartnerIds: readonly bigint[];
  readonly saleLineId: bigint | null;
}

/**
 * `_inverse_partner_id` (:122-132): changing the customer to one outside the
 * order's partners unlinks both the order and the sale line.
 */
export function inverseTaskPartnerId(input: InversePartnerInput): {
  readonly saleOrderId: bigint | null;
  readonly saleLineId: bigint | null;
} {
  if (
    input.saleOrderId !== null &&
    (input.partnerCommercialId === null ||
      !input.consistentCommercialPartnerIds.includes(input.partnerCommercialId))
  ) {
    return { saleOrderId: null, saleLineId: null };
  }
  return { saleOrderId: input.saleOrderId, saleLineId: input.saleLineId };
}

export interface SaleLineTypeCheckInput {
  readonly hasSaleLine: boolean;
  readonly isService: boolean;
  readonly isExpense: boolean;
  readonly orderName: string;
  readonly productDisplayName: string;
}

export interface SaleLineTypeError {
  readonly code: 'reinvoiced_expense';
  readonly orderName: string;
  readonly productDisplayName: string;
}

/** `_check_sale_line_type` (:165-173): a re-invoiced expense cannot be linked. */
export function checkSaleLineType(input: SaleLineTypeCheckInput): SaleLineTypeError | null {
  if (input.hasSaleLine && (!input.isService || input.isExpense)) {
    return {
      code: 'reinvoiced_expense',
      orderName: input.orderName,
      productDisplayName: input.productDisplayName,
    };
  }
  return null;
}

/** `_compute_display_sale_order_button` (:153-163): an accessible order. */
export function computeDisplaySaleOrderButton(input: {
  readonly saleOrderId: bigint | null;
  readonly accessibleSaleOrderIds: readonly bigint[];
}): boolean {
  return input.saleOrderId !== null && input.accessibleSaleOrderIds.includes(input.saleOrderId);
}

/** `_rating_get_partner` (:209-211): the task partner, then the order partner. */
export function getTaskRatingPartner(
  partnerId: bigint | null,
  saleLineOrderPartnerId: bigint | null,
  fallbackPartnerId: bigint | null,
): bigint | null {
  return partnerId ?? saleLineOrderPartnerId ?? fallbackPartnerId;
}

/** `_compute_task_to_invoice` (:213-219): an order not in no/invoiced. */
export function computeTaskToInvoice(saleOrderInvoiceStatus: string | null): boolean {
  return (
    saleOrderInvoiceStatus !== null &&
    saleOrderInvoiceStatus !== 'no' &&
    saleOrderInvoiceStatus !== 'invoiced'
  );
}

/** `_onchange_partner_id` (:233-236): an empty partner takes the line's. */
export function onchangeTaskPartnerId(
  partnerId: bigint | null,
  saleLineOrderPartnerId: bigint | null,
): bigint | null {
  return partnerId ?? saleLineOrderPartnerId;
}

/** `_get_projects_to_make_billable_domain` (:238-246) per task row. */
export function isTaskProjectToMakeBillable(input: {
  readonly partnerId: bigint | null;
  readonly allowBillable: boolean;
  readonly projectId: bigint | null;
}): boolean {
  return input.partnerId !== null && !input.allowBillable && input.projectId !== null;
}

/** `_get_template_default_context_whitelist` (:248-253). */
export function getTaskTemplateDefaultContextWhitelist(base: readonly string[]): string[] {
  return [...base, 'sale_line_id', 'from_sale_order_action'];
}

/** `_group_expand_sales_order` (:61-74): the orders to show as gantt groups. */
export function planGroupExpandSalesOrders(input: {
  readonly hasGanttContext: boolean;
  readonly domainHasSaleOrderField: boolean;
  readonly searchedOrderIds: readonly bigint[];
  readonly currentSaleOrderIds: readonly bigint[];
}): readonly bigint[] {
  if (!input.hasGanttContext || !input.domainHasSaleOrderField) {
    return input.currentSaleOrderIds;
  }
  return input.searchedOrderIds.length > 0 ? input.searchedOrderIds : input.currentSaleOrderIds;
}

/** `TASK_PORTAL_READABLE_FIELDS` (:45-47). */
export function getTaskPortalReadableFields(base: ReadonlySet<string>): Set<string> {
  return new Set([
    ...base,
    'allow_billable',
    'sale_order_id',
    'sale_line_id',
    'display_sale_order_button',
    'sale_order_state',
  ]);
}

// Pure project.project decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/project_project.py
//   default_get                        :54-66
//   _map_tasks_default_values          :68-72
//   _onchange_partner_id               :74-77
//   _compute_partner_id                :79-84
//   _compute_sale_line_id              :86-93
//   _get_projects_for_invoice_status   :111-133
//   _compute_sale_order_count          :146-164
//   _compute_invoice_count             :166-174
//   _compute_display_sales_stat_buttons :176-179
//   _compute_real_cost                 :181-195
//   check_allow_billable_projects       :208-212
//   _onchange_reinvoiced_sale_order_id  :226-232
//   _onchange_sale_line_id             :234-237
//   _get_hide_partner                  :461-462
//   _get_template_to_project_confirmation_callbacks :528-532
//   _get_template_default_context_whitelist          :541-546
// Searches, SQL and writes stay in the caller.

/** `default_get` (:54-66): the project opened from an order in draft, sent or sale. */
export interface ProjectDefaultValues {
  readonly reinvoicedSaleOrderId: bigint;
  readonly saleLineId: bigint | null;
}

export function getProjectDefaultGetValues(
  orderState: string | null,
  orderId: bigint | null,
  firstServiceLineId: bigint | null,
): ProjectDefaultValues | null {
  if (orderId === null || !['draft', 'sent', 'sale'].includes(orderState ?? '')) {
    return null;
  }
  return { reinvoicedSaleOrderId: orderId, saleLineId: firstServiceLineId };
}

/** `_map_tasks_default_values` (:68-72): a generated task starts without a sale line. */
export function mapTasksDefaultValues<T extends Record<string, unknown>>(
  defaults: T,
): Omit<T, 'saleLineId'> & { saleLineId: false } {
  return { ...defaults, saleLineId: false };
}

/** `_onchange_partner_id` (:74-77): a partner makes the project billable. */
export function onchangePartnerId(allowBillable: boolean, partnerId: bigint | null): boolean {
  return !allowBillable && partnerId !== null ? true : allowBillable;
}

export interface PartnerComputeInput {
  readonly allowBillable: boolean;
  readonly companyId: bigint | null;
  readonly partnerCompanyId: bigint | null;
  readonly partnerId: bigint | null;
}

/**
 * `_compute_partner_id` (:79-84): a non-billable project drops its partner,
 * and so does a partner whose company differs from the project company.
 */
export function computeProjectPartnerId(input: PartnerComputeInput): bigint | null {
  if (
    !input.allowBillable ||
    (input.companyId !== null &&
      input.partnerCompanyId !== null &&
      input.companyId !== input.partnerCompanyId)
  ) {
    return null;
  }
  return input.partnerId;
}

/**
 * `_compute_sale_line_id` (:86-93): a sale line is cleared when the project
 * has no partner or when the line's order partner commercial entity differs
 * from the project partner's.
 */
export function computeProjectSaleLineId(
  saleLineId: bigint | null,
  partnerCommercialId: bigint | null,
  saleLineOrderPartnerCommercialId: bigint | null,
): bigint | null {
  if (
    saleLineId !== null &&
    (partnerCommercialId === null || saleLineOrderPartnerCommercialId !== partnerCommercialId)
  ) {
    return null;
  }
  return saleLineId;
}

/** `_compute_display_sales_stat_buttons` (:176-179): both values must be set. */
export function computeDisplaySalesStatButtons(
  allowBillable: boolean,
  partnerId: bigint | null,
): boolean {
  return Boolean(allowBillable && partnerId);
}

/** One EXISTS branch of `_get_projects_for_invoice_status` (:111-133). */
export interface InvoiceStatusLink {
  readonly projectId: bigint;
  readonly saleOrderId: bigint;
  readonly invoiceStatus: string;
  readonly via: 'task' | 'sale-line';
  /** `project.task.active`; only read for task links. */
  readonly activeTask: boolean;
}

/**
 * `_get_projects_for_invoice_status` (:111-133): projects with a sale order of
 * the given invoice status, either through an active task or through the
 * project's sale line. The SQL search and the active-project filter are the
 * caller's; the port returns the matching project ids.
 */
export function getProjectsForInvoiceStatus(
  projectIds: readonly bigint[],
  links: readonly InvoiceStatusLink[],
  invoiceStatus: string,
): Set<bigint> {
  const wanted = new Set(projectIds);
  const matches = new Set<bigint>();
  for (const link of links) {
    if (
      wanted.has(link.projectId) &&
      link.invoiceStatus === invoiceStatus &&
      (link.via === 'sale-line' || link.activeTask)
    ) {
      matches.add(link.projectId);
    }
  }
  return matches;
}

export interface SaleOrderCountsInput {
  readonly saleOrderLineCount: number;
  readonly saleLineOrderIds: readonly bigint[];
  readonly reinvoicedSaleOrderId: bigint | null;
  /** `order.currency_id._convert(...)` per order, already converted. */
  readonly convertedAmountByOrderId: ReadonlyMap<bigint, number>;
}

export interface SaleOrderCounts {
  readonly saleOrderLineCount: number;
  readonly saleOrderCount: number;
  readonly saleOrderAmountTotal: number;
}

/**
 * `_compute_sale_order_count` (:146-164): the orders of the project's sale
 * order lines, or the reinvoiced order when the lines have none, and the sum
 * of their converted totals.
 */
export function computeSaleOrderCounts(input: SaleOrderCountsInput): SaleOrderCounts {
  const orders: bigint[] = [];
  for (const orderId of input.saleLineOrderIds) {
    if (!orders.includes(orderId)) {
      orders.push(orderId);
    }
  }
  if (orders.length === 0 && input.reinvoicedSaleOrderId !== null) {
    orders.push(input.reinvoicedSaleOrderId);
  }
  return {
    saleOrderLineCount: input.saleOrderLineCount,
    saleOrderCount: orders.length,
    saleOrderAmountTotal: orders.reduce(
      (sum, orderId) => sum + (input.convertedAmountByOrderId.get(orderId) ?? 0),
      0,
    ),
  };
}

/**
 * `_compute_invoice_count` (:166-174): journal item counts per analytic
 * account, mapped onto the project's account. Odoo groups on
 * analytic_distribution and casts the group key with int(), so the rows are
 * single-account counts; the read group is the caller's.
 */
export function computeInvoiceCount(
  accountCountRows: readonly { readonly accountId: bigint; readonly count: number }[],
  projects: readonly { readonly id: bigint; readonly accountId: bigint | null }[],
): Map<bigint, number> {
  const countByAccount = new Map<bigint, number>();
  for (const row of accountCountRows) {
    countByAccount.set(row.accountId, row.count);
  }
  return new Map(
    projects.map((project) => [
      project.id,
      project.accountId !== null ? (countByAccount.get(project.accountId) ?? 0) : 0,
    ]),
  );
}

export interface RealCostValues {
  readonly realCost: number;
  readonly realCostRatio: number;
}

/**
 * `_compute_real_cost` (:181-195): costs are the negative analytic amounts
 * (absolute value), the ratio is the cost share of cost plus revenue.
 */
export function computeRealCost(
  projects: readonly { readonly id: bigint; readonly accountId: bigint | null }[],
  costByAccount: ReadonlyMap<bigint, number>,
  revenueByAccount: ReadonlyMap<bigint, number>,
): Map<bigint, RealCostValues> {
  return new Map(
    projects.map((project) => {
      const realCost =
        project.accountId !== null ? Math.abs(costByAccount.get(project.accountId) ?? 0) : 0;
      const revenue =
        project.accountId !== null ? (revenueByAccount.get(project.accountId) ?? 0) : 0;
      const total = realCost + revenue;
      return [project.id, { realCost, realCostRatio: total ? (100 * realCost) / total : 0 }];
    }),
  );
}

/** `check_allow_billable_projects` (:208-212): a linked product or order blocks it. */
export function checkAllowBillableProjects(
  hasLinkedProducts: boolean,
  hasLinkedSaleOrders: boolean,
): boolean {
  return hasLinkedProducts || hasLinkedSaleOrders;
}

/** `_onchange_reinvoiced_sale_order_id` (:226-232): fill an empty sale line. */
export function onchangeReinvoicedSaleOrderId(
  saleLineId: bigint | null,
  serviceLineIds: readonly bigint[],
): bigint | null {
  if (saleLineId === null && serviceLineIds.length > 0) {
    return serviceLineIds[0];
  }
  return saleLineId;
}

/** `_onchange_sale_line_id` (:234-237): a sale line fills the reinvoiced order. */
export function onchangeSaleLineId(
  reinvoicedSaleOrderId: bigint | null,
  saleLineOrderId: bigint | null,
): bigint | null {
  if (reinvoicedSaleOrderId === null && saleLineOrderId !== null) {
    return saleLineOrderId;
  }
  return reinvoicedSaleOrderId;
}

/** `_get_hide_partner` (:461-462). */
export function getHidePartner(allowBillable: boolean): boolean {
  return !allowBillable;
}

/** `_get_template_to_project_warnings` (:534-539): unlink warning decision. */
export function hasTemplateUnlinkWarning(isTemplate: boolean, hasLinkedProduct: boolean): boolean {
  return isTemplate && hasLinkedProduct;
}

/** `_get_template_to_project_confirmation_callbacks` (:528-532). */
export function getTemplateToProjectConfirmationCallbacks(hasLinkedProduct: boolean): {
  readonly unlinkTemplateProducts: boolean;
} {
  return { unlinkTemplateProducts: hasLinkedProduct };
}

/** `_get_template_default_context_whitelist` (:541-546). */
export function getTemplateDefaultContextWhitelist(base: readonly string[]): string[] {
  return [...base, 'allow_billable', 'from_sale_order_action'];
}

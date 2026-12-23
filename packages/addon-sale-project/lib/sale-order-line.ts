// Pure sale order line decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order_line.py
//   _get_product_from_sol_name_domain :20-25
//   default_get                      :27-64
//   _compute_product_updatable       :66-71
//   _compute_analytic_distribution   :95-116
//   _convert_qty_company_hours       :179-180
//   _get_product_service_policy      :277-279
//   _prepare_invoice_line            :443-464
// Recordsets, searches, creates and writes stay in the caller. Values are
// plain objects with camelCase keys; the caller maps them onto ORM fields.

import {
  type AnalyticAccountRef,
  type AnalyticDistribution,
  parseDistributionAccountIds,
} from '@odoo/addon-analytic';

import type { DomainLeaf } from '@odoo/addon-project';

/** `_get_product_from_sol_name_domain` (:20-25). */
export function getProductFromSolNameDomain(productName: string, companyId: bigint): DomainLeaf[] {
  return [
    { field: 'name', operator: 'ilike', value: productName },
    { field: 'type', operator: '=', value: 'service' },
    { field: 'company_id', operator: 'in', value: [false, companyId] },
  ];
}

/** `_convert_qty_company_hours` (:179-180): the addon keeps the quantity. */
export function convertQtyCompanyHours(productUomQty: number): number {
  return productUomQty;
}

/** `_get_product_service_policy` (:277-279). */
export function getProductServicePolicy(): string[] {
  return ['ordered_prepaid'];
}

/**
 * `_compute_product_updatable` (:66-71): the addon locks the product of a
 * confirmed service line. Odoo first calls super; the caller combines this
 * extra lock with its own readonly result.
 */
export function isProductUpdatableLocked(productType: string, state: string): boolean {
  return productType === 'service' && state === 'sale';
}

// ---------------------------------------------------------------------------
// Editable form defaults (default_get :27-64)
// ---------------------------------------------------------------------------

export interface EditableFormDefaultsInput {
  readonly fields: readonly string[];
  readonly orderId: bigint | null;
  /** `order.check_access('write')` succeeded. */
  readonly canWriteOrder: boolean;
  readonly projectId: bigint | null;
  readonly projectSaleOrderId: bigint | null;
  readonly projectSaleOrderWritable: boolean;
  /** The caller's search for another order of the project, when needed. */
  readonly orderFoundByProjectId: bigint | null;
  readonly partnerId: bigint | null;
  readonly companyId: bigint | null;
  readonly envCompanyId: bigint;
}

export interface EditableFormCreateOrderValues {
  readonly partnerId: bigint | null;
  readonly companyId: bigint;
  readonly projectIds: readonly bigint[];
}

export interface EditableFormDefaults {
  readonly name: string;
  readonly orderId: bigint | null;
  /** Odoo deletes the order from the defaults when it is not writable. */
  readonly discardOrderId: boolean;
  /** Values for the order the caller must create, or null when one exists. */
  readonly createOrderValues: EditableFormCreateOrderValues | null;
}

/**
 * `default_get` (:27-64) when the editable sale order line form is used: a
 * new line name, an inaccessible order removed, and an order created (or
 * found) when the field is requested and empty. Searches and creates are the
 * caller's; the plan names the values.
 */
export function getEditableFormDefaults(input: EditableFormDefaultsInput): EditableFormDefaults {
  let orderId = input.orderId;
  let discardOrderId = false;
  if (orderId !== null && !input.canWriteOrder) {
    orderId = null;
    discardOrderId = true;
  }
  let createOrderValues: EditableFormCreateOrderValues | null = null;
  if (input.fields.includes('order_id') && orderId === null) {
    let saleOrderId: bigint | null = null;
    const createValues = {
      partnerId: input.partnerId,
      companyId: input.companyId ?? input.envCompanyId,
      projectIds: [] as bigint[],
    };
    if (input.projectId !== null) {
      if (input.projectSaleOrderWritable) {
        saleOrderId = input.projectSaleOrderId ?? input.orderFoundByProjectId;
      }
      if (saleOrderId === null) {
        createValues.projectIds.push(input.projectId);
      }
    }
    if (saleOrderId === null) {
      createOrderValues = createValues;
    } else {
      orderId = saleOrderId;
    }
  }
  return { name: 'New Sales Order Item', orderId, discardOrderId, createOrderValues };
}

// ---------------------------------------------------------------------------
// Analytic distribution (_compute_analytic_distribution :95-116)
// ---------------------------------------------------------------------------

export interface SaleLineAnalyticDistributionInput {
  readonly isProductLine: boolean;
  readonly contextProjectId: bigint | null;
  readonly productProjectId: bigint | null;
  readonly orderProjectId: bigint | null;
  /** The line's distribution after the standard compute. */
  readonly lineDistribution: AnalyticDistribution | null;
  /** The standard distribution, returned unchanged when no project applies. */
  readonly baseDistribution: AnalyticDistribution;
  readonly projectAccounts: readonly AnalyticAccountRef[];
  /** `project._get_analytic_distribution()`. */
  readonly projectDistribution: AnalyticDistribution | null;
  /** Catalog to resolve the root plan of the accounts already in the line. */
  readonly accounts: readonly AnalyticAccountRef[];
}

function rootPlanOf(account: AnalyticAccountRef): bigint {
  return account.rootPlanId ?? account.planId;
}

/**
 * `_compute_analytic_distribution` (:95-116): on a product line whose project
 * comes from the context, the product or the order, every existing
 * distribution key gains the project accounts of plans it does not already
 * use; a line without distribution gets the project's distribution.
 */
export function computeSaleLineAnalyticDistribution(
  input: SaleLineAnalyticDistributionInput,
): AnalyticDistribution {
  const projectId = input.contextProjectId ?? input.productProjectId ?? input.orderProjectId;
  if (!input.isProductLine || projectId === null) {
    return { ...input.baseDistribution };
  }
  if (!input.lineDistribution) {
    return { ...(input.projectDistribution ?? {}) };
  }
  const catalog = new Map(input.accounts.map((account) => [account.id, rootPlanOf(account)]));
  const appliedRootPlans = new Set<bigint>();
  for (const accountId of parseDistributionAccountIds(input.lineDistribution)) {
    const rootPlanId = catalog.get(accountId);
    if (rootPlanId !== undefined) {
      appliedRootPlans.add(rootPlanId);
    }
  }
  const accountsToAdd = input.projectAccounts.filter(
    (account) => !appliedRootPlans.has(rootPlanOf(account)),
  );
  if (accountsToAdd.length === 0) {
    return { ...input.lineDistribution };
  }
  const addedIds = accountsToAdd.map((account) => account.id).join(',');
  return Object.fromEntries(
    Object.entries(input.lineDistribution).map(([key, percentage]) => [
      `${key},${addedIds}`,
      percentage,
    ]),
  );
}

// ---------------------------------------------------------------------------
// Invoice line analytic distribution (_prepare_invoice_line :443-464)
// ---------------------------------------------------------------------------

export interface InvoiceAnalyticDistributionInput {
  readonly hasInvoiceValuesDistribution: boolean;
  readonly lineDistribution: AnalyticDistribution | null;
  readonly taskProjectAccountId: bigint | null;
  readonly projectAccountId: bigint | null;
  readonly isService: boolean;
  readonly isExpense: boolean;
  /** `account_id` from the project read group matching this sale line. */
  readonly matchingProjectAccountIds: readonly bigint[];
}

/**
 * `_prepare_invoice_line` (:443-464): when neither the invoice values nor the
 * line carry a distribution, use the task project's account, then the line
 * project's account, then the single account of the matching projects.
 */
export function prepareInvoiceAnalyticDistribution(
  input: InvoiceAnalyticDistributionInput,
): AnalyticDistribution | null {
  if (input.hasInvoiceValuesDistribution || input.lineDistribution) {
    return null;
  }
  if (input.taskProjectAccountId !== null) {
    return { [String(input.taskProjectAccountId)]: 100 };
  }
  if (input.projectAccountId !== null) {
    return { [String(input.projectAccountId)]: 100 };
  }
  if (input.isService && !input.isExpense && input.matchingProjectAccountIds.length === 1) {
    return { [String(input.matchingProjectAccountIds[0])]: 100 };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Copy data (sale_order_line.py:160-165)
// ---------------------------------------------------------------------------

/** Python dict equality: same keys with the same values, order-insensitive. */
export function analyticDistributionsEqual(
  left: Readonly<Record<string, number>> | null,
  right: Readonly<Record<string, number>> | null,
): boolean {
  if (left === null || right === null) {
    // Odoo compares False with a dict: only the same falsy value is equal.
    return left === right;
  }
  const leftEntries = Object.entries(left);
  const rightEntries = Object.entries(right);
  if (leftEntries.length !== rightEntries.length) {
    return false;
  }
  return leftEntries.every(([key, value]) => right[key] === value);
}

/**
 * `copy_data` (:160-165): a copied line drops its analytic distribution when
 * it is the one the order's project would compute anyway.
 */
export function shouldResetCopiedAnalyticDistribution(
  originDistribution: Readonly<Record<string, number>> | null,
  projectDistribution: Readonly<Record<string, number>> | null,
): boolean {
  return analyticDistributionsEqual(originDistribution, projectDistribution);
}

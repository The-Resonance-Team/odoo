// Pure ports of the sale_timesheet task decisions around sale lines.
// Source: odoo-old/addons/sale_timesheet/models/project_task.py
// (pinned 67611077d3ee)
//   _get_default_partner_id      :13-23
//   TASK_PORTAL_READABLE_FIELDS  :47-52
//   _compute_remaining_hours_so  :54-76
//   _search_remaining_hours_so   :78-84
//   _inverse_partner_id          :99-106
//   _compute_sale_line           :108-113
//   _compute_is_project_map_empty :115-119
//   _compute_has_multi_sol       :121-125
//   _get_last_sol_of_customer_domain :106-124
//   _get_timesheet              :126-129
//   _get_action_view_so_ids     :131-132
// Recordsets, searches, sudo and writes stay with the caller.

import { and, or, type Domain } from './domain';
import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';
import type { PricingType } from './timesheet-sale-line';

/**
 * `_get_default_partition_id` (:13-23): without a base partner, an employee-rate
 * project gives the order partner of its first mapping sale line.
 */
export function getDefaultPartnerId(values: {
  readonly basePartnerId: bigint | null;
  readonly hasProject: boolean;
  readonly projectPricingType: PricingType | false;
  readonly mappingSaleLineOrderPartnerIds: readonly bigint[];
}): bigint | null {
  if (values.basePartnerId !== null || !values.hasProject) {
    return values.basePartnerId;
  }
  if (values.projectPricingType === 'employee_rate') {
    return values.mappingSaleLineOrderPartnerIds[0] ?? null;
  }
  return values.basePartnerId;
}

/** `TASK_PORTAL_READABLE_FIELDS` (:47-52): the base fields plus the remaining hours. */
export function getTaskPortalReadableFields(base: Iterable<string>): Set<string> {
  return new Set([...base, 'remaining_hours_available', 'remaining_hours_so']);
}

export interface TaskRemainingHoursInput {
  /** `task._origin.id`, the key of the result map. */
  readonly originId: bigint;
  readonly saleLineId: bigint | null;
  readonly saleOrderState: string | null;
  readonly saleLineRemainingHours: number | null;
  readonly timesheets: readonly TaskRemainingTimesheet[];
}

export interface TaskRemainingTimesheet {
  readonly originSoLineId: bigint | null;
  readonly soLineId: bigint | null;
  readonly taskSaleLineId: bigint | null;
  readonly originUnitAmount: number;
  readonly unitAmount: number;
  readonly productUom: UnitOfMeasure | null;
  readonly remainingHoursAvailable: boolean;
}

/**
 * `_compute_remaining_hours_so` (:54-76): starts from the task sale line's
 * remaining hours when the order is confirmed, then adds the hours a timesheet
 * moved away from the task sale line and removes the hours it now carries.
 * The UoM conversion is Odoo's default (UP at Product Unit precision).
 */
export function computeRemainingHoursSo(values: {
  readonly tasks: readonly TaskRemainingHoursInput[];
  readonly hourUom: UnitOfMeasure;
  readonly digits: number;
}): ReadonlyMap<bigint, number> {
  const result = new Map<bigint, number>();
  for (const task of values.tasks) {
    const remaining =
      task.saleLineId !== null && task.saleOrderState === 'sale' && task.saleLineRemainingHours
        ? task.saleLineRemainingHours
        : 0.0;
    result.set(task.originId, remaining);
  }
  for (const task of values.tasks) {
    for (const timesheet of task.timesheets) {
      if (
        !timesheet.remainingHoursAvailable ||
        (timesheet.taskSaleLineId !== timesheet.soLineId &&
          timesheet.taskSaleLineId !== timesheet.originSoLineId)
      ) {
        continue;
      }
      let delta = 0;
      if (timesheet.originSoLineId === timesheet.taskSaleLineId) {
        delta += timesheet.originUnitAmount;
      }
      if (timesheet.soLineId === timesheet.taskSaleLineId) {
        delta -= timesheet.unitAmount;
      }
      if (delta !== 0) {
        const current = result.get(task.originId) ?? 0;
        result.set(
          task.originId,
          current +
            computeQuantity(timesheet.productUom, delta, values.hourUom, {
              digits: values.digits,
            }),
        );
      }
    }
  }
  return result;
}

const NEGATIVE_OPERATORS = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

/** Odoo's `NEGATIVE_OPERATORS` (odoo/orm/domains.py:126-136). */
export function isNegativeOperator(operator: string): boolean {
  return NEGATIVE_OPERATORS.has(operator);
}

/**
 * `_search_remaining_hours_so` (:78-84): a negative operator is
 * `NotImplemented` (null); an `in` search including false also matches tasks
 * without a sale line.
 */
export function searchRemainingHoursSo(operator: string, value: unknown): Domain | null {
  if (isNegativeOperator(operator)) return null;
  let domain: Domain = [['sale_line_id.remaining_hours', operator, value]];
  if (operator === 'in' && Array.isArray(value) && value.includes(false)) {
    domain = or(domain, [['sale_line_id', '=', false]]);
  }
  return domain;
}

/** `_inverse_partner_id` / `_compute_sale_line` (:99-113): the last sale line fallback. */
export function computeSaleLineFromLastSol(values: {
  readonly allowBillable: boolean;
  readonly saleLineId: bigint | null;
  readonly lastSolOfCustomerId: bigint | null;
}): bigint | null {
  if (values.allowBillable && values.saleLineId === null) {
    return values.lastSolOfCustomerId;
  }
  return values.saleLineId;
}

/** `_compute_is_project_map_empty` (:115-119): no employee mapping on the project. */
export function computeIsProjectMapEmpty(hasMappings: boolean): boolean {
  return !hasMappings;
}

/** `_compute_has_multi_sol` (:121-125): timesheets carrying more than one sale line. */
export function computeHasMultiSol(values: {
  readonly timesheetSoLineIds: readonly (bigint | null)[];
  readonly saleLineId: bigint | null;
}): boolean {
  if (values.timesheetSoLineIds.length === 0) return false;
  const distinct = new Set(values.timesheetSoLineIds);
  if (distinct.size !== 1) return true;
  return [...distinct][0] !== values.saleLineId;
}

export interface LastSolDomainInput {
  readonly partnerCommercialPartnerId: bigint | null;
  readonly allowBillable: boolean;
  readonly companyId: bigint | null;
  readonly projectPricingType: PricingType | false;
  readonly projectSaleOrderId: bigint | null;
  readonly projectPartnerCommercialPartnerId: bigint | null;
  /** `sale.order.line._domain_sale_line_service()`, resolved by the caller. */
  readonly serviceDomain: Domain;
}

/**
 * `_get_last_sol_of_customer_domain` (:106-124): the service sale lines of the
 * task customer with remaining hours in the task company, restricted to the
 * project order when the pricing is not task rate and the customer is shared.
 */
export function getLastSolOfCustomerDomain(input: LastSolDomainInput): Domain {
  if (input.partnerCommercialPartnerId === null || !input.allowBillable) {
    return [];
  }
  let domain: Domain = and(input.serviceDomain, [
    ['company_id', '=?', input.companyId],
    ['order_partner_id', 'child_of', input.partnerCommercialPartnerId],
    ['remaining_hours', '>', 0],
    ['state', '=', 'sale'],
  ]);
  if (
    input.projectPricingType !== 'task_rate' &&
    input.projectSaleOrderId !== null &&
    input.partnerCommercialPartnerId === input.projectPartnerCommercialPartnerId
  ) {
    domain = and(domain, [['order_id', '=', input.projectSaleOrderId]]);
  }
  return domain;
}

/** `_get_timesheet` (:126-129): keep only the not-billed timesheets. */
export function getNotBilledTimesheets<T extends { readonly isNotBilled: boolean }>(
  timesheets: readonly T[],
): T[] {
  return timesheets.filter((timesheet) => timesheet.isNotBilled);
}

/** `_get_action_view_so_ids` (:131-132): the task order and its timesheet orders. */
export function getActionViewSoIds(values: {
  readonly saleOrderId: bigint | null;
  readonly timesheetOrderIds: readonly bigint[];
}): bigint[] {
  const ids = new Set<bigint>();
  if (values.saleOrderId !== null) ids.add(values.saleOrderId);
  for (const orderId of values.timesheetOrderIds) ids.add(orderId);
  return [...ids];
}

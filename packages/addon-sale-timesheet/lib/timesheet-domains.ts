// Pure ports of the sale_timesheet search domains.
// Source: odoo-old/addons/sale_timesheet/models/ (pinned 67611077d3ee)
//   account_analytic_line.py
//     _timesheet_get_portal_domain :174-185
//     _timesheet_get_sale_domain    :187-204
//   sale_order_line.py
//     _timesheet_compute_delivered_quantity_domain :113-119
//     _get_delivered_quantity_by_analytic_domain   :121-126
//   project_task.py
//     _get_portal_timesheet_domain :20-25
//     _get_domain_effective_hours :96-104
// The searches and record access are the caller's; these functions only build
// the domains.

import { and, or, type Domain } from './domain';
import { PORTAL_BILLABLE_TYPES, SALE_DOMAIN_BILLABLE_TYPES } from './billable-types';

/** `'|', ('so_line', '=', False), ('sale_order_state', '=', 'sale')`. */
export function getSaleLineOrConfirmedOrderDomain(): Domain {
  return or([['so_line', '=', false]], [['sale_order_state', '=', 'sale']]);
}

/**
 * `_timesheet_get_portal_domain` (:174-185): the base portal domain, the
 * timesheet billable types and the sale line/confirmed order alternative. Only
 * delivered-quantity products are shown; timesheets on draft sale lines are
 * excluded.
 */
export function getTimesheetPortalDomain(baseDomain: Domain): Domain {
  return and(
    baseDomain,
    [['billable_type', 'in', [...PORTAL_BILLABLE_TYPES]]],
    getSaleLineOrConfirmedOrderDomain(),
  );
}

export interface TimesheetSaleDomainInput {
  readonly orderLineIds: readonly bigint[];
  readonly invoiceIds: readonly bigint[];
}

/**
 * `_timesheet_get_sale_domain` (:187-204): without an invoice, the timesheets
 * of the order lines. With one, the invoiced time and non-billable lines of
 * those invoices, plus the fixed-price lines of the order lines that are not
 * yet invoiced.
 */
export function getTimesheetSaleDomain(input: TimesheetSaleDomainInput): Domain {
  if (input.invoiceIds.length === 0) {
    return [['so_line', 'in', [...input.orderLineIds]]];
  }
  return [
    '|',
    '&',
    ['reinvoice_move_id', 'in', [...input.invoiceIds]],
    ['billable_type', 'in', [...SALE_DOMAIN_BILLABLE_TYPES]],
    '&',
    ['billable_type', '=', '02_billable_fixed'],
    '&',
    ['so_line', 'in', [...input.orderLineIds]],
    ['reinvoice_move_id', '=', false],
  ];
}

/**
 * `_timesheet_compute_delivered_quantity_domain` (:113-119): project
 * timesheets, restricted to the accrual date when the context carries one.
 */
export function getTimesheetDeliveredQuantityDomain(accrualEntryDate: string | null): Domain {
  const domain: Domain[] = [[['project_id', '!=', false]]];
  if (accrualEntryDate !== null) {
    domain.push([['date', '<=', accrualEntryDate]]);
  }
  return and(...domain);
}

/**
 * `_get_delivered_quantity_by_analytic_domain` (:121-126): the base domain
 * excludes timesheets, which are counted by `_prepare_qty_delivered`.
 */
export function getDeliveredQuantityByAnalyticDomain(baseDomain: Domain): Domain {
  return and(baseDomain, [['project_id', '=', false]]);
}

/** `project.task._get_domain_effective_hours` (:96-104): the sale alternative. */
export function getTaskEffectiveHoursDomain(baseDomain: Domain): Domain {
  return and(baseDomain, getSaleLineOrConfirmedOrderDomain());
}

/** `project.task._get_portal_timesheet_domain` (:20-25): the sale alternative. */
export function getTaskPortalTimesheetDomain(baseDomain: Domain): Domain {
  return and(baseDomain, getSaleLineOrConfirmedOrderDomain());
}

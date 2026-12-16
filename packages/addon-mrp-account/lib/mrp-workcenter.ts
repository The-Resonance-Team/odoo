// Pure port of Odoo 20 mrp.workcenter analytic behavior in mrp_account.
// Source: odoo-old/addons/mrp_account/models/mrp_workcenter.py:15-20.
// Recordsets and the ORM cache stay in the caller.

import { parseDistributionAccountIds } from '@odoo/addon-analytic/distribution';

import type { AnalyticDistribution } from '@odoo/addon-analytic/distribution';

/**
 * _compute_costs_hour_account_ids (mrp_workcenter.py:15-20): the analytic
 * accounts named by the workcenter distribution that still exist. Odoo stores
 * the field as a many2many, so the result is a set: the order is not
 * meaningful and the caller writes it as a recordset. Odoo's Python set order
 * is unspecified; this port keeps the distribution key order.
 */
export function computeCostsHourAccountIds(
  analyticDistribution: AnalyticDistribution | null | undefined,
  existingAccountIds: ReadonlySet<bigint>,
): bigint[] {
  return [...parseDistributionAccountIds(analyticDistribution)].filter((id) =>
    existingAccountIds.has(id),
  );
}

// Pure ports of crm.lead revenue computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_prorated_revenue                 :518-521
//   _compute_recurring_revenue_monthly        :523-526
//   _compute_recurring_revenue_monthly_prorated :528-531
//   _compute_recurring_revenue_prorated       :533-536
// Monetary fields are Odoo floats; null stands for Odoo's unset 0 and for the
// `or 0.0` / `or 1` fallbacks.

import { pythonRound2 } from './python-round';

/** The unrounded `(amount * probability) / 100` shared by three computes. */
function revenueAtProbability(amount: number | null, probability: number | null): number {
  return ((amount ?? 0) * (probability ?? 0)) / 100;
}

export interface ProratedRevenueInput {
  readonly expectedRevenue: number | null;
  readonly probability: number | null;
}

/** `_compute_prorated_revenue`: expected revenue at the lead probability. */
export function computeProratedRevenue(input: ProratedRevenueInput): number {
  return pythonRound2(revenueAtProbability(input.expectedRevenue, input.probability));
}

export interface RecurringRevenueMonthlyInput {
  readonly recurringRevenue: number | null;
  /** `recurring_plan.number_of_months`; null when no plan is set. */
  readonly numberOfMonths: number | null;
}

/** `_compute_recurring_revenue_monthly`: the plan spans `number_of_months`. */
export function computeRecurringRevenueMonthly(input: RecurringRevenueMonthlyInput): number {
  const recurringRevenue = input.recurringRevenue ?? 0;
  const numberOfMonths = input.numberOfMonths ?? 0;
  return recurringRevenue / (numberOfMonths || 1);
}

export interface RecurringRevenueMonthlyProratedInput {
  readonly recurringRevenueMonthly: number | null;
  readonly probability: number | null;
}

/** `_compute_recurring_revenue_monthly_prorated`: MRR at the probability. */
export function computeRecurringRevenueMonthlyProrated(
  input: RecurringRevenueMonthlyProratedInput,
): number {
  return revenueAtProbability(input.recurringRevenueMonthly, input.probability);
}

export interface RecurringRevenueProratedInput {
  readonly recurringRevenue: number | null;
  readonly probability: number | null;
}

/** `_compute_recurring_revenue_prorated`: recurring revenue at the probability. */
export function computeRecurringRevenueProrated(input: RecurringRevenueProratedInput): number {
  return revenueAtProbability(input.recurringRevenue, input.probability);
}

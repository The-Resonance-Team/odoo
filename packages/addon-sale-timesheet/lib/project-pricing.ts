// Pure ports of the sale_timesheet project pricing and billing decisions.
// Source: odoo-old/addons/sale_timesheet/models/project_project.py
// (pinned 67611077d3ee)
//   _default_timesheet_product_id :33-34
//   _compute_pricing_type         :118-126
//   _search_pricing_type          :128-150
//   _compute_timesheet_product_id :152-159
//   _compute_warning_employee_rate :161-162
//   _compute_partner_id           :164-174
//   _compute_sale_order_count     :184-191
//   _compute_billing_type         :193-195
//   _check_sale_line_type         :197-202
//   _get_template_default_context_whitelist :273-278
//   _get_processed_analytic_account_vals    :280-291
// Recordsets, searches, the ORM and translations stay with the caller.

import { or, type Domain } from './domain';
import type { PricingType } from './timesheet-sale-line';

/**
 * `_compute_pricing_type` (:118-126): a billable project is priced by its
 * employee mappings, else its sale line, else at task rate; a non-billable
 * project has no pricing type.
 */
export function computePricingType(values: {
  readonly allowBillable: boolean;
  readonly hasSaleLineEmployeeMappings: boolean;
  readonly saleLineId: bigint | null;
}): PricingType | false {
  if (!values.allowBillable) return false;
  if (values.hasSaleLineEmployeeMappings) return 'employee_rate';
  if (values.saleLineId !== null) return 'fixed_rate';
  return 'task_rate';
}

/**
 * `_search_pricing_type` (:128-150): Odoo only implements the `in` operator;
 * every other operator is `NotImplemented`, represented by null.
 */
export function searchPricingTypeDomain(
  operator: string,
  value: readonly (PricingType | false)[],
): Domain | null {
  if (operator !== 'in') return null;
  const domains: Domain[] = [];
  if (value.includes('task_rate')) {
    domains.push([
      ['sale_line_employee_ids', '=', false],
      ['sale_line_id', '=', false],
      ['allow_billable', '=', true],
    ]);
  }
  if (value.includes('fixed_rate')) {
    domains.push([
      ['sale_line_employee_ids', '=', false],
      ['sale_line_id', '!=', false],
      ['allow_billable', '=', true],
    ]);
  }
  if (value.includes('employee_rate')) {
    domains.push([
      ['sale_line_employee_ids', '!=', false],
      ['allow_billable', '=', true],
    ]);
  }
  if (value.includes(false)) {
    domains.push([['allow_billable', '=', false]]);
  }
  return or(...domains);
}

/**
 * The record-level meaning of the search domain, which is how Odoo's
 * `filtered_domain` evaluates '=' and '!=' when the search method declines
 * them (test_project_pricing_type asserts both operators).
 */
export function matchesPricingType(
  pricingType: PricingType | false,
  operator: '=' | '!=',
  value: PricingType | false,
): boolean {
  return operator === '=' ? pricingType === value : pricingType !== value;
}

/**
 * `_compute_timesheet_product_id` (:152-159): a project without timesheets or
 * billing has no product; otherwise the existing product is kept or the
 * default one is set.
 */
export function computeProjectTimesheetProductId(values: {
  readonly allowTimesheets: boolean;
  readonly allowBillable: boolean;
  readonly timesheetProductId: bigint | null;
  readonly defaultProductId: bigint | null;
}): bigint | null {
  if (!values.allowTimesheets || !values.allowBillable) return null;
  return values.timesheetProductId ?? values.defaultProductId;
}

/** `_default_timesheet_product_id` (:33-34): `sale_timesheet.time_product`. */
export function defaultTimesheetProductId(defaultProductId: bigint | null): bigint | null {
  return defaultProductId;
}

/**
 * `default_get` (:16-25): a new billable project with timesheets and no product
 * gets the default timesheet product when the field is requested.
 */
export function defaultGetTimesheetProductId(values: {
  readonly fieldRequested: boolean;
  readonly allowBillable: boolean;
  readonly allowTimesheets: boolean;
  readonly timesheetProductId: bigint | null;
  readonly defaultProductId: bigint | null;
}): bigint | null {
  if (
    values.fieldRequested &&
    values.allowBillable &&
    values.allowTimesheets &&
    values.timesheetProductId === null
  ) {
    return values.defaultProductId;
  }
  return values.timesheetProductId;
}

/** `_compute_warning_employee_rate` (:161-162): the warning is always off here. */
export function computeWarningEmployeeRate(): false {
  return false;
}

export interface ProjectPartnerInput {
  readonly allowBillable: boolean;
  readonly allowTimesheets: boolean;
  readonly pricingType: PricingType | false;
  readonly partnerId: bigint | null;
  readonly saleLineId: bigint | null;
  readonly mappingSaleLineIds: readonly bigint[];
  readonly saleLineOrderPartnerId: bigint | null;
  /** The analytic base `_compute_partner_id` result for non-billable projects. */
  readonly basePartnerId: bigint | null;
}

/**
 * `_compute_partner_id` (:164-174): a billable project without a partner takes
 * the order partner of its sale line (or of its first mapping) when it is not
 * priced at task rate; other projects keep the base partner.
 */
export function computeProjectPartnerId(input: ProjectPartnerInput): bigint | null {
  if (!input.allowBillable) {
    return input.basePartnerId;
  }
  if (input.partnerId !== null) {
    return input.partnerId;
  }
  if (input.allowTimesheets && input.pricingType !== 'task_rate') {
    const hasSaleLine = input.saleLineId !== null || input.mappingSaleLineIds.length > 0;
    return hasSaleLine ? input.saleLineOrderPartnerId : null;
  }
  return input.partnerId;
}

export interface ProjectSaleOrderCounts {
  readonly saleOrderCount: number;
  readonly saleOrderLineCount: number;
  readonly saleOrderAmountTotal: number;
}

/** `_compute_sale_order_count` (:184-191): non-billable projects have no counts. */
export function computeProjectSaleOrderCounts(values: {
  readonly allowBillable: boolean;
  readonly base: ProjectSaleOrderCounts;
}): ProjectSaleOrderCounts {
  if (values.allowBillable) return values.base;
  return { saleOrderCount: 0, saleOrderLineCount: 0, saleOrderAmountTotal: 0 };
}

/** `_compute_billing_type` (:193-195): manual billing needs billing and timesheets. */
export function computeBillingType(values: {
  readonly allowBillable: boolean;
  readonly allowTimesheets: boolean;
  readonly billingType: 'not_billable' | 'manually';
}): 'not_billable' | 'manually' {
  if ((!values.allowBillable || !values.allowTimesheets) && values.billingType === 'manually') {
    return 'not_billable';
  }
  return values.billingType;
}

export const SALE_LINE_NOT_SERVICE_ERROR =
  'You cannot link a billable project to a sales order item that is not a service.';
export const SALE_LINE_EXPENSE_ERROR =
  'You cannot link a billable project to a sales order item that comes from an expense or a vendor bill.';

/** `_check_sale_line_type` (:197-202): the constraint message, or null. */
export function checkSaleLineType(values: {
  readonly saleLineId: bigint | null;
  readonly isService: boolean;
  readonly isExpense: boolean;
}): string | null {
  if (values.saleLineId === null) return null;
  if (!values.isService) return SALE_LINE_NOT_SERVICE_ERROR;
  if (values.isExpense) return SALE_LINE_EXPENSE_ERROR;
  return null;
}

/** `_get_template_default_context_whitelist` (:273-278): the base list plus timesheets. */
export function getTemplateDefaultContextWhitelist(base: readonly string[]): string[] {
  return [...base, 'allow_timesheets'];
}

/**
 * `_get_processed_analytic_account_vals` (:280-291): an analytic account values
 * dict takes the company of its partner when they differ.
 */
export function computeAnalyticAccountCompanyId(values: {
  readonly partnerCompanyId: bigint | null;
  readonly valsCompanyId: bigint | null;
}): bigint | null {
  if (values.partnerCompanyId !== null && values.valsCompanyId !== values.partnerCompanyId) {
    return values.partnerCompanyId;
  }
  return values.valsCompanyId;
}

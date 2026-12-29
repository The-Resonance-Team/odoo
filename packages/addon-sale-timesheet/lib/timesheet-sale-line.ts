// Pure ports of the sale_timesheet sale order item resolution on timesheets.
// Source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _compute_commercial_partner :44-48
//   _compute_so_line           :73-77
//   _compute_order_id          :79-83
//   _compute_product_id        :85-89
//   _check_timesheet_can_be_billed :121-122
//   _timesheet_determine_sale_line :165-191
//   _get_employee_mapping_entry :229-235
//   _hourly_cost               :237-242
// Recordsets, searches, env/user context and writes stay with the caller.

export type PricingType = 'task_rate' | 'fixed_rate' | 'employee_rate';

export interface EmployeeMappingRef {
  readonly employeeId: bigint | null;
  readonly saleLineId: bigint | null;
  readonly orderPartnerCommercialPartnerId: bigint | null;
  /** The mapping's overridden hourly cost; null when unset. */
  readonly cost: number | null;
  readonly employeeCompanyId: bigint | null;
}

/** `_compute_commercial_partner`: the task partner, else the project partner. */
export function computeCommercialPartnerId(values: {
  readonly taskPartnerCommercialPartnerId: bigint | null;
  readonly projectPartnerCommercialPartnerId: bigint | null;
}): bigint | null {
  return values.taskPartnerCommercialPartnerId ?? values.projectPartnerCommercialPartnerId;
}

/**
 * `_get_employee_mapping_entry` (:229-235): among the project mappings of the
 * user's employees, prefer one whose employee belongs to the current company,
 * then one whose company is in the allowed companies; none otherwise.
 */
export function selectEmployeeMappingEntry(
  mappings: readonly EmployeeMappingRef[],
  currentCompanyId: bigint | null,
  allowedCompanyIds: readonly bigint[],
): EmployeeMappingRef | null {
  return (
    mappings.find((mapping) => mapping.employeeCompanyId === currentCompanyId) ??
    mappings.find(
      (mapping) =>
        mapping.employeeCompanyId !== null && allowedCompanyIds.includes(mapping.employeeCompanyId),
    ) ??
    null
  );
}

/**
 * `_hourly_cost` (:237-242): on an employee-rate project the mapping cost
 * overrides the employee cost; otherwise the base cost applies.
 */
export function computeHourlyCost(values: {
  readonly pricingType: PricingType | false;
  readonly mappingCost: number | null;
  readonly baseHourlyCost: number;
}): number {
  if (values.pricingType === 'employee_rate' && values.mappingCost !== null) {
    return values.mappingCost;
  }
  return values.baseHourlyCost;
}

export interface DetermineSaleLineInput {
  readonly taskId: bigint | null;
  readonly projectPricingType: PricingType | false;
  readonly projectSaleLineId: bigint | null;
  /** `_get_employee_mapping_entry().sale_line_id`; null without an entry. */
  readonly employeeMappingSaleLineId: bigint | null;
  readonly taskAllowBillable: boolean;
  readonly taskSaleLineId: bigint | null;
  readonly taskPricingType: PricingType | false;
  readonly employeeId: bigint | null;
  /** `env.user.employee_id`; used when the timesheet has no employee. */
  readonly userEmployeeId: bigint | null;
  readonly taskPartnerCommercialPartnerId: bigint | null;
  readonly projectMappings: readonly EmployeeMappingRef[];
}

/**
 * `_timesheet_determine_sale_line` (:165-191): the task sale line for task and
 * fixed rates, the employee mapping for employee rates (matched on the
 * employee and the task's commercial partner), the project sale line for
 * lines without a task, and nothing when the task is not billable.
 */
export function determineSaleLine(input: DetermineSaleLineInput): bigint | null {
  if (input.taskId === null) {
    if (input.projectPricingType === 'employee_rate' && input.employeeMappingSaleLineId) {
      return input.employeeMappingSaleLineId;
    }
    if (input.projectSaleLineId) {
      return input.projectSaleLineId;
    }
  }
  if (input.taskAllowBillable && input.taskSaleLineId) {
    if (input.taskPricingType === 'task_rate' || input.taskPricingType === 'fixed_rate') {
      return input.taskSaleLineId;
    }
    // pricing_type = 'employee_rate'
    const employeeId = input.employeeId ?? input.userEmployeeId;
    for (const mapping of input.projectMappings) {
      if (
        mapping.employeeId === employeeId &&
        mapping.orderPartnerCommercialPartnerId === input.taskPartnerCommercialPartnerId
      ) {
        return mapping.saleLineId;
      }
    }
    return input.taskSaleLineId;
  }
  return null;
}

/**
 * `_compute_so_line` (:73-77): only a saved, not manually edited, not yet
 * billed timesheet gets a computed sale line; the project must allow billing.
 * Returns `undefined` when the timesheet is left untouched.
 */
export function computeSoLineValue(values: {
  readonly hasProject: boolean;
  readonly isSoLineEdited: boolean;
  readonly isNotBilled: boolean;
  readonly projectAllowBillable: boolean;
  readonly determinedSaleLineId: bigint | null;
}): bigint | null | undefined {
  if (!values.hasProject || values.isSoLineEdited || !values.isNotBilled) {
    return undefined;
  }
  return values.projectAllowBillable ? values.determinedSaleLineId : null;
}

/** `_compute_order_id` (:79-83): a timesheet with a project follows its sale line's order. */
export function computeTimesheetOrderId(values: {
  readonly hasProject: boolean;
  readonly soLineOrderId: bigint | null;
}): bigint | null | undefined {
  return values.hasProject ? values.soLineOrderId : undefined;
}

/** `_compute_product_id` (:85-89): a timesheet with a project and sale line follows its product. */
export function computeTimesheetProductId(values: {
  readonly hasProject: boolean;
  readonly soLineProductId: bigint | null;
}): bigint | null | undefined {
  if (!values.hasProject || values.soLineProductId === null) {
    return undefined;
  }
  return values.soLineProductId;
}

/**
 * `_check_timesheet_can_be_billed` (:121-122): the sale line is one of the
 * project's employee mappings, the task's sale line or the project's.
 * Odoo's recordset membership treats an empty sale line as contained in any
 * recordset; this port returns false for an empty sale line (see the ledger).
 */
export function checkTimesheetCanBeBilled(values: {
  readonly soLineId: bigint | null;
  readonly projectMappingSaleLineIds: readonly bigint[];
  readonly taskSaleLineId: bigint | null;
  readonly projectSaleLineId: bigint | null;
}): boolean {
  if (values.soLineId === null) {
    return false;
  }
  return (
    values.projectMappingSaleLineIds.includes(values.soLineId) ||
    values.taskSaleLineId === values.soLineId ||
    values.projectSaleLineId === values.soLineId
  );
}

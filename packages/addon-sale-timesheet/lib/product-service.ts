// Pure ports of the sale_timesheet product service decisions.
// Source: odoo-old/addons/sale_timesheet/models/ (pinned 67611077d3ee)
//   product_template.py
//     _selection_service_policy :14-17
//     _compute_service_upsell_threshold_ratio :29-42
//     _compute_visible_reinvoice_policy :44-49
//     _prepare_invoicing_tooltip :51-54
//     _onchange_service_fields :56-71
//     _get_service_to_general_map :73-79
//     _get_onchange_service_policy_updates :81-90
//     _unlink_except_master_data / write :114-130
//   product_product.py
//     _is_delivered_timesheet :10-14
//     _onchange_service_fields :16-32
// Recordsets, defaults lookups, translations and the ORM stay with the caller.

/** `_selection_service_policy` (product_template.py:14-17): inserted at index 1. */
export function selectionServicePolicy(
  base: readonly (readonly [string, string])[],
): readonly (readonly [string, string])[] {
  const result = [...base];
  result.splice(1, 0, ['delivered_timesheet', 'Based on Timesheets'] as const);
  return result;
}

/**
 * `_compute_service_upsell_threshold_ratio` (product_template.py:29-42): a
 * ratio label only for a unit sold as units whose factor differs from the hour
 * factor; otherwise Odoo's False.
 */
export function computeServiceUpsellThresholdRatio(values: {
  readonly uomId: bigint | null;
  readonly uomFactor: number;
  readonly uomName: string;
  readonly unitUomId: bigint;
  readonly hourUomFactor: number;
  readonly companyTimesheetEncodeUomId: bigint | null;
  readonly companyTimesheetEncodeUomFactor: number;
  readonly companyTimesheetEncodeUomName: string;
  readonly envCompanyTimesheetEncodeUomId: bigint | null;
  readonly envCompanyTimesheetEncodeUomFactor: number;
  readonly envCompanyTimesheetEncodeUomName: string;
}): string | null {
  if (values.uomId === null || values.uomId !== values.unitUomId) return null;
  if (values.hourUomFactor === values.uomFactor) return null;
  const useCompanyUom = values.companyTimesheetEncodeUomId !== null;
  const encodeFactor = useCompanyUom
    ? values.companyTimesheetEncodeUomFactor
    : values.envCompanyTimesheetEncodeUomFactor;
  const encodeName = useCompanyUom
    ? values.companyTimesheetEncodeUomName
    : values.envCompanyTimesheetEncodeUomName;
  const ratio = (encodeFactor / values.hourUomFactor).toFixed(2);
  return `(1 ${values.uomName} = ${ratio} ${encodeName})`;
}

/** `_compute_visible_reinvoice_policy` (product_template.py:44-49). */
export function computeVisibleReinvoicePolicy(values: {
  readonly hasGroup: boolean;
  readonly visibleReinvoicePolicy: boolean;
}): boolean {
  return values.visibleReinvoicePolicy || values.hasGroup;
}

export const INVOICING_TOOLTIP_TIMESHEET = 'Invoice based on timesheets (delivered quantity).';

/** `_prepare_invoicing_tooltip` (product_template.py:51-54). */
export function prepareInvoicingTooltip(values: {
  readonly servicePolicy: string | null;
  readonly baseTooltip: string;
}): string {
  return values.servicePolicy === 'delivered_timesheet'
    ? INVOICING_TOOLTIP_TIMESHEET
    : values.baseTooltip;
}

export interface ServiceFieldsOnchangeInput {
  readonly productType: string;
  readonly serviceType: string | null;
  readonly servicePolicy: string | null;
  /** `record._origin.service_policy`; null on a new record. */
  readonly originServicePolicy: string | null;
  readonly originUomId: bigint | null;
  /** The model's default UoM from ir.default; null when none. */
  readonly defaultUomId: bigint | null;
  readonly defaultUomIsTime: boolean;
  readonly hourUomId: bigint;
  /** `default_get(['uom_id'])` fallback for a new record. */
  readonly defaultGetUomId: bigint | null;
}

/**
 * `_onchange_service_fields` (product_template.py:56-71, product_product.py:
 * 16-32): a timesheet service whose policy changed takes the default UoM when
 * it is a time unit, else the hour; otherwise the origin UoM, the default UoM
 * or the model default is restored.
 */
export function onchangeServiceFields(input: ServiceFieldsOnchangeInput): bigint | null {
  const policyChanged =
    input.originServicePolicy === null || input.servicePolicy !== input.originServicePolicy;
  if (input.productType === 'service' && input.serviceType === 'timesheet' && policyChanged) {
    return input.defaultUomId !== null && input.defaultUomIsTime
      ? input.defaultUomId
      : input.hourUomId;
  }
  if (input.originUomId !== null) return input.originUomId;
  if (input.defaultUomId !== null) return input.defaultUomId;
  return input.defaultGetUomId;
}

/** `_get_service_to_general_map` (product_template.py:73-79). */
export function getServiceToGeneralMap<K extends string, V extends readonly [string, string]>(
  base: Readonly<Record<K, V>>,
): Record<string, readonly [string, string]> {
  return {
    ...base,
    delivered_timesheet: ['delivery', 'timesheet'],
    ordered_prepaid: ['order', 'timesheet'],
  };
}

export interface ServicePolicyUpdates {
  readonly project_id?: false;
  readonly project_template_id?: false;
}

/**
 * `_get_onchange_service_policy_updates` (product_template.py:81-90): a
 * delivered-timesheet tracking clears a project or template that does not
 * allow timesheets.
 */
export function getOnchangeServicePolicyUpdates(values: {
  readonly serviceTracking: string | null;
  readonly servicePolicy: string | null;
  readonly projectId: bigint | null;
  readonly projectAllowTimesheets: boolean;
  readonly projectTemplateId: bigint | null;
  readonly projectTemplateAllowTimesheets: boolean;
}): ServicePolicyUpdates {
  if (
    values.serviceTracking !== null &&
    values.serviceTracking !== 'no' &&
    values.servicePolicy === 'delivered_timesheet'
  ) {
    if (values.projectId !== null && !values.projectAllowTimesheets) {
      return { project_id: false };
    }
    if (values.projectTemplateId !== null && !values.projectTemplateAllowTimesheets) {
      return { project_template_id: false };
    }
  }
  return {};
}

/** `_is_delivered_timesheet` (product_product.py:10-14). */
export function isDeliveredTimesheet(values: {
  readonly type: string;
  readonly servicePolicy: string | null;
}): boolean {
  return values.type === 'service' && values.servicePolicy === 'delivered_timesheet';
}

export const MASTER_TIMESHEET_PRODUCT_ERROR =
  'The %(product_name)s product is required by the Timesheets app and cannot be archived, deleted nor linked to a company.';

/**
 * `_unlink_except_master_data` / `write` guards (product_template.py:114-130,
 * product_product.py:43-58): the error when the master timesheet product is
 * archived, deleted or linked to a company; null otherwise.
 */
export function getMasterDataError(values: {
  readonly isMasterTimesheetProduct: boolean;
  readonly productName: string;
  readonly archive?: boolean;
  readonly companyId?: bigint | null;
}): string | null {
  if (!values.isMasterTimesheetProduct) return null;
  const isArchived = values.archive === true;
  const isCompanyLinked = values.companyId !== undefined && values.companyId !== null;
  if (!isArchived && !isCompanyLinked) return null;
  return MASTER_TIMESHEET_PRODUCT_ERROR.replace('%(product_name)s', values.productName);
}

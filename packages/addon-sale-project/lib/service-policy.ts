// Pure service-policy and project-link decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/product_template.py
//   _selection_service_policy       :10-20
//   _compute_service_policy         :49-54
//   _compute_task_template          :56-60
//   _prepare_service_tracking_tooltip:66-82
//   _prepare_invoicing_tooltip      :84-89
//   _get_service_to_general_map     :91-97
//   _get_general_to_service_map     :99-100
//   _get_service_to_general         :102-103
//   _get_general_to_service         :105-107
//   _inverse_service_policy         :109-113
//   _check_project_and_template     :115-127
//   _onchange_service_tracking      :129-137
//   write                           :139-145
//   _get_saleable_tracking_types    :147-151
// and models/product_product.py:9-31 (same onchange, inverse and write).
// Translated labels and the ORM writes stay in the caller: the port returns
// value lists, code descriptors and the values a write would set.

import { SALEABLE_SERVICE_TRACKING_TYPES, SERVICE_TO_GENERAL_MAP } from './fields';

/** Values of the service policy selection, in declaration order (:11-20). */
export function getServicePolicyValues(milestoneFeatureEnabled: boolean): string[] {
  const values = ['ordered_prepaid', 'delivered_manual'];
  if (milestoneFeatureEnabled) {
    values.splice(1, 0, 'delivered_milestones');
  }
  return values;
}

/** (invoice policy, service type) for a service policy; both false if unknown. */
export interface ServiceGeneralValues {
  readonly invoicePolicy: string | false;
  readonly serviceType: string | false;
}

/** `_get_service_to_general` (:102-103). */
export function getServiceToGeneral(servicePolicy: string): ServiceGeneralValues {
  const pair = SERVICE_TO_GENERAL_MAP[servicePolicy];
  return pair
    ? { invoicePolicy: pair[0], serviceType: pair[1] }
    : { invoicePolicy: false, serviceType: false };
}

/** `_get_general_to_service` (:105-107): the service policy or false. */
export function getGeneralToService(invoicePolicy: string, serviceType: string): string | false {
  for (const [servicePolicy, pair] of Object.entries(SERVICE_TO_GENERAL_MAP)) {
    if (pair[0] === invoicePolicy && pair[1] === serviceType) {
      return servicePolicy;
    }
  }
  return false;
}

/**
 * `_compute_service_policy` (:49-54): the policy matching the invoice policy
 * and service type, defaulting to ordered_prepaid for service products.
 */
export function computeServicePolicy(
  invoicePolicy: string,
  serviceType: string,
  productType: string,
): string | false {
  const servicePolicy = getGeneralToService(invoicePolicy, serviceType);
  if (!servicePolicy && productType === 'service') {
    return 'ordered_prepaid';
  }
  return servicePolicy;
}

/** `_compute_task_template` (:56-60): clear a template from another project. */
export function computeTaskTemplateId(
  taskTemplateProjectId: bigint | null,
  projectId: bigint | null,
): bigint | null {
  if (taskTemplateProjectId !== null && taskTemplateProjectId !== projectId) {
    return null;
  }
  return taskTemplateProjectId;
}

export type ProjectTemplateErrorCode =
  | 'not_generating_project'
  | 'global_task_with_template'
  | 'project_with_global_project';

/** A failed constraint: the code and the product the caller names in its message. */
export interface ProjectTemplateError {
  readonly code: ProjectTemplateErrorCode;
  readonly productName: string;
}

export interface ProjectTemplateCheckInput {
  readonly serviceTracking: string;
  readonly projectId: bigint | null;
  readonly projectTemplateId: bigint | null;
  readonly productName: string;
}

/**
 * `_check_project_and_template` (:115-127): which project fields are invalid
 * for the service tracking. Odoo raises a translated ValidationError; the
 * port returns the failing check.
 */
export function checkProjectAndTemplate(
  input: ProjectTemplateCheckInput,
): ProjectTemplateError | null {
  const { serviceTracking, projectId, projectTemplateId, productName } = input;
  if (serviceTracking === 'no' && (projectId || projectTemplateId)) {
    return { code: 'not_generating_project', productName };
  }
  if (serviceTracking === 'task_global_project' && projectTemplateId) {
    return { code: 'global_task_with_template', productName };
  }
  if ((serviceTracking === 'task_in_project' || serviceTracking === 'project_only') && projectId) {
    return { code: 'project_with_global_project', productName };
  }
  return null;
}

export interface ServiceTrackingValues {
  readonly projectId: bigint | null;
  readonly projectTemplateId: bigint | null;
}

/** `_onchange_service_tracking` (:129-137), shared by product and variant. */
export function applyServiceTrackingOnchange(
  serviceTracking: string,
  values: ServiceTrackingValues,
): ServiceTrackingValues {
  if (serviceTracking === 'no') {
    return { projectId: null, projectTemplateId: null };
  }
  if (serviceTracking === 'task_global_project') {
    return { ...values, projectTemplateId: null };
  }
  if (serviceTracking === 'task_in_project' || serviceTracking === 'project_only') {
    return { ...values, projectId: null };
  }
  return values;
}

/** The fields `write` normalizes when the product stops being a service (:139-145). */
export interface ProductTypeWriteValues {
  readonly productType: string;
  readonly serviceTracking?: string;
  readonly projectId?: bigint | null;
}

/** `write` (:139-145): a non-service type forces no tracking and no project. */
export function normalizeProductTypeWrite(values: ProductTypeWriteValues): ProductTypeWriteValues {
  if (values.productType === 'service') {
    return values;
  }
  return { ...values, serviceTracking: 'no', projectId: null };
}

export type ServiceTrackingTooltipCode =
  | 'task_global_project'
  | 'project_only'
  | 'task_in_project'
  | 'no';

/**
 * `_prepare_service_tracking_tooltip` (:66-82): the tooltip code for the
 * tracking, or null when Odoo falls back to its parent implementation.
 */
export function prepareServiceTrackingTooltipCode(
  serviceTracking: string,
): ServiceTrackingTooltipCode | null {
  switch (serviceTracking) {
    case 'task_global_project':
    case 'project_only':
    case 'task_in_project':
    case 'no':
      return serviceTracking;
    default:
      return null;
  }
}

/**
 * `_prepare_invoicing_tooltip` (:84-89): milestones have their own tooltip;
 * ordered_prepaid and delivered_manual fall back to the parent.
 */
export function prepareInvoicingTooltipCode(servicePolicy: string): 'delivered_milestones' | null {
  return servicePolicy === 'delivered_milestones' ? 'delivered_milestones' : null;
}

/** `_inverse_service_policy` (:109-113), also used by the variant (:19-23). */
export function inverseServicePolicy(servicePolicy: string): ServiceGeneralValues {
  return servicePolicy
    ? getServiceToGeneral(servicePolicy)
    : { invoicePolicy: false, serviceType: false };
}

/** `_get_saleable_tracking_types` (:147-151). */
export function getSaleableTrackingTypes(base: readonly string[]): string[] {
  return [...base, ...SALEABLE_SERVICE_TRACKING_TYPES];
}

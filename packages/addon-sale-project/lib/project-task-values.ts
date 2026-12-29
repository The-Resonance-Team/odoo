// Pure project/task creation values of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order_line.py
//   _timesheet_create_project_prepare_values   :182-197
//   _timesheet_create_project_account_vals     :246-249
//   _timesheet_create_task_prepare_values      :251-275
//   _prepare_task_template_vals                :281-298
// The caller creates the project or task from these values; no ORM field
// object is involved.

import { computeBaseProjectName, computeTaskTitleAndDescription } from './naming';
import { convertQtyCompanyHours, getProductServicePolicy } from './sale-order-line';

export interface ProjectValuesInput {
  readonly clientOrderRef: string | null;
  readonly orderName: string;
  readonly partnerCompanyName: string;
  readonly orderState: string;
  readonly saleLineId: bigint;
  /** The context account, the order's project account, or a created one. */
  readonly analyticAccountId: bigint | null;
  readonly partnerId: bigint | null;
  readonly companyId: bigint | null;
  readonly projectTemplateUserId: bigint | null;
}

export interface ProjectValues {
  readonly name: string;
  readonly accountId: bigint | null;
  readonly partnerId: bigint | null;
  readonly active: true;
  readonly companyId: bigint | null;
  readonly allowBillable: true;
  readonly userId: bigint | null;
  readonly saleLineId?: bigint;
}

/** `_timesheet_create_project_prepare_values` (:182-197). */
export function prepareProjectValues(input: ProjectValuesInput): ProjectValues {
  const values: ProjectValues = {
    name: computeBaseProjectName(input.clientOrderRef, input.orderName, input.partnerCompanyName),
    accountId: input.analyticAccountId,
    partnerId: input.partnerId,
    active: true,
    companyId: input.companyId,
    allowBillable: true,
    userId: input.projectTemplateUserId,
  };
  if (input.orderState !== 'draft') {
    return { ...values, saleLineId: input.saleLineId };
  }
  return values;
}

/**
 * `_timesheet_create_project_account_vals` (:246-249): the project's analytic
 * accounts of the other plans, keyed by their plan column fields.
 */
export function getProjectAccountVals(
  planFieldNames: readonly string[],
  accountIdByField: ReadonlyMap<string, bigint | null>,
): Record<string, bigint> {
  const values: Record<string, bigint> = {};
  for (const fieldName of planFieldNames) {
    const accountId = accountIdByField.get(fieldName);
    if (fieldName !== 'account_id' && accountId) {
      values[fieldName] = accountId;
    }
  }
  return values;
}

/** `search_count` guard of the single-line short-name branch (:219-224). */
export function countProjectGeneratingLines(
  orderLines: readonly { readonly serviceTracking: string }[],
): number {
  return orderLines.filter(
    (line) => line.serviceTracking === 'project_only' || line.serviceTracking === 'task_in_project',
  ).length;
}

export interface TaskValuesInput {
  readonly project: {
    readonly id: bigint;
    readonly saleLineId: bigint | null;
    readonly companyId: bigint | null;
  };
  readonly order: {
    readonly id: bigint;
    readonly name: string | null;
    readonly partnerId: bigint | null;
  };
  readonly saleLine: {
    readonly id: bigint;
    readonly name: string | null;
    readonly productDisplayName: string;
    readonly productServiceType: string;
    readonly productUomQty: number;
  };
}

export interface TaskValues {
  readonly name: string;
  readonly allocatedHours: number;
  readonly partnerId: bigint | null;
  readonly description: string;
  readonly projectId: bigint;
  readonly saleLineId: bigint;
  readonly saleOrderId: bigint;
  readonly companyId: bigint | null;
  readonly userIds: false;
}

/** `_timesheet_create_task_prepare_values` (:251-275). */
export function prepareTaskValues(input: TaskValuesInput): TaskValues {
  const { title, description } = computeTaskTitleAndDescription(
    input.saleLine.name,
    input.saleLine.productDisplayName,
  );
  const allocatedHours =
    input.saleLine.productServiceType === 'milestones'
      ? 0
      : convertQtyCompanyHours(input.saleLine.productUomQty);
  return {
    name: input.project.saleLineId ? title : `${input.order.name || ''} - ${title}`,
    allocatedHours,
    partnerId: input.order.partnerId,
    description,
    projectId: input.project.id,
    saleLineId: input.saleLine.id,
    saleOrderId: input.order.id,
    companyId: input.project.companyId,
    userIds: false,
  };
}

export interface TaskTemplateValuesInput {
  readonly template: {
    readonly id: bigint;
    readonly name: string;
    readonly allocatedHours: number;
  };
  readonly project: {
    readonly id: bigint;
    readonly partnerCommercialCompanyName: string | null;
  };
  readonly order: {
    readonly id: bigint;
    readonly name: string | null;
    readonly partnerCommercialCompanyName: string;
  };
  readonly saleLineId: bigint;
  readonly orderLines: readonly {
    readonly taskTemplateId: bigint | null;
    readonly servicePolicy: string;
    readonly convertedQty: number;
  }[];
}

export interface TaskTemplateValues {
  readonly name: string;
  readonly allocatedHours: number;
  readonly projectId: bigint;
  readonly saleLineId: bigint;
  readonly saleOrderId: bigint;
}

/**
 * `_prepare_task_template_vals` (:281-298): the template's hours win;
 * otherwise the quantities of the order lines using that template with a
 * service policy the addon accepts are summed.
 */
export function prepareTaskTemplateValues(input: TaskTemplateValuesInput): TaskTemplateValues {
  const acceptedPolicies = getProductServicePolicy();
  const allocatedHours = input.template.allocatedHours
    ? input.template.allocatedHours
    : input.orderLines
        .filter(
          (line) =>
            line.taskTemplateId === input.template.id &&
            acceptedPolicies.includes(line.servicePolicy),
        )
        .reduce((sum, line) => sum + line.convertedQty, 0);
  return {
    name: `${input.order.name} - ${input.project.partnerCommercialCompanyName ?? input.order.partnerCommercialCompanyName} - ${input.template.name}`,
    allocatedHours,
    projectId: input.project.id,
    saleLineId: input.saleLineId,
    saleOrderId: input.order.id,
  };
}

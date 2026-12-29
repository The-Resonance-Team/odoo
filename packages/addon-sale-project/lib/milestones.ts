// Pure milestone/sale-line quantity decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/project_milestone.py :10-54
// and models/sale_order_line.py :73-93.
// Searches and ORM writes stay in the caller: these functions compute the
// values from already-read rows.

import { floatIsZero } from '@odoo/addon-uom';

/** `_compute_quantity_percentage` (project_milestone.py:39-42). */
export function computeQuantityPercentage(
  productUomQty: number,
  saleLineProductUomQty: number,
): number {
  return saleLineProductUomQty ? productUomQty / saleLineProductUomQty : 0;
}

/** `_compute_product_uom_qty` (project_milestone.py:44-50). */
export function computeProductUomQty(
  quantityPercentage: number,
  saleLineProductUomQty: number,
): number {
  return quantityPercentage ? quantityPercentage * saleLineProductUomQty : saleLineProductUomQty;
}

/**
 * `_prepare_qty_delivered` (sale_order_line.py:77-93): the delivered quantity
 * of a milestone line is the sum of its reached milestones' percentages times
 * the ordered quantity. A line without reached milestones gets 0.
 */
export function computeMilestonesQtyDelivered(
  productUomQty: number,
  reachedQuantityPercentages: readonly number[],
): number {
  const percentageSum = reachedQuantityPercentages.reduce((sum, value) => sum + value, 0);
  return percentageSum * productUomQty;
}

/** `all(float_is_zero(milestone.quantity_percentage, 2))` (sale_order_line.py:432). */
export function allMilestonePercentagesZero(percentages: readonly number[]): boolean {
  return percentages.every((percentage) => floatIsZero(percentage, { precisionDigits: 2 }));
}

/** One sale order line candidate for the milestone default. */
export interface MilestoneSaleLineCandidate {
  readonly id: bigint;
  /** `qty_delivered_method`; only 'milestones' lines match. */
  readonly qtyDeliveredMethod: string;
  readonly orderId: bigint | null;
}

export interface MilestoneDefaultInput {
  /** `context.get('default_sale_line_id')`. */
  readonly defaultSaleLineId: bigint | null;
  /** `context.get('default_project_id')`. */
  readonly defaultProjectId: bigint | null;
  /** The project's `sale_order_id`; only read with a default project. */
  readonly projectSaleOrderId: bigint | null;
  /** The searched sale order lines, in search order. */
  readonly saleLines: readonly MilestoneSaleLineCandidate[];
}

/**
 * `_default_sale_line_id` (project_milestone.py:10-25): a default sale line is
 * kept only when it is a milestones line; otherwise the first milestones line
 * of the project's sale order is used. Each Odoo branch is a `search(..., limit=1)`,
 * so the first matching candidate wins.
 */
export function selectDefaultMilestoneSaleLine(input: MilestoneDefaultInput): bigint | null {
  if (input.defaultSaleLineId !== null) {
    const match = input.saleLines.find(
      (line) => line.id === input.defaultSaleLineId && line.qtyDeliveredMethod === 'milestones',
    );
    return match?.id ?? null;
  }
  if (input.defaultProjectId === null) {
    return null;
  }
  const match = input.saleLines.find(
    (line) => line.orderId === input.projectSaleOrderId && line.qtyDeliveredMethod === 'milestones',
  );
  return match?.id ?? null;
}

/** `_get_fields_to_export` (project_milestone.py:52-54). */
export function getMilestoneFieldsToExport(base: readonly string[]): string[] {
  return [...base, 'allow_billable', 'quantity_percentage', 'sale_line_display_name'];
}

/** One milestone of the project the sale line is handled on. */
export interface MilestoneHandlingMilestone {
  readonly id: bigint;
  readonly saleLineId: bigint | null;
  readonly quantityPercentage: number;
}

export interface MilestoneHandlingInput {
  /** `product_id.service_policy`. */
  readonly servicePolicy: string;
  /** `self.project_id.allow_milestones`. */
  readonly saleLineProjectAllowMilestones: boolean;
  /** `project.milestone_ids` of the project passed to the handler. */
  readonly projectMilestones: readonly MilestoneHandlingMilestone[];
  readonly productUomQty: number;
  /** `self.label`. */
  readonly label: string;
  readonly saleLineId: bigint;
  /** The project passed to the handler; may be empty in Odoo. */
  readonly projectId: bigint | null;
  readonly orderProjectId: bigint | null;
  readonly taskId: bigint | null;
  readonly taskMilestoneId: bigint | null;
}

/**
 * The decisions of `_handle_milestones` (sale_order_line.py:422-441). Odoo
 * writes them immediately; the port returns what would be written.
 */
export interface MilestoneHandlingPlan {
  readonly setProjectAllowMilestones: boolean;
  /** The project's milestones without a sale line get this sale line. */
  readonly existingMilestoneUpdate: {
    readonly milestoneIds: readonly bigint[];
    readonly saleLineId: bigint;
    /** Only set when every milestone percentage is zero. */
    readonly productUomQty?: number;
  } | null;
  /** Created when no milestone is free. */
  readonly createMilestone: {
    readonly name: string;
    readonly projectId: bigint | null;
    readonly quantityPercentage: 1;
  } | null;
  readonly assignCreatedMilestoneToTask: boolean;
}

/**
 * `_handle_milestones` (sale_order_line.py:422-441): only milestone-invoiced
 * lines act. Free milestones of the project are claimed; when all have a zero
 * percentage the ordered quantity is split between them, otherwise the
 * percentages are kept. Without a free milestone one is created at 100% and
 * linked to the task when the task has none.
 */
export function planMilestoneHandling(input: MilestoneHandlingInput): MilestoneHandlingPlan | null {
  if (input.servicePolicy !== 'delivered_milestones') {
    return null;
  }
  const freeMilestones = input.projectMilestones.filter(
    (milestone) => milestone.saleLineId === null,
  );
  if (freeMilestones.length > 0) {
    const ids = freeMilestones.map((milestone) => milestone.id);
    const percentages = freeMilestones.map((milestone) => milestone.quantityPercentage);
    return {
      setProjectAllowMilestones: !input.saleLineProjectAllowMilestones,
      existingMilestoneUpdate: allMilestonePercentagesZero(percentages)
        ? {
            milestoneIds: ids,
            saleLineId: input.saleLineId,
            productUomQty: input.productUomQty / ids.length,
          }
        : { milestoneIds: ids, saleLineId: input.saleLineId },
      createMilestone: null,
      assignCreatedMilestoneToTask: false,
    };
  }
  return {
    setProjectAllowMilestones: !input.saleLineProjectAllowMilestones,
    existingMilestoneUpdate: null,
    createMilestone: {
      name: input.label,
      projectId: input.projectId ?? input.orderProjectId,
      quantityPercentage: 1,
    },
    assignCreatedMilestoneToTask: input.taskId !== null && input.taskMilestoneId === null,
  };
}

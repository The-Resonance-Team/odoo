// Pure port of Odoo 20 mrp_subcontracting MO overview report behavior.
// Source: odoo-old/addons/mrp_subcontracting/report/mrp_report_mo_overview.py
// (pinned 67611077d3ee). Recordsets, translations and the report rendering
// stay with the caller.

import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

/**
 * _include_pdf_specifics (mrp_report_mo_overview.py:8-12): a subcontracting
 * summary with availabilities adds one footer column.
 */
export function footerColspan(
  base: number,
  showAvailabilities: boolean,
  isSubcontract: boolean,
): number {
  return showAvailabilities && isSubcontract ? base + 1 : base;
}

/** _get_mo_summary (mrp_report_mo_overview.py:14-18): the summary is subcontract with a subcontractor. */
export function moSummaryIsSubcontract(subcontractorId: bigint | null): boolean {
  return subcontractorId !== null;
}

/**
 * _should_get_component_replenishment (mrp_report_mo_overview.py:20-24): a
 * subcontracted component on a make-to-stock rule gets no warehouse
 * replenishment.
 */
export function shouldGetComponentReplenishment(
  subcontractorId: bigint | null,
  procureMethod: string,
): boolean {
  return !(subcontractorId !== null && procureMethod === 'make_to_stock');
}

export interface ComponentsReplenishmentInput {
  readonly subcontractorId: bigint | null;
  readonly productionState: string;
  readonly componentCount: number;
}

/** The guard of _get_components_data (mrp_report_mo_overview.py:26-30). */
export function shouldComputeWarehouseReplenishment(input: ComponentsReplenishmentInput): boolean {
  return (
    input.subcontractorId !== null && input.productionState !== 'done' && input.componentCount > 0
  );
}

export interface ReplenishmentSummary {
  readonly model: string;
}

export interface ComponentSummaryUpdate {
  readonly state: 'to_order';
  readonly formattedState: 'To Order';
}

/**
 * The summary update of _get_components_data (mrp_report_mo_overview.py:39-44):
 * the first replenishment being a to-order line marks the component.
 */
export function componentSummaryUpdate(
  replenishments: readonly { readonly summary: ReplenishmentSummary }[],
): ComponentSummaryUpdate | null {
  if (replenishments[0]?.summary.model !== 'to_order') return null;
  return { state: 'to_order', formattedState: 'To Order' };
}

export interface ComponentMoveQuantitiesInput {
  readonly productFreeQty: number;
  readonly productQtyAvailable: number;
  readonly productUom: UnitOfMeasure;
  readonly moveUom: UnitOfMeasure;
  /** 'Product Unit' decimal precision for the conversion rounding. */
  readonly digits: number;
}

export interface ComponentMoveQuantities {
  readonly subcontractFreeQty: number;
  readonly subcontractQtyOnHand: number;
}

/**
 * _format_component_move (mrp_report_mo_overview.py:52-63): the free and
 * on-hand quantities of the component at the production location, converted to
 * the move UoM; the free quantity is clamped to zero.
 */
export function formatComponentMoveQuantities(
  input: ComponentMoveQuantitiesInput,
): ComponentMoveQuantities {
  return {
    subcontractFreeQty: computeQuantity(
      input.productUom,
      Math.max(input.productFreeQty, 0),
      input.moveUom,
      { digits: input.digits },
    ),
    subcontractQtyOnHand: computeQuantity(
      input.productUom,
      input.productQtyAvailable,
      input.moveUom,
      { digits: input.digits },
    ),
  };
}

/** The receipt branch of _format_component_move (mrp_report_mo_overview.py:55-58). */
export function shouldCheckComponentReceipt(
  subcontractorId: bigint | null,
  procureMethod: string,
): boolean {
  return subcontractorId !== null && procureMethod !== 'make_to_stock';
}

export interface LocationIdsInput {
  readonly subcontractorId: bigint | null;
  /** The warehouse_location context flag. */
  readonly warehouseLocation: boolean;
  /** production.picking_ids[0].location_id, or null. */
  readonly firstPickingLocationId: bigint | null;
  /** Ids in the subtree of production.location_src_id. */
  readonly locationSrcChildIds: readonly bigint[];
  readonly baseIds: readonly bigint[];
}

/**
 * _get_location_ids (mrp_report_mo_overview.py:65-70): for a subcontractor the
 * locations are the picking's (warehouse context) or the production source
 * subtree; otherwise the base result.
 */
export function getSubcontractLocationIds(input: LocationIdsInput): readonly bigint[] {
  if (input.subcontractorId === null) return input.baseIds;
  if (input.warehouseLocation) {
    return input.firstPickingLocationId === null ? [] : [input.firstPickingLocationId];
  }
  return input.locationSrcChildIds;
}

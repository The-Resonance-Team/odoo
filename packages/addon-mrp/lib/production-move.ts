// Plain-value view of the mrp.production fields read by the move computes.
// Source: odoo-old/addons/mrp/models/mrp_production.py (each ported method
// cites its lines in move-raw.ts and move-finished.ts).
//
// Relations are ids (bigint) or null; datetimes are Date instants on Odoo's
// naive-UTC timeline. No recordset, ORM cache or database is involved.

import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface ProductionMoveRefs {
  /** production.id. */
  readonly id: bigint | null;
  /** production.name (the MO reference). */
  readonly name: string;
  /** production.origin (the source document), or null. */
  readonly origin: string | null;
  /** production.orderpoint_id, or null. */
  readonly orderpointId: bigint | null;
  /** production.date_start. */
  readonly dateStart: Date;
  /** production.date_finished, or null. */
  readonly dateFinished: Date | null;
  /** production.date_deadline, or null. */
  readonly dateDeadline: Date | null;
  /** production.picking_type_id, or null. */
  readonly pickingTypeId: bigint | null;
  /** production.location_src_id (components), or null. */
  readonly locationSrcId: bigint | null;
  /** production.location_dest_id (finished products), or null. */
  readonly locationDestId: bigint | null;
  /** product_id.with_company(company_id).property_stock_production, or null. */
  readonly productionLocationId: bigint | null;
  /** production.production_group_id, or null. */
  readonly productionGroupId: bigint | null;
  /** production.company_id, or null. */
  readonly companyId: bigint | null;
  /** production.reference_ids. */
  readonly referenceIds: readonly bigint[];
  /** production.propagate_cancel. */
  readonly propagateCancel: boolean;
  /** location_src_id.warehouse_id (raw moves), or null. */
  readonly sourceWarehouseId: bigint | null;
  /** location_dest_id.warehouse_id (finished moves), or null. */
  readonly destWarehouseId: bigint | null;
}

/** One mrp.bom.line as plain values. */
export interface BomLineRef {
  readonly id: bigint;
  readonly sequence: number;
  readonly productId: bigint;
  /** mrp.bom.line.product_qty, in the line UoM. */
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
  readonly operationId: bigint | null;
  /** mrp.bom.line.child_bom_id, or null. */
  readonly childBomId: bigint | null;
  /** child_bom_id.type ('normal', 'phantom', ...), or null. */
  readonly childBomType: string | null;
  /** product_id.type. */
  readonly productType: string;
}

/** One mrp.bom as plain values. */
export interface BomRef {
  readonly id: bigint;
  /** mrp.bom.product_qty, the batch size. */
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
  readonly lines: readonly BomLineRef[];
}

export interface ProductionMoveOrigin {
  readonly name: string;
  readonly origin: string | null;
  readonly orderpointId: bigint | null;
}

/**
 * _get_origin (mrp_production.py:1506-1511): the MO reference, or the
 * orderpoint source document followed by it.
 */
export function getProductionMoveOrigin(production: ProductionMoveOrigin): string {
  if (production.orderpointId !== null && production.origin) {
    return `${production.origin},${production.name}`;
  }
  return production.name;
}

// Pure parts of pos_stock's `stock.warehouse` extension: the PoS operation
// type's sequence and picking-type values, and the plan for warehouses that
// still miss one.

export interface PosSequenceValues {
  name: string;
  prefix: string;
  padding: number;
  company_id: number;
}

/** `_get_sequence_values`: "<warehouse> Picking POS", prefix "<code>/POS/". */
export function computePosSequenceValues(input: {
  warehouseName: string;
  warehouseCode: string;
  companyId: number;
}): PosSequenceValues {
  return {
    name: `${input.warehouseName} Picking POS`,
    prefix: `${input.warehouseCode}/POS/`,
    padding: 5,
    company_id: input.companyId,
  };
}

/** `_get_picking_type_update_values`: the PoS type delivers from stock. */
export function computePickingTypeUpdateValues(
  lotStockId: number,
): Record<string, { default_location_src_id: number }> {
  return { pos_type_id: { default_location_src_id: lotStockId } };
}

export interface PosPickingTypeCreateValues {
  name: 'PoS Orders';
  code: 'outgoing';
  default_location_src_id: number;
  default_location_dest_id: number;
  sequence: number;
  company_id: number;
}

/** `_get_picking_type_create_values`: the PoS outgoing type and next sequence. */
export function computePickingTypeCreateValues(input: {
  maxSequence: number;
  lotStockId: number;
  customerLocationId: number;
  companyId: number;
}): {
  pos_type_id: PosPickingTypeCreateValues;
  maxSequence: number;
} {
  return {
    pos_type_id: {
      name: 'PoS Orders',
      code: 'outgoing',
      default_location_src_id: input.lotStockId,
      default_location_dest_id: input.customerLocationId,
      sequence: input.maxSequence + 1,
      company_id: input.companyId,
    },
    maxSequence: input.maxSequence + 2,
  };
}

/** `_create_missing_pos_picking_types`: warehouses without a PoS type. */
export function planMissingPosPickingTypes(
  warehouses: readonly { id: number; posTypeId: number | null }[],
): number[] {
  return warehouses.filter((warehouse) => !warehouse.posTypeId).map((warehouse) => warehouse.id);
}

// Pure ports of Odoo 20 repair warehouse/picking-type/rule value builders
// (addons/repair/models/stock_warehouse.py).
//
// Sources (pinned odoo-old 67611077d3ee):
//   _get_sequence_values (:15-26)
//   _get_picking_type_create_values (:28-55)
//   _get_picking_type_update_values (:57-65)
//   _generate_global_route_rules_values (:82-107)

export interface RepairSequenceValuesInput {
  readonly warehouseName: string;
  readonly warehouseCode: string;
  readonly companyId: bigint;
}

/** _get_sequence_values (:15-26). */
export function buildRepairSequenceValues(input: RepairSequenceValuesInput): {
  readonly name: string;
  readonly prefix: string;
  readonly padding: number;
  readonly company_id: bigint;
} {
  return {
    name: input.warehouseName + ' Sequence repair',
    prefix: input.warehouseCode + '/RO/',
    padding: 5,
    company_id: input.companyId,
  };
}

export interface RepairPickingTypeCreateInput {
  readonly lotStockId: bigint;
  readonly productionLocationId: bigint;
  readonly scrapLocationId: bigint;
  readonly nextSequence: number;
  readonly companyId: bigint;
}

export interface RepairPickingTypeCreateValues {
  readonly name: string;
  readonly code: 'repair_operation';
  readonly default_location_src_id: bigint;
  readonly default_location_dest_id: bigint;
  readonly default_remove_location_dest_id: bigint;
  readonly default_recycle_location_dest_id: bigint;
  readonly sequence: number;
  readonly company_id: bigint;
  readonly use_create_lots: true;
  readonly use_existing_lots: true;
}

/** _get_picking_type_create_values (:28-55). */
export function buildRepairPickingTypeCreateValues(
  input: RepairPickingTypeCreateInput,
): RepairPickingTypeCreateValues {
  return {
    name: 'Repairs',
    code: 'repair_operation',
    default_location_src_id: input.lotStockId,
    default_location_dest_id: input.productionLocationId,
    default_remove_location_dest_id: input.scrapLocationId,
    default_recycle_location_dest_id: input.lotStockId,
    sequence: input.nextSequence + 1,
    company_id: input.companyId,
    use_create_lots: true,
    use_existing_lots: true,
  };
}

export interface RepairPickingTypeUpdateInput {
  readonly active: boolean;
  readonly warehouseCode: string;
}

/** _get_picking_type_update_values (:57-65). */
export function buildRepairPickingTypeUpdateValues(input: RepairPickingTypeUpdateInput): {
  readonly active: boolean;
  readonly barcode: string;
} {
  return {
    active: input.active,
    barcode: input.warehouseCode.replace(/ /g, '').toUpperCase() + 'RO',
  };
}

export interface RepairRuleValuesInput {
  readonly companyId: bigint;
  readonly routeId: bigint;
  readonly repairTypeDefaultLocationDestId: bigint;
  readonly repairTypeDefaultLocationSrcId: bigint;
  readonly repairTypeId: bigint;
  readonly ruleName: string;
}

/** _generate_global_route_rules_values (:82-107) - the repair_mto_pull_id shape. */
export function buildRepairMtoRuleValues(input: RepairRuleValuesInput): {
  readonly depends: readonly string[];
  readonly create_values: {
    readonly procure_method: 'make_to_order';
    readonly company_id: bigint;
    readonly action: 'pull';
    readonly auto: 'manual';
    readonly route_id: bigint;
    readonly location_dest_id: bigint;
    readonly location_src_id: bigint;
    readonly picking_type_id: bigint;
  };
  readonly update_values: {
    readonly name: string;
    readonly active: true;
  };
} {
  return {
    depends: ['repair_type_id'],
    create_values: {
      procure_method: 'make_to_order',
      company_id: input.companyId,
      action: 'pull',
      auto: 'manual',
      route_id: input.routeId,
      location_dest_id: input.repairTypeDefaultLocationDestId,
      location_src_id: input.repairTypeDefaultLocationSrcId,
      picking_type_id: input.repairTypeId,
    },
    update_values: {
      name: input.ruleName,
      active: true,
    },
  };
}

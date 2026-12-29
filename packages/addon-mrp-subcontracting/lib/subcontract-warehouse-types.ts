// Pure port of the mrp_subcontracting warehouse operation-type, sequence and
// resupply-rule values. Source:
// odoo-old/addons/mrp_subcontracting/models/stock_warehouse.py:142-222 (pinned
// 67611077d3ee).

export interface SubcontractPickingTypeCreateInput {
  readonly companyId: bigint;
  readonly subcontractingLocationId: bigint;
  readonly maxSequence: number;
  /** The translated type names. */
  readonly subcontractingTypeName: string;
  readonly resupplyTypeName: string;
}

export interface SubcontractingTypeCreateValues {
  readonly name: string;
  readonly code: 'mrp_operation';
  readonly useCreateComponentsLots: true;
  readonly sequence: number;
  readonly companyId: bigint;
}

export interface ResupplyTypeCreateValues {
  readonly name: string;
  readonly code: 'internal';
  readonly useCreateLots: false;
  readonly useExistingLots: true;
  readonly defaultLocationDestId: bigint;
  readonly sequence: number;
  readonly printLabel: true;
  readonly companyId: bigint;
}

export interface SubcontractPickingTypeCreateValues {
  readonly subcontractingType: SubcontractingTypeCreateValues;
  readonly resupplyType: ResupplyTypeCreateValues;
  readonly maxSequence: number;
}

/** _get_picking_type_create_values (stock_warehouse.py:142-163). */
export function getSubcontractPickingTypeCreateValues(
  input: SubcontractPickingTypeCreateInput,
): SubcontractPickingTypeCreateValues {
  return {
    subcontractingType: {
      name: input.subcontractingTypeName,
      code: 'mrp_operation',
      useCreateComponentsLots: true,
      sequence: input.maxSequence + 2,
      companyId: input.companyId,
    },
    resupplyType: {
      name: input.resupplyTypeName,
      code: 'internal',
      useCreateLots: false,
      useExistingLots: true,
      defaultLocationDestId: input.subcontractingLocationId,
      sequence: input.maxSequence + 3,
      printLabel: true,
      companyId: input.companyId,
    },
    maxSequence: input.maxSequence + 4,
  };
}

/**
 * _get_sequence_values (stock_warehouse.py:165-184): the sequence prefix is the
 * warehouse code then SBC or RES, suffixed with the existing sequence count
 * when there is one.
 */
export function subcontractSequencePrefix(
  code: string,
  count: number,
  kind: 'SBC' | 'RES',
): string {
  return code + '/' + kind + (count ? String(count) : '') + '/';
}

export interface SubcontractSequenceInput {
  readonly code: string;
  /** ir.sequence rows whose prefix is like code/SBC%/. */
  readonly count: number;
  readonly companyId: bigint;
  readonly subcontractingSequenceName: string;
  readonly resupplySequenceName: string;
}

export interface SequenceValues {
  readonly name: string;
  readonly prefix: string;
  readonly padding: 5;
  readonly companyId: bigint;
}

export interface SubcontractSequenceValues {
  readonly subcontractingType: SequenceValues;
  readonly resupplyType: SequenceValues;
}

export function getSubcontractSequenceValues(
  input: SubcontractSequenceInput,
): SubcontractSequenceValues {
  return {
    subcontractingType: {
      name: input.subcontractingSequenceName,
      prefix: subcontractSequencePrefix(input.code, input.count, 'SBC'),
      padding: 5,
      companyId: input.companyId,
    },
    resupplyType: {
      name: input.resupplySequenceName,
      prefix: subcontractSequencePrefix(input.code, input.count, 'RES'),
      padding: 5,
      companyId: input.companyId,
    },
  };
}

export interface SubcontractPickingTypeUpdateInput {
  readonly subcontractingLocationId: bigint;
  readonly productionLocationId: bigint;
  readonly lotStockId: bigint;
  readonly code: string;
  readonly subcontractingToResupply: boolean;
  readonly active: boolean;
}

export interface SubcontractPickingTypeUpdateValues {
  readonly subcontractingType: {
    readonly active: false;
    readonly defaultLocationSrcId: bigint;
    readonly defaultLocationDestId: bigint;
  };
  readonly resupplyType: {
    readonly defaultLocationSrcId: bigint;
    readonly defaultLocationDestId: bigint;
    readonly barcode: string;
    readonly active: boolean;
  };
}

/** _get_picking_type_update_values (stock_warehouse.py:186-204). */
export function getSubcontractPickingTypeUpdateValues(
  input: SubcontractPickingTypeUpdateInput,
): SubcontractPickingTypeUpdateValues {
  return {
    subcontractingType: {
      active: false,
      defaultLocationSrcId: input.subcontractingLocationId,
      defaultLocationDestId: input.productionLocationId,
    },
    resupplyType: {
      defaultLocationSrcId: input.lotStockId,
      defaultLocationDestId: input.subcontractingLocationId,
      barcode: input.code.replaceAll(' ', '').toUpperCase() + 'RESUP',
      active: input.subcontractingToResupply && input.active,
    },
  };
}

/** _update_global_route_resupply_subcontractor (stock_warehouse.py:59-66). */
export function isGlobalResupplyRouteActive(hasActiveRules: boolean): boolean {
  return hasActiveRules;
}

export interface ResupplyRuleRef {
  readonly pickingTypeId: bigint;
  readonly locationSrcId: bigint;
  readonly locationDestId: bigint;
}

export interface ResupplyRuleCriteria {
  readonly pickingTypeIds: readonly bigint[];
  /** The company's subcontracting location and its internal children. */
  readonly subcontractingLocationIds: readonly bigint[];
}

/**
 * _update_resupply_rules (stock_warehouse.py:206-222): the rules of the given
 * resupply operation types whose source or destination is a subcontracting
 * location.
 */
export function matchesResupplyRule(
  rule: ResupplyRuleRef,
  criteria: ResupplyRuleCriteria,
): boolean {
  if (!criteria.pickingTypeIds.includes(rule.pickingTypeId)) return false;
  return (
    criteria.subcontractingLocationIds.includes(rule.locationSrcId) ||
    criteria.subcontractingLocationIds.includes(rule.locationDestId)
  );
}

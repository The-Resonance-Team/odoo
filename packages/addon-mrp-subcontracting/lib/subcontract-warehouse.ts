// Pure port of Odoo 20 mrp_subcontracting stock.warehouse behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_warehouse.py (pinned
// 67611077d3ee). The warehouse, route, rule and picking-type records and the
// translated labels stay with the caller; these helpers return plain value
// dictionaries and decisions.

export interface SubcontractRoutingInput {
  readonly lotStockId: bigint;
  readonly subcontractingLocationId: bigint;
  readonly resupplyTypeId: bigint;
}

export interface SubcontractRouting {
  readonly locationSrcId: bigint;
  readonly locationDestId: bigint;
  readonly pickingTypeId: bigint;
  readonly action: 'pull';
}

/** get_rules_dict (stock_warehouse.py:48-57): the warehouse subcontract routing. */
export function getSubcontractRouting(input: SubcontractRoutingInput): SubcontractRouting {
  return {
    locationSrcId: input.lotStockId,
    locationDestId: input.subcontractingLocationId,
    pickingTypeId: input.resupplyTypeId,
    action: 'pull',
  };
}

export interface SubcontractRouteValuesInput {
  readonly companyId: bigint;
  /** The formatted, translated route name. */
  readonly routeName: string;
  readonly subcontractingToResupply: boolean;
}

export interface SubcontractRouteValues {
  readonly routeCreateValues: {
    readonly productCategSelectable: false;
    readonly warehouseSelectable: true;
    readonly productSelectable: false;
    readonly companyId: bigint;
    readonly sequence: 10;
    readonly name: string;
  };
  readonly routeUpdateValues: { readonly active: boolean };
  readonly rulesValues: { readonly active: boolean };
}

/** _get_routes_values (stock_warehouse.py:68-92): the subcontracting route entry. */
export function getSubcontractRouteValues(
  input: SubcontractRouteValuesInput,
): SubcontractRouteValues {
  return {
    routeCreateValues: {
      productCategSelectable: false,
      warehouseSelectable: true,
      productSelectable: false,
      companyId: input.companyId,
      sequence: 10,
      name: input.routeName,
    },
    routeUpdateValues: { active: input.subcontractingToResupply },
    rulesValues: { active: input.subcontractingToResupply },
  };
}

export interface SubcontractGlobalRulesInput {
  readonly companyId: bigint;
  readonly lotStockId: bigint;
  readonly subcontractingLocationId: bigint;
  readonly productionLocationId: bigint;
  readonly resupplyTypeId: bigint;
  readonly mtoRouteId: bigint;
  readonly resupplyRouteId: bigint;
  /** The formatted, translated rule names. */
  readonly mtoRuleName: string;
  readonly resupplyRuleName: string;
  readonly subcontractingToResupply: boolean;
}

export interface SubcontractStockRuleValues {
  readonly procureMethod: 'make_to_order';
  readonly companyId: bigint;
  readonly action: 'pull';
  readonly auto: 'manual';
  readonly routeId: bigint;
  readonly name: string;
  readonly locationDestId: bigint;
  readonly locationSrcId: bigint;
  readonly pickingTypeId: bigint;
}

export interface SubcontractGlobalRuleEntry {
  readonly depends: readonly string[];
  readonly createValues: SubcontractStockRuleValues;
  readonly updateValues: { readonly active: boolean };
}

export interface SubcontractGlobalRules {
  readonly subcontractingMtoPull: SubcontractGlobalRuleEntry;
  readonly subcontractingPull: SubcontractGlobalRuleEntry;
}

/** _generate_global_route_rules_values (stock_warehouse.py:94-140). */
export function getSubcontractGlobalRules(
  input: SubcontractGlobalRulesInput,
): SubcontractGlobalRules {
  const updateValues = { active: input.subcontractingToResupply };
  const depends = ['subcontracting_to_resupply'];
  return {
    subcontractingMtoPull: {
      depends,
      createValues: {
        procureMethod: 'make_to_order',
        companyId: input.companyId,
        action: 'pull',
        auto: 'manual',
        routeId: input.mtoRouteId,
        name: input.mtoRuleName,
        locationDestId: input.subcontractingLocationId,
        locationSrcId: input.lotStockId,
        pickingTypeId: input.resupplyTypeId,
      },
      updateValues,
    },
    subcontractingPull: {
      depends,
      createValues: {
        procureMethod: 'make_to_order',
        companyId: input.companyId,
        action: 'pull',
        auto: 'manual',
        routeId: input.resupplyRouteId,
        name: input.resupplyRuleName,
        locationDestId: input.productionLocationId,
        locationSrcId: input.subcontractingLocationId,
        pickingTypeId: input.resupplyTypeId,
      },
      updateValues,
    },
  };
}

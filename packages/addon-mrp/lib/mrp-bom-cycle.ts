// Pure port of Odoo 20 mrp.bom._check_bom_cycle.
// Source: odoo-old/addons/mrp/models/mrp_bom.py:144-192.
// The ORM searches are the caller's: boms_to_check (self plus the BOMs found
// for its component products) and _bom_find (the first BOM per product,
// ordered by sequence, product_id, id) arrive as inputs.

export interface BomCycleLine {
  /** mrp.bom.line.product_id. */
  readonly productId: bigint;
  /**
   * Finished product ids this line applies to, i.e. mrp.bom.line
   * ._skip_bom_line resolved per finished variant. Omitted means the line has
   * no variant restriction and applies to every variant.
   */
  readonly appliesToProductIds?: readonly bigint[];
}

export interface BomCycleBom {
  readonly id: bigint;
  readonly active: boolean;
  /** mrp.bom.product_id, null when the BOM targets the template. */
  readonly productId: bigint | null;
  /** mrp.bom.product_tmpl_id.product_variant_ids. */
  readonly productVariantIds: readonly bigint[];
  readonly lines: readonly BomCycleLine[];
  /** bom_line_ids.bom_product_template_attribute_value_ids is not empty. */
  readonly hasVariantSpecificLines: boolean;
}

export interface BomCycleGraph {
  readonly boms: readonly BomCycleBom[];
  /** Boms checked as `self`: the changed BOM plus the BOMs found for its components. */
  readonly bomIdsToCheck: readonly bigint[];
  /** mrp.bom._bom_find: product id -> first BOM id; a product without a BOM is absent. */
  readonly bomByProduct: ReadonlyMap<bigint, bigint>;
}

export interface BomCycleError {
  /** Finished product ids of the cycle, in Odoo's finished_products order. */
  readonly productIds: readonly bigint[];
}

// Odoo recordset union keeps order and removes duplicates.
function unique(values: readonly bigint[]): bigint[] {
  return [...new Set(values)];
}

function lineApplies(line: BomCycleLine, finishedProductId: bigint): boolean {
  return (
    line.appliesToProductIds === undefined || line.appliesToProductIds.includes(finishedProductId)
  );
}

/**
 * _check_bom_cycle (mrp_bom.py:144-192): walks the BOM graph from every BOM to
 * check and returns the first cycle's finished products, or null. Odoo raises
 * ValidationError with their display names; the caller does the same.
 */
export function findBomCycle(graph: BomCycleGraph): BomCycleError | null {
  const bomById = new Map(graph.boms.map((bom) => [bom.id, bom]));
  // subcomponents_dict: product id -> component products of its BOM.
  const subcomponentsByProduct = new Map<bigint, readonly bigint[]>();

  const subcomponentsOf = (productId: bigint): readonly bigint[] => {
    const cached = subcomponentsByProduct.get(productId);
    if (cached !== undefined) return cached;
    const bomId = graph.bomByProduct.get(productId);
    const bom = bomId === undefined ? undefined : bomById.get(bomId);
    const subcomponents =
      bom === undefined
        ? []
        : unique(
            bom.lines.filter((line) => lineApplies(line, productId)).map((line) => line.productId),
          );
    subcomponentsByProduct.set(productId, subcomponents);
    return subcomponents;
  };

  const checkCycle = (
    components: readonly bigint[],
    finishedProducts: readonly bigint[],
  ): BomCycleError | null => {
    // The first loop raises before any recursion in Odoo; keep that order.
    for (const component of components) {
      if (finishedProducts.includes(component)) return { productIds: finishedProducts };
    }
    for (const component of components) {
      const subcomponents = subcomponentsOf(component);
      if (subcomponents.length > 0) {
        const error = checkCycle(subcomponents, [...finishedProducts, component]);
        if (error !== null) return error;
      }
    }
    return null;
  };

  for (const bomId of graph.bomIdsToCheck) {
    const bom = bomById.get(bomId);
    if (bom === undefined || !bom.active) continue;
    const finishedProducts = bom.productId !== null ? [bom.productId] : bom.productVariantIds;
    if (bom.hasVariantSpecificLines) {
      // grouped_by_components: the same component tuple shares its finished variants.
      const groups = new Map<string, { components: bigint[]; finished: bigint[] }>();
      for (const finished of finishedProducts) {
        const components = unique(
          bom.lines.filter((line) => lineApplies(line, finished)).map((line) => line.productId),
        );
        const key = components.join(',');
        const group = groups.get(key) ?? { components, finished: [] };
        if (!group.finished.includes(finished)) group.finished.push(finished);
        groups.set(key, group);
      }
      for (const group of groups.values()) {
        const error = checkCycle(group.components, group.finished);
        if (error !== null) return error;
      }
    } else {
      const error = checkCycle(unique(bom.lines.map((line) => line.productId)), finishedProducts);
      if (error !== null) return error;
    }
  }
  return null;
}

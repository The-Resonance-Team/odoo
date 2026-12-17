// Pure port of Odoo 20 stock.location computes and constraints.
// Sources: odoo-old/addons/stock/models/stock_location.py.
// Parent/child relations are already-resolved ids and the caller performs the
// ORM search, writes and ValidationError raising; these functions only apply
// Odoo's rules to records the caller supplies.

export interface LocationTreeNode {
  readonly id: bigint;
  readonly name: string;
  readonly usage: string;
  /** stock.location.location_id, the parent location. */
  readonly locationId: bigint | null;
}

export interface CompleteNameInput {
  readonly name: string;
  readonly usage: string;
  /** The parent record when location_id is set, else null/absent. */
  readonly parent?: { readonly completeName: string } | null;
}

/**
 * _compute_complete_name (stock_location.py:129-134): a location with a parent
 * and a non-view usage is named "parent/name"; otherwise it keeps its name.
 */
export function computeCompleteName(input: CompleteNameInput): string {
  const { name, usage, parent } = input;
  if (parent && usage !== 'view') return `${parent.completeName}/${name}`;
  return name;
}

export interface WarehouseViewLocation {
  readonly warehouseId: bigint;
  readonly viewLocationId: bigint;
  /** stock.location.parent_path of the warehouse view location. */
  readonly viewLocationParentPath: string;
}

export interface WarehouseIdInput {
  /** stock.location.parent_path; null/empty for an unsaved record. */
  readonly parentPath: string | null;
  /** stock.warehouse records matching view_location_id parent_of the location. */
  readonly warehouses: readonly WarehouseViewLocation[];
}

/**
 * _compute_warehouse_id (stock_location.py:165-178): among the warehouses whose
 * view location contains the location, the deepest view location wins. The
 * warehouses are sorted by descending view-location parent path and folded into
 * an OrderedDict, so a later warehouse for the same view location overrides the
 * value while keeping the first position. Odoo's parent_of includes the record
 * itself (parent_path ends with its own id), so a location can be a view
 * location. Returns null for Odoo's False.
 */
export function computeWarehouseId(input: WarehouseIdInput): bigint | null {
  if (!input.parentPath) return null;
  const sorted = [...input.warehouses].sort((left, right) => {
    if (left.viewLocationParentPath === right.viewLocationParentPath) return 0;
    return left.viewLocationParentPath > right.viewLocationParentPath ? -1 : 1;
  });
  const warehouseByViewLocation = new Map<bigint, bigint>();
  for (const warehouse of sorted) {
    warehouseByViewLocation.set(warehouse.viewLocationId, warehouse.warehouseId);
  }
  const path = new Set(
    input.parentPath
      .split('/')
      .slice(0, -1)
      .map((part) => BigInt(part)),
  );
  for (const [viewLocationId, warehouseId] of warehouseByViewLocation) {
    if (path.has(viewLocationId)) return warehouseId;
  }
  return null;
}

export function isInSubtree(
  id: bigint,
  rootId: bigint,
  byId: ReadonlyMap<bigint, LocationTreeNode>,
): boolean {
  const seen = new Set<bigint>();
  let current: bigint | null = id;
  while (current !== null && !seen.has(current)) {
    if (current === rootId) return true;
    seen.add(current);
    current = byId.get(current)?.locationId ?? null;
  }
  return false;
}

/**
 * _compute_child_internal_location_ids (stock_location.py:180-184): the
 * location itself and all its descendants, filtered to usage "internal", i.e.
 * search([('id', 'child_of', loc.id), ('usage', '=', 'internal')]). The caller
 * supplies the location table in Odoo search order (stock.location is ordered
 * by complete_name, id) and the result keeps that order.
 */
export function computeChildInternalLocationIds(
  rootId: bigint,
  locations: readonly LocationTreeNode[],
): bigint[] {
  const byId = new Map(locations.map((location) => [location.id, location]));
  return locations
    .filter((location) => location.usage === 'internal' && isInSubtree(location.id, rootId, byId))
    .map((location) => location.id);
}

/**
 * _compute_replenish_location (stock_location.py:186-190): only an internal
 * location can be a replenishment location, so any other usage resets the flag
 * to false. The compute is readonly=False, hence an internal location keeps the
 * caller's current value.
 */
export function computeReplenishLocation(usage: string, current: boolean): boolean {
  return usage === 'internal' ? current : false;
}

export interface ReplenishLocationRecord extends LocationTreeNode {
  readonly replenishLocation: boolean;
}

/**
 * _check_replenish_location (stock_location.py:192-199): a replenishment
 * location may not have another replenishment location as a parent or child.
 * Odoo searches for a different one whose location_id is child_of or parent_of
 * this location and raises ValidationError naming it; this returns that record
 * or null. `locations` is the location table used to resolve the hierarchy, in
 * Odoo search order (complete_name, id); the caller applies active filtering as
 * the ORM search would.
 */
export function findReplenishLocationConflict(
  location: ReplenishLocationRecord,
  locations: readonly ReplenishLocationRecord[],
): ReplenishLocationRecord | null {
  if (!location.replenishLocation) return null;
  const byId = new Map(locations.map((entry) => [entry.id, entry]));
  const selfAndAncestors = new Set<bigint>();
  let current: bigint | null = location.id;
  while (current !== null && !selfAndAncestors.has(current)) {
    selfAndAncestors.add(current);
    current = byId.get(current)?.locationId ?? null;
  }
  for (const other of locations) {
    if (other.id === location.id || !other.replenishLocation) continue;
    const parentId = other.locationId;
    if (parentId === null) continue;
    // child_of: the other's parent is this location or one of its descendants.
    if (isInSubtree(parentId, location.id, byId)) return other;
    // parent_of: the other's parent is this location or one of its ancestors.
    if (selfAndAncestors.has(parentId)) return other;
  }
  return null;
}

export interface PickingTypeRef {
  readonly id: bigint;
  readonly name: string;
  readonly code: string;
  readonly defaultLocationDestId: bigint | null;
}

/**
 * _check_scrap_location (stock_location.py:201-208): an inventory-usage
 * location cannot be the default destination of a manufacturing operation
 * type. Odoo raises ValidationError when such a type exists; this returns the
 * first one in the caller's order (stock.picking.type is ordered by
 * is_favorite desc, sequence, id) or null.
 */
export function findScrapLocationConflict(
  location: { readonly id: bigint; readonly usage: string },
  pickingTypes: readonly PickingTypeRef[],
): PickingTypeRef | null {
  if (location.usage !== 'inventory') return null;
  return (
    pickingTypes.find(
      (type) => type.code === 'mrp_operation' && type.defaultLocationDestId === location.id,
    ) ?? null
  );
}

export interface PutawayProductRef {
  readonly id: bigint;
  readonly categoryId: bigint | null;
}

export interface PutawayRuleFields {
  readonly productId: bigint | null;
  readonly categoryId: bigint | null;
  readonly packageTypeIds: readonly bigint[];
}

export interface PutawayRuleSelectionInput {
  /** `products`: context products plus the product being put away. */
  readonly products: readonly PutawayProductRef[];
  /** product.category parent by id, for walking a category to its root. */
  readonly categoryParentById: ReadonlyMap<bigint, bigint | null>;
  /** package.package_type_id or packaging.package_type_id; null when unset. */
  readonly packageTypeId: bigint | null;
  readonly rules: readonly PutawayRuleFields[];
}

/**
 * The pure rule-selection half of _get_putaway_strategy
 * (stock_location.py:299-324): resolve the products' category chain, keep the
 * rules matching product, category or package type, then order them by
 * specificity (package type, product, same category, any category). Returns
 * indices into `rules` in Odoo's sorted order. The quant/move-line quantity
 * lookup and _get_putaway_location (stock_location.py:330-366) need records and
 * are not ported.
 */
export function selectPutawayRules(input: PutawayRuleSelectionInput): number[] {
  const productCategoryIds: bigint[] = [];
  for (const product of input.products) {
    if (product.categoryId !== null && !productCategoryIds.includes(product.categoryId)) {
      productCategoryIds.push(product.categoryId);
    }
  }
  const categs: bigint[] = [];
  if (productCategoryIds.length === 1) {
    let categ: bigint | null = productCategoryIds[0] ?? null;
    while (categ !== null && !categs.includes(categ)) {
      categs.push(categ);
      categ = input.categoryParentById.get(categ) ?? null;
    }
  }
  const productIds = input.products.map((product) => product.id);
  const firstCateg = categs[0] ?? null;
  return input.rules
    .map((rule, index) => ({ rule, index }))
    .filter(
      ({ rule }) =>
        (rule.productId === null || productIds.includes(rule.productId)) &&
        (rule.categoryId === null || categs.includes(rule.categoryId)) &&
        (rule.packageTypeIds.length === 0 ||
          (input.packageTypeId !== null && rule.packageTypeIds.includes(input.packageTypeId))),
    )
    .sort((left, right) => {
      const leftKey = specificityKey(left.rule, firstCateg);
      const rightKey = specificityKey(right.rule, firstCateg);
      for (let index = 0; index < leftKey.length; index += 1) {
        if (leftKey[index] !== rightKey[index]) return leftKey[index] ? -1 : 1;
      }
      return 0;
    })
    .map(({ index }) => index);
}

// Odoo's sorted key (stock_location.py:320-324), with reverse=True: true first.
function specificityKey(rule: PutawayRuleFields, firstCateg: bigint | null): readonly boolean[] {
  return [
    rule.packageTypeIds.length > 0,
    rule.productId !== null,
    // Recordset equality: two empty categories are equal, like Odoo.
    (rule.categoryId ?? null) === firstCateg,
    rule.categoryId !== null,
  ];
}

export interface PutawayFallbackInput {
  readonly locationId: bigint;
  readonly usage: string;
  /** env.context locations or child_internal_location_ids, in recordset order. */
  readonly childLocationIds: readonly bigint[];
}

/**
 * The fallback half of _get_putaway_strategy (stock_location.py:326-330,
 * 368-371): when no putaway rule found a location, a view location falls back
 * to its first child location; any other location stays itself.
 */
export function resolvePutawayFallback(input: PutawayFallbackInput): bigint {
  if (input.childLocationIds.length > 0 && input.usage === 'view') {
    return input.childLocationIds[0];
  }
  return input.locationId;
}

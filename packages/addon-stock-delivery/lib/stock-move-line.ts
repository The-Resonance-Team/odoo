// Pure ports of the stock_delivery stock.move.line extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_move.py (pinned
// 67611077d3ee), lines cited per function.
// UoM conversion, tax computation, package weight recursion and ORM writes
// stay with the caller.

export type MoveLineSalePricePlan =
  | { readonly kind: 'saleLine' }
  | { readonly kind: 'listPrice'; readonly qty: number; readonly salePrice: number };

/**
 * `_compute_sale_price` (:78-95) branch: a sale line on the move for the same
 * product prices the delivered quantity with the sale line's tax logic (a
 * gap); otherwise the product list price times the quantity in the product
 * UoM. The UoM conversions are the caller's.
 */
export function planMoveLineSalePrice(input: {
  readonly hasSaleLine: boolean;
  readonly saleLineProductMatches: boolean;
  readonly listPrice: number;
  readonly quantityInProductUom: number;
}): MoveLineSalePricePlan {
  if (input.hasSaleLine && input.saleLineProductMatches) return { kind: 'saleLine' };
  return {
    kind: 'listPrice',
    qty: input.quantityInProductUom,
    salePrice: input.listPrice * input.quantityInProductUom,
  };
}

export interface AggregatedProductLine {
  readonly product: { readonly hsCode: string | null };
}

/**
 * `_get_aggregated_product_quantities` (:97-109): every aggregated line gains
 * the product's HS code. Odoo mutates the dict; the port returns new entries.
 */
export function enrichAggregatedLinesWithHsCode<T extends AggregatedProductLine>(
  lines: readonly T[],
): (T & { readonly hs_code: string | null })[] {
  return lines.map((line) => ({ ...line, hs_code: line.product.hsCode }));
}

export interface PackageCarrierTypePlan {
  readonly kind: 'ok';
  readonly carrierType: string;
}

export type PackageCarrierTypeResult =
  | PackageCarrierTypePlan
  | { readonly kind: 'error'; readonly code: 'multipleCarriers' };

/**
 * `_get_package_carrier_type_for_pack` (:127-139): packing lines of different
 * carriers (or of a line without one) is an error. The generic fixed and
 * rule-based methods map to the 'none' carrier type; the others keep their
 * delivery type.
 */
export function resolvePackageCarrierType(input: {
  readonly carrierIds: readonly bigint[];
  readonly everyLineHasCarrier: boolean;
  readonly deliveryType: string;
}): PackageCarrierTypeResult {
  const uniqueCarrierIds = new Set(input.carrierIds);
  if (uniqueCarrierIds.size > 1 || !input.everyLineHasCarrier) {
    return { kind: 'error', code: 'multipleCarriers' };
  }
  const carrierType =
    input.deliveryType === 'fixed' || input.deliveryType === 'base_on_rule'
      ? 'none'
      : input.deliveryType;
  return { kind: 'ok', carrierType };
}

export interface PutInPackContextPlan {
  readonly context: Record<string, unknown>;
}

/**
 * `_pre_put_in_pack_hook` (:111-117): a truthy super result gets the packing
 * carrier type in its context when the hook is not called by the package
 * wizard and the lines have a carrier.
 */
export function planPutInPackContext(input: {
  readonly baseResult: Readonly<Record<string, unknown>> | null;
  readonly baseContext: Readonly<Record<string, unknown>>;
  readonly fromPackageWizard: boolean;
  readonly hasCarrier: boolean;
  readonly carrierType: string;
}): PutInPackContextPlan | null {
  if (!input.baseResult) return null;
  if (input.fromPackageWizard || !input.hasCarrier) {
    return { context: { ...input.baseContext } };
  }
  return {
    context: { ...input.baseContext, default_package_carrier_type: input.carrierType },
  };
}

/**
 * `_post_put_in_pack_hook` (:119-125): the context weight wins; without one a
 * carrier picking computes the package weight (a gap: stock's package weight
 * recursion is not ported). A falsy weight sets nothing.
 */
export function computePackShippingWeight(input: {
  readonly contextWeight: number | null;
  readonly hasCarrier: boolean;
  readonly computedPackageWeight: number | null;
}): number | null {
  let weight = input.contextWeight;
  if (!weight && input.hasCarrier) weight = input.computedPackageWeight ?? 0.0;
  return weight ? weight : null;
}

/** `_should_set_package` (:141-144): a carrier line always sets its package. */
export function shouldSetPackage(hasCarrier: boolean, superResult: boolean): boolean {
  return hasCarrier || superResult;
}

export interface WaveCarrierDomain {
  readonly field: 'picking_ids.carrier_id';
  readonly operator: 'in';
  readonly value: readonly (bigint | false)[];
}

/**
 * `_get_potential_existing_waves_extra_domain` (:146-153): when the operation
 * type groups waves by carrier, the domain restricts the wave pickings to the
 * lines' carriers, plus the empty carrier when a line has none.
 */
export function buildWaveCarrierDomain(input: {
  readonly groupByCarrier: boolean;
  readonly carrierIds: readonly bigint[];
  readonly anyLineWithoutCarrier: boolean;
}): WaveCarrierDomain | null {
  if (!input.groupByCarrier) return null;
  const value: (bigint | false)[] = [...input.carrierIds];
  if (input.anyLineWithoutCarrier) value.push(false);
  return { field: 'picking_ids.carrier_id', operator: 'in', value };
}

/** Odoo recordset equality is set equality. */
export function recordsetsEqual(left: readonly bigint[], right: readonly bigint[]): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (leftSet.size !== rightSet.size) return false;
  for (const id of leftSet) {
    if (!rightSet.has(id)) return false;
  }
  return true;
}

/**
 * `_is_potential_existing_wave_extra` (:155-160): the super decision holds
 * and, when grouping by carrier, the line's carrier set equals the wave
 * pickings' carrier set.
 */
export function checkExistingWaveCarrier(input: {
  readonly superResult: boolean;
  readonly groupByCarrier: boolean;
  readonly lineCarrierIds: readonly bigint[];
  readonly wavePickingCarrierIds: readonly bigint[];
}): boolean {
  return (
    input.superResult &&
    (!input.groupByCarrier || recordsetsEqual(input.lineCarrierIds, input.wavePickingCarrierIds))
  );
}

/**
 * `_is_new_potential_line_extra` (:162-167): the same carrier equality against
 * a potential line.
 */
export function checkNewPotentialLineCarrier(input: {
  readonly superResult: boolean;
  readonly groupByCarrier: boolean;
  readonly lineCarrierIds: readonly bigint[];
  readonly potentialLineCarrierIds: readonly bigint[];
}): boolean {
  return (
    input.superResult &&
    (!input.groupByCarrier || recordsetsEqual(input.lineCarrierIds, input.potentialLineCarrierIds))
  );
}

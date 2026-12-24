// Pure port of Odoo 20 mrp_subcontracting BoM structure report behavior.
// Source: odoo-old/addons/mrp_subcontracting/report/mrp_report_bom_structure.py
// (pinned 67611077d3ee). The report recordsets, translated labels, number
// formatting and currency conversion stay with the caller; these helpers take
// plain values.

export interface SubcontractingSellerInfo {
  readonly partnerDisplayName: string;
  readonly partnerId: bigint;
  readonly uomFactor: number;
  /** seller_info.currency_id._convert(price, company currency, company). */
  readonly priceInCompanyCurrency: number;
}

export interface SubcontractingLineInput {
  readonly seller: SubcontractingSellerInfo;
  readonly bomUomFactor: number;
  readonly bomUomName: string;
  readonly bomQuantity: number;
  /** Odoo's level or 0. */
  readonly level: number | null;
}

export interface SubcontractingLine {
  readonly name: string;
  readonly partnerId: bigint;
  readonly quantity: number;
  readonly uom: string;
  readonly bomCost: number;
  readonly level: number;
}

/**
 * _get_subcontracting_line (mrp_report_bom_structure.py:10-21): the
 * subcontracting line price is the converted seller price over the seller/BoM
 * UoM ratio, times the BoM quantity.
 */
export function getSubcontractingLine(input: SubcontractingLineInput): SubcontractingLine {
  if (input.bomUomFactor === 0) throw new Error('float division by zero: BoM UoM factor');
  const ratioUomSeller = input.seller.uomFactor / input.bomUomFactor;
  return {
    name: input.seller.partnerDisplayName,
    partnerId: input.seller.partnerId,
    quantity: input.bomQuantity,
    uom: input.bomUomName,
    bomCost: (input.seller.priceInCompanyCurrency / ratioUomSeller) * input.bomQuantity,
    level: input.level ?? 0,
  };
}

/**
 * _get_component_available_qty (mrp_report_bom_structure.py:23-28): a
 * subcontract BoM also counts the free quantity stored at the subcontractor.
 */
export function computeComponentAvailableQty(
  baseQty: number,
  bomType: string,
  subcontractFreeQty: number,
): number {
  return bomType === 'subcontract' ? baseQty + subcontractFreeQty : baseQty;
}

/** _get_pdf_doc (mrp_report_bom_structure.py:30-34): the doc holds a subcontract line. */
export function isPdfDocSubcontract(lines: readonly { readonly type?: string }[]): boolean {
  return lines.some((line) => line.type === 'subcontract');
}

/**
 * _get_component_forecast_available_qty (mrp_report_bom_structure.py:36-41):
 * a component of a subcontract BoM also counts the subcontractor free quantity.
 */
export function computeComponentForecastAvailableQty(
  baseQty: number,
  parentBomType: string | null,
  subcontractFreeQty: number,
): number {
  return parentBomType === 'subcontract' ? baseQty + subcontractFreeQty : baseQty;
}

/**
 * _get_bom_data (mrp_report_bom_structure.py:43-74): the subcontracting block
 * is computed for a subcontract BoM or under one, unless minimized.
 */
export function shouldComputeSubcontractingData(
  bomType: string,
  parentBomType: string | null,
  minimized: boolean,
): boolean {
  return (bomType === 'subcontract' || parentBomType === 'subcontract') && !minimized;
}

export type SubcontractSellerSource = 'product' | 'template' | 'none';

/**
 * The seller branch of _get_bom_data (mrp_report_bom_structure.py:49-53): the
 * template sellers for a BoM without product, the product seller for a
 * subcontract BoM with one.
 */
export function subcontractSellerSource(
  hasReportProduct: boolean,
  bomType: string,
): SubcontractSellerSource {
  if (!hasReportProduct) return 'template';
  return bomType === 'subcontract' ? 'product' : 'none';
}

export interface SubcontractingCostInput {
  readonly bomCost: number;
  readonly bomUnitCost: number;
  readonly subcontractingBomCost: number;
  /** bom.uom_id._compute_price(subcontracting cost, product.uom_id). */
  readonly convertedBomCost: number;
}

export interface SubcontractingCost {
  readonly bomCost: number;
  readonly bomUnitCost: number;
}

/**
 * The cost accumulation of _get_bom_data (mrp_report_bom_structure.py:55-58):
 * the subcontracting line cost is added to the BoM cost and its converted
 * value to the unit cost.
 */
export function applySubcontractingCost(input: SubcontractingCostInput): SubcontractingCost {
  return {
    bomCost: input.bomCost + input.subcontractingBomCost,
    bomUnitCost: input.bomUnitCost + input.convertedBomCost,
  };
}

/** The availability override of _get_bom_data (mrp_report_bom_structure.py:60-68). */
export function isSubcontractAvailable(subcontractQtyOnHand: number, lineQty: number): boolean {
  return subcontractQtyOnHand >= lineQty;
}

export interface ComponentAvailabilityInput {
  readonly hasRouteName: boolean;
  readonly isStorable: boolean;
  readonly freeToManufactureQty: number;
  readonly subcontractFreeQty: number;
  readonly lineQuantity: number;
}

export interface ComponentAvailability {
  /** line_quantity minus both free quantities, never negative. */
  readonly missingQty: number;
  readonly availabilityState: 'available' | 'unavailable';
  readonly availabilityDelay: number;
}

/**
 * The status decision of _get_component_data (mrp_report_bom_structure.py:76-104):
 * a storable routed component is available when the manufacture and
 * subcontract free quantities cover the line, else unavailable with the
 * missing quantity.
 */
export function computeSubcontractComponentAvailability(
  input: ComponentAvailabilityInput,
): ComponentAvailability | null {
  if (!input.hasRouteName || !input.isStorable) return null;
  const combinedQty = input.freeToManufactureQty + input.subcontractFreeQty;
  const missingQty = Math.max(input.lineQuantity - combinedQty, 0);
  if (missingQty > 0) return { missingQty, availabilityState: 'unavailable', availabilityDelay: 0 };
  return { missingQty: 0, availabilityState: 'available', availabilityDelay: 0 };
}

export interface BomComponentLineRef {
  readonly name: string;
  readonly subcontractFreeQty?: number;
  readonly subcontractQtyOnHand?: number;
}

/**
 * _get_bom_array_lines component merge (mrp_report_bom_structure.py:106-114):
 * a component line copies the subcontract quantities of the same-named
 * component when they are set (not None).
 */
export function mergeSubcontractComponentFields<T extends { readonly name: string }>(
  lines: readonly T[],
  components: readonly BomComponentLineRef[],
): (T & { subcontractFreeQty?: number; subcontractQtyOnHand?: number })[] {
  const componentByName = new Map(components.map((component) => [component.name, component]));
  return lines.map((line) => {
    const component = componentByName.get(line.name);
    if (!component || component.subcontractFreeQty == null) return { ...line };
    return {
      ...line,
      subcontractFreeQty: component.subcontractFreeQty,
      subcontractQtyOnHand: component.subcontractQtyOnHand ?? 0,
    };
  });
}

export interface SubcontractingArrayLine {
  readonly name: string;
  readonly quantity: number;
  readonly bomCost: number;
  readonly level: number;
}

export interface SubcontractArrayLine {
  readonly name: string;
  readonly type: 'subcontract';
  readonly uom: false;
  readonly quantity: number;
  readonly bomCost: number;
  readonly level: number;
  readonly visible: boolean;
}

/**
 * The subcontract line append of _get_bom_array_lines
 * (mrp_report_bom_structure.py:116-127): the line is visible at level 1, when
 * unfolded, or when the parent is unfolded.
 */
export function appendSubcontractingLine<T extends object>(
  lines: readonly T[],
  subcontracting: SubcontractingArrayLine,
  visibility: {
    readonly level: number;
    readonly unfolded: boolean;
    readonly parentUnfolded: boolean;
  },
): (T | SubcontractArrayLine)[] {
  return [
    ...lines,
    {
      name: subcontracting.name,
      type: 'subcontract',
      uom: false,
      quantity: subcontracting.quantity,
      bomCost: subcontracting.bomCost,
      level: subcontracting.level,
      visible: visibility.level === 1 || visibility.unfolded || visibility.parentUnfolded,
    },
  ];
}

export interface SpecialRulesInput {
  readonly parentBomPresent: boolean;
  readonly parentProductPresent: boolean;
  readonly parentInfoRouteType: string | null;
  readonly base: boolean;
}

/**
 * _need_special_rules (mrp_report_bom_structure.py:129-134): a component of a
 * subcontracting parent has special rules.
 */
export function needSpecialRules(input: SpecialRulesInput): boolean {
  if (!input.parentBomPresent || !input.parentProductPresent) return input.base;
  return input.parentInfoRouteType === 'subcontract';
}

export interface UseSubcontractingRulesInput {
  readonly parentBomPresent: boolean;
  readonly parentProductPresent: boolean;
  readonly parentInfoRouteType: string | null;
  readonly foundRulesCount: number;
  readonly isResupplyRules: boolean;
}

/**
 * _find_special_rules (mrp_report_bom_structure.py:136-147): for a component of
 * a subcontracting parent, the rules found from the subcontractor location
 * replace the base result when they are resupply rules.
 */
export function shouldUseSubcontractingRules(input: UseSubcontractingRulesInput): boolean {
  if (!input.parentBomPresent || !input.parentProductPresent) return false;
  if (input.parentInfoRouteType !== 'subcontract') return false;
  return input.foundRulesCount > 0 && input.isResupplyRules;
}

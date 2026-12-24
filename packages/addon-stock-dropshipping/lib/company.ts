// Pure ports of the stock_dropshipping company setup decisions.
// Source: odoo-old/addons/stock_dropshipping/models/res_company.py (pinned
// 67611077d3ee), lines cited per function.

export interface CompanyRef {
  readonly id: bigint;
  readonly name: string;
}

export interface DropshipSequenceValues {
  readonly name: string;
  readonly code: 'stock.dropshipping';
  readonly companyId: bigint;
  readonly prefix: 'DS/';
  readonly padding: 5;
}

/** `_create_dropship_sequence` (res_company.py:13-25): one sequence per company. */
export function dropshipSequenceValues(company: CompanyRef): DropshipSequenceValues {
  return {
    name: `Dropship (${company.name})`,
    code: 'stock.dropshipping',
    companyId: company.id,
    prefix: 'DS/',
    padding: 5,
  };
}

/**
 * `create_missing_dropship_sequence` (res_company.py:27-31), with the picking
 * type (:61-65) and rule (:104-110) analogues: the companies still to set up are
 * all companies minus the ones that already have the record. The recordset
 * difference keeps the left recordset's order.
 */
export function missingCompanyIds(
  allCompanyIds: readonly bigint[],
  companyIdsWithRecord: readonly bigint[],
): bigint[] {
  const present = new Set(companyIdsWithRecord);
  return allCompanyIds.filter((id) => !present.has(id));
}

export interface DropshipPickingTypeValues {
  readonly name: 'Dropship';
  readonly companyId: bigint;
  readonly warehouseId: null;
  readonly sequenceId: bigint;
  readonly code: 'dropship';
  readonly defaultLocationSrcId: bigint;
  readonly defaultLocationDestId: bigint;
  readonly useExistingLots: false;
}

/** `_create_dropship_picking_type` (res_company.py:40-59). */
export function dropshipPickingTypeValues(
  companyId: bigint,
  sequenceId: bigint,
  supplierLocationId: bigint,
  customerLocationId: bigint,
): DropshipPickingTypeValues {
  return {
    name: 'Dropship',
    companyId,
    warehouseId: null,
    sequenceId,
    code: 'dropship',
    defaultLocationSrcId: supplierLocationId,
    defaultLocationDestId: customerLocationId,
    useExistingLots: false,
  };
}

export interface PickingTypeCandidate {
  readonly id: bigint;
  readonly companyId: bigint;
  /** default_location_src_id.usage; null when unset. */
  readonly sourceUsage: string | null;
  /** default_location_dest_id.usage; null when unset. */
  readonly destinationUsage: string | null;
  readonly sequence: number;
}

/**
 * `_create_dropship_rule` (res_company.py:81-88) and
 * `_purchase_service_prepare_order_values` (sale.py:65-70): the first picking
 * type of the company going from a supplier to a customer location, ordered by
 * sequence (`limit=1, order='sequence'`). Ties keep the input order, the SQL
 * order being otherwise unspecified.
 */
export function selectDropshipPickingType(
  companyId: bigint,
  candidates: readonly PickingTypeCandidate[],
): bigint | null {
  let best: PickingTypeCandidate | null = null;
  for (const candidate of candidates) {
    if (
      candidate.companyId !== companyId ||
      candidate.sourceUsage !== 'supplier' ||
      candidate.destinationUsage !== 'customer'
    ) {
      continue;
    }
    if (best === null || candidate.sequence < best.sequence) {
      best = candidate;
    }
  }
  return best?.id ?? null;
}

export interface DropshipRuleInput {
  readonly companyId: bigint;
  readonly pickingTypeId: bigint;
  readonly routeId: bigint;
  readonly supplierLocation: { readonly id: bigint; readonly name: string };
  readonly customerLocation: { readonly id: bigint; readonly name: string };
}

export interface DropshipRuleValues {
  readonly name: string;
  readonly action: 'buy';
  readonly locationDestId: bigint;
  readonly locationSrcId: bigint;
  readonly procureMethod: 'make_to_stock';
  readonly routeId: bigint;
  readonly pickingTypeId: bigint;
  readonly companyId: bigint;
}

/** `_create_dropship_rule` (res_company.py:90-102): the buy rule values. */
export function dropshipRuleValues(input: DropshipRuleInput): DropshipRuleValues {
  return {
    name: `${input.supplierLocation.name} → ${input.customerLocation.name}`,
    action: 'buy',
    locationDestId: input.customerLocation.id,
    locationSrcId: input.supplierLocation.id,
    procureMethod: 'make_to_stock',
    routeId: input.routeId,
    pickingTypeId: input.pickingTypeId,
    companyId: input.companyId,
  };
}

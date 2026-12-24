// Pure port of Odoo 20 mrp_subcontracting mrp.production behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/mrp_production.py (pinned
// 67611077d3ee). The ORM writes, the change-quantity wizard and the access
// errors stay with the caller; these helpers return decisions and plain values.

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fields a portal user may write on mrp.production (_get_writeable_fields_portal_user). */
export const PORTAL_WRITEABLE_FIELDS = [
  'move_line_raw_ids',
  'lot_producing_ids',
  'qty_producing',
  'product_qty',
] as const;

export interface PortalProductionWriteInput {
  readonly isPortal: boolean;
  readonly isSuperuser: boolean;
  /** The keys of the write values. */
  readonly keys: readonly string[];
}

/**
 * The access check of `write` (mrp_production.py:59-63): a portal user that is
 * not in sudo mode may only write the portal fields. Returns the unauthorized
 * keys in caller order; Odoo raises AccessError when any is present.
 */
export function checkPortalProductionWrite(input: PortalProductionWriteInput): string[] {
  if (!input.isPortal || input.isSuperuser) return [];
  return input.keys.filter((key) => !(PORTAL_WRITEABLE_FIELDS as readonly string[]).includes(key));
}

export interface SubcontractDateStartProduction {
  /** bom_id.produce_delay, in days, or null without a BoM. */
  readonly produceDelayDays: number | null;
}

/**
 * The date_start branch of `write` (mrp_production.py:65-74): with the
 * from_subcontract context each production starts the BoM's produce delay
 * before the written date (the date itself without a BoM).
 */
export function planSubcontractDateStart(
  dateStart: Date,
  productions: readonly SubcontractDateStartProduction[],
): Date[] {
  return productions.map((production) =>
    production.produceDelayDays === null
      ? new Date(dateStart.getTime())
      : new Date(dateStart.getTime() - production.produceDelayDays * DAY_MS),
  );
}

/** The context of pre_button_mark_done (mrp_production.py:86-89). */
export function markDoneContext(hasSubcontractMove: boolean): { readonly skipConsumption?: true } {
  return hasSubcontractMove ? { skipConsumption: true } : {};
}

/** action_merge (mrp_production.py:117-121): a subcontracted MO cannot be merged. */
export function canMergeProductions(hasSubcontractMoveFlags: readonly boolean[]): boolean {
  return !hasSubcontractMoveFlags.some(Boolean);
}

/** _should_postpone_date_finished (mrp_production.py:92-93). */
export function shouldPostponeDateFinished(base: boolean, hasSubcontractMove: boolean): boolean {
  return base && !hasSubcontractMove;
}

/** _has_workorders (mrp_production.py:95-99): a subcontracted MO has none. */
export function hasWorkorders(subcontractorId: bigint | null, base: boolean): boolean {
  return subcontractorId !== null ? false : base;
}

export type SplitSubcontractingPlan =
  | { readonly kind: 'user-error'; readonly code: 'missing-lot' | 'already-received' }
  | { readonly kind: 'no-move' }
  | { readonly kind: 'show-details'; readonly createLine: boolean };

export interface SplitSubcontractingInput {
  readonly lotProducingIds: readonly bigint[];
  readonly hasSubcontractMove: boolean;
  /** The subcontract receipt move state. */
  readonly moveState: string;
  /** Every move line of the receipt move already has a lot. */
  readonly allMoveLinesHaveLot: boolean;
}

/**
 * action_split_subcontracting (mrp_production.py:133-147): refuse without a
 * lot, return without a subcontract move, refuse a done receipt, and open the
 * details after creating a lotless line when every line has a lot.
 */
export function planSplitSubcontracting(input: SplitSubcontractingInput): SplitSubcontractingPlan {
  if (input.lotProducingIds.length === 0) return { kind: 'user-error', code: 'missing-lot' };
  if (!input.hasSubcontractMove) return { kind: 'no-move' };
  if (input.moveState === 'done') return { kind: 'user-error', code: 'already-received' };
  return { kind: 'show-details', createLine: input.allMoveLinesHaveLot };
}

/**
 * _compute_bom_product_ids (mrp_production.py:39-42): the products of the BoM
 * lines, as the many2many assigns them (deduplicated, first occurrence kept).
 */
export function computeBomProductIds(bomLineProductIds: readonly bigint[]): bigint[] {
  const seen = new Set<bigint>();
  const ids: bigint[] = [];
  for (const id of bomLineProductIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/** The mrp_subcontracting write hooks (mrp_production.py:76-113). */
export function shouldPropagateSubcontractQty(
  mrpSubcontractingContext: boolean,
  hasProductQty: boolean,
): boolean {
  return mrpSubcontractingContext && hasProductQty;
}

export function shouldSyncSubcontractReceipt(
  mrpSubcontractingContext: boolean,
  hasProductQty: boolean,
  hasLotProducingIds: boolean,
): boolean {
  return mrpSubcontractingContext && (hasProductQty || hasLotProducingIds);
}

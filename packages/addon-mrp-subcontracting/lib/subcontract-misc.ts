// Pure port of Odoo 20 mrp_subcontracting small model and wizard helpers.
// Sources: odoo-old/addons/mrp_subcontracting/models/mrp_unbuild.py,
// wizard/change_production_qty.py and wizard/mrp_production_serial_numbers.py
// (pinned 67611077d3ee).

/** button_unbuild (mrp_unbuild.py:10-15): a subcontracted MO cannot be unbuilt. */
export function checkUnbuildAllowed(
  subcontractorId: bigint | null,
): 'subcontracted-unbuild' | null {
  return subcontractorId !== null ? 'subcontracted-unbuild' : null;
}

/**
 * _need_quantity_propagation (change_production_qty.py:12-15): the base
 * decision is kept unless a destination move is a subcontract receipt.
 */
export function needQuantityPropagation(base: boolean, moveDestIsSubcontract: boolean): boolean {
  return base && !moveDestIsSubcontract;
}

/**
 * action_apply takes its custom path only with a subcontract move and serial
 * numbers; otherwise the base wizard runs (mrp_production_serial_numbers.py:10-13).
 */
export function shouldApplySerialNumbers(
  hasSubcontractMove: boolean,
  serialNumbers: string,
): boolean {
  return hasSubcontractMove && serialNumbers.length > 0;
}

/**
 * The lot list parsing of action_apply (mrp_production_serial_numbers.py:15):
 * one lot per line, blank lines dropped, names kept unstripped.
 */
export function splitSerialNumbers(serialNumbers: string): string[] {
  return serialNumbers.split('\n').filter((name) => name.trim().length > 0);
}

export interface SerialLotRef {
  readonly id: bigint;
  readonly name: string;
}

export interface LotSequence {
  /** ir.sequence.get_next_char for a sequence number. */
  nextChar(nextNumber: number): string;
  /** ir.sequence.number_next_actual. */
  numberNextActual: number;
}

export interface SerialLotPlanInput {
  readonly serialNumbers: string;
  /** Existing lots matching the names, company and product (the caller searches them). */
  readonly existingLots: readonly SerialLotRef[];
  readonly productId: bigint;
  readonly sequence: LotSequence | null;
}

export interface PlannedSerialLot {
  /** The lot id, or null for a lot the caller still has to create. */
  readonly id: bigint | null;
  readonly name: string;
  readonly created: boolean;
}

export interface SerialLotPlan {
  /** existing lots followed by the new ones, as Odoo builds all_lots. */
  readonly lots: readonly PlannedSerialLot[];
  /** The sequence number after the plan, or null without a sequence. */
  readonly sequenceNumberNext: number | null;
}

/**
 * The lot creation of action_apply (mrp_production_serial_numbers.py:16-36):
 * the requested names are sorted, known lots are skipped, and every new lot
 * whose name is the sequence's next value advances that sequence. The first
 * planned lot becomes the production lot; the others become move lines.
 */
export function planSerialLots(input: SerialLotPlanInput): SerialLotPlan {
  const names = splitSerialNumbers(input.serialNumbers).sort();
  const existingNames = new Set(input.existingLots.map((lot) => lot.name));
  const newLots: PlannedSerialLot[] = [];
  let next = input.sequence?.numberNextActual ?? null;
  for (const name of names) {
    if (existingNames.has(name)) continue;
    if (input.sequence && next !== null && name === input.sequence.nextChar(next)) {
      next += 1;
    }
    newLots.push({ id: null, name, created: true });
  }
  return {
    lots: [
      ...input.existingLots.map((lot) => ({ id: lot.id, name: lot.name, created: false })),
      ...newLots,
    ],
    sequenceNumberNext: next,
  };
}

// Pure port of the DDT extensions to stock documents and sequences.
// Source: odoo-old/addons/l10n_it_stock_ddt/models/stock_picking.py and
// __init__.py (Odoo 20 @ 67611077d3ee). Field storage, ir.sequence allocation
// and ORM writes stay in the caller.

/** `l10n_it_transport_reason` selection (stock_picking.py:10-18); typo kept. */
export const DDT_TRANSPORT_REASONS = [
  ['sale', 'Sale'],
  ['outsourcing', 'Outsourcing'],
  ['evaluation', 'Evaluation'],
  ['gift', 'Gift'],
  ['transfer', 'Transfer'],
  ['substitution', 'Returned goods'],
  ['attemped_sale', 'Attempted Sale'],
  ['loaned_use', 'Loaned for Use'],
  ['repair', 'Repair'],
] as const;

/** `l10n_it_transport_method` selection (stock_picking.py:19-20). */
export const DDT_TRANSPORT_METHODS = [
  ['sender', 'Sender'],
  ['recipient', 'Recipient'],
  ['courier', 'Courier service'],
] as const;

/** Field defaults (stock_picking.py:10-22). */
export const DDT_DEFAULTS = {
  transportReason: 'sale',
  transportMethod: 'sender',
  parcels: 1,
} as const;

/** The picking fields `_compute_l10n_it_show_print_ddt_button` reads. */
export interface DdtPrintPickingInput {
  /** `country_code`. */
  readonly countryCode: string | null;
  /** `state`. */
  readonly state: string;
  /** `is_locked`. */
  readonly isLocked: boolean;
  /** `picking_type_code`. */
  readonly pickingTypeCode: string | null;
  /** `move_ids`, in recordset order; only the first move's partner matters. */
  readonly movePartnerIds: readonly (number | null)[];
  /** `location_id.usage`. */
  readonly locationUsage: string | null;
  /** `location_dest_id.usage`. */
  readonly locationDestUsage: string | null;
}

/**
 * `_compute_l10n_it_show_print_ddt_button` (stock_picking.py:26-49): print the
 * DDT for a done, locked Italian outgoing picking, or for a done, locked
 * dropship (supplier to customer) whose first move has a partner.
 */
export function showPrintDdtButton(input: DdtPrintPickingInput): boolean {
  return (
    input.countryCode === 'IT' &&
    input.state === 'done' &&
    input.isLocked &&
    (input.pickingTypeCode === 'outgoing' ||
      (input.movePartnerIds.length > 0 &&
        input.movePartnerIds[0] != null &&
        input.locationUsage === 'supplier' &&
        input.locationDestUsage === 'customer'))
  );
}

/** The DDT sequence name and prefix. */
export interface DdtSequenceVals {
  readonly name: string;
  readonly prefix: string;
}

/**
 * `_get_dtt_ir_seq_vals` (stock_picking.py:62-69): the sequence name and the
 * `<code>DDT` prefix. A missing warehouse drops the warehouse from the name;
 * Odoo's English source string is returned untranslated.
 */
export function getDdtSequenceVals(
  warehouseName: string | null | undefined,
  sequenceCode: string,
): DdtSequenceVals {
  return {
    name:
      warehouseName == null
        ? `Sequence ${sequenceCode}`
        : `${warehouseName} Sequence ${sequenceCode}`,
    prefix: `${sequenceCode}DDT`,
  };
}

/** `stock.picking.type.create` inputs (stock_picking.py:71-87). */
export interface DdtSequenceCreateInput {
  /** `company.country_id.code`. */
  readonly companyCountryCode: string | null;
  /** `vals['code']`. */
  readonly pickingTypeCode: string | null;
  /** Existing `l10n_it_ddt_sequence_id`, if any. */
  readonly ddtSequenceId?: number | null;
  /** `vals['sequence_code']`. */
  readonly sequenceCode?: string | null;
  /** `vals['sequence_id']`. */
  readonly sequenceId?: number | null;
  /** `ir.sequence.prefix` of `sequenceId`. */
  readonly sequencePrefix?: string | null;
  /** `stock.warehouse.name` of `vals['warehouse_id']`. */
  readonly warehouseName?: string | null;
  readonly companyId: number;
}

export interface DdtSequenceCreateValues extends DdtSequenceVals {
  readonly padding: number;
  readonly companyId: number;
  readonly implementation: 'no_gap';
}

/**
 * `stock.picking.type.create` (stock_picking.py:71-87): an Italian outgoing
 * type without a DDT sequence gets one, no_gap, padded to five. The sequence
 * code falls back to the sequence prefix when only `sequence_id` is given.
 * Returns null when the condition does not hold; ir.sequence.create is the
 * caller's.
 */
export function ddtSequenceCreateValues(
  input: DdtSequenceCreateInput,
): DdtSequenceCreateValues | null {
  if (
    input.companyCountryCode !== 'IT' ||
    input.pickingTypeCode !== 'outgoing' ||
    input.ddtSequenceId
  ) {
    return null;
  }
  const sequenceCode = input.sequenceCode || (input.sequenceId ? input.sequencePrefix : null);
  if (!sequenceCode) {
    // Odoo indexes vals['sequence_code'] and would raise KeyError.
    throw new Error('sequence_code is required to build the DDT sequence');
  }
  return {
    ...getDdtSequenceVals(input.warehouseName, sequenceCode),
    padding: 5,
    companyId: input.companyId,
    implementation: 'no_gap',
  };
}

/** A picking entering `_action_done` (stock_picking.py:51-54). */
export interface DdtNumberPickingRef {
  readonly pickingId: number;
  /** `picking_type_id.l10n_it_ddt_sequence_id`. */
  readonly ddtSequenceId: number | null;
}

/**
 * `_action_done` (stock_picking.py:51-54): only pickings whose type has a DDT
 * sequence consume the next number, in recordset order. `next_by_id()` and
 * the write are the caller's.
 */
export function selectDdtNumberPickings(
  pickings: readonly DdtNumberPickingRef[],
): DdtNumberPickingRef[] {
  return pickings.filter((picking) => picking.ddtSequenceId != null);
}

/** An outgoing picking type seen by the post-init hook (__init__.py:6-15). */
export interface DdtPostInitPickingTypeRef {
  readonly pickingTypeId: number;
  readonly sequenceCode: string;
  readonly warehouseName: string;
  /** `warehouse_id.company_id.id`. */
  readonly companyId: number;
}

export interface DdtPostInitSequenceValues extends DdtSequenceVals {
  readonly pickingTypeId: number;
  readonly padding: number;
  readonly companyId: number;
  readonly implementation: 'no_gap';
}

/**
 * `_create_picking_seq` (__init__.py:6-15): one no_gap DDT sequence per
 * outgoing picking type that has a warehouse. The name keeps the hook's
 * double spaces (`<warehouse>  Sequence  <code>`); ir.sequence.create and the
 * field write are the caller's.
 */
export function postInitDdtSequenceValues(
  pickingTypes: readonly DdtPostInitPickingTypeRef[],
): DdtPostInitSequenceValues[] {
  return pickingTypes.map((pickingType) => ({
    pickingTypeId: pickingType.pickingTypeId,
    name: `${pickingType.warehouseName}  Sequence  ${pickingType.sequenceCode}`,
    prefix: `${pickingType.sequenceCode}DDT`,
    padding: 5,
    companyId: pickingType.companyId,
    implementation: 'no_gap',
  }));
}

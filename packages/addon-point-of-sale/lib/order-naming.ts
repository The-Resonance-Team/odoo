// Pure ports of the pos.order naming decisions of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_order.py
//   _update_sequence_number            :562-573
//   _get_order_name_from_pos_reference :691-701
//   _compute_order_name                :703-707
//   get_reference_last_part            :709-710
// and odoo-old/addons/point_of_sale/models/pos_config.py
//   _get_next_order_refs               :236-239
//
// The ir.sequence calls are the caller's: these functions only carry the
// string decisions around the values it returns.

export interface SequenceReference {
  /** `seq_id._get_prefix_suffix()` prefix, null or empty when none. */
  readonly prefix?: string | null;
  /** `seq_id._get_prefix_suffix()` suffix, null or empty when none. */
  readonly suffix?: string | null;
  /** `seq_id._next()`. */
  readonly next: string;
}

/** _update_sequence_number: strip the sequence prefix and suffix from the next value. */
export function updateSequenceNumber(reference: SequenceReference): string {
  let next = reference.next;
  if (reference.prefix && next.startsWith(reference.prefix)) {
    next = next.slice(reference.prefix.length);
  }
  if (reference.suffix && next.endsWith(reference.suffix)) {
    next = next.slice(0, -reference.suffix.length);
  }
  return next;
}

export interface NextOrderRefInput {
  /** The number returned by the backend order sequence. */
  readonly nextNumber: string;
  readonly configId: number;
  /** The device identifier, '0' by default like Odoo. */
  readonly deviceIdentifier?: string;
  /** Four-digit year, defaulting to the current one. */
  readonly year?: number;
}

/**
 * _get_next_order_refs: the receipt reference `${yy}${device}-${config}-${n}`.
 * Odoo returns `(reference, False)`; the second value is always False.
 */
export function getNextOrderRef(input: NextOrderRefInput): string {
  const year = String(input.year ?? new Date().getFullYear()).slice(-2);
  return `${year}${input.deviceIdentifier ?? '0'}-${input.configId}-${input.nextNumber}`;
}

/** get_reference_last_part: the part after the last dash of the reference. */
export function getReferenceLastPart(posReference: string): string {
  return posReference.split('-').at(-1) ?? '';
}

export interface OrderNameFromReferenceInput {
  readonly posReference: string;
  readonly sequencePrefix?: string | null;
  readonly sequenceSuffix?: string | null;
  /** `pos.config.name`, used when the sequence has no prefix. */
  readonly configName: string;
}

/**
 * _get_order_name_from_pos_reference: the sequence prefix (or the config name)
 * and the last part of the receipt reference, with the sequence suffix.
 */
export function getOrderNameFromPosReference(input: OrderNameFromReferenceInput): string {
  const prefix = input.sequencePrefix || input.configName;
  const suffix = input.sequenceSuffix ? ` - ${input.sequenceSuffix}` : '';
  return `${prefix} - ${getReferenceLastPart(input.posReference)}${suffix}`;
}

export interface OrderNameInput extends OrderNameFromReferenceInput {
  /** `refunded_order_id.name`, null when the order is not a refund. */
  readonly refundedOrderName?: string | null;
}

/** _compute_order_name: a refund order is named after the order it refunds. */
export function computeOrderName(input: OrderNameInput): string {
  if (input.refundedOrderName) return `${input.refundedOrderName} REFUND`;
  return getOrderNameFromPosReference(input);
}

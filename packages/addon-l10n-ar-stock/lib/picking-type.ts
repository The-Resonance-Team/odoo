/**
 * Pure ports of the stock.picking.type extensions in
 * l10n_ar_stock/models/stock_picking_type.py.
 */

/**
 * `_get_allowed_document_type_ids` (stock_picking_type.py:58-63): the document
 * types allowed for Remitos in Argentina, resolved through `env.ref` in this
 * order. In l10n_ar's document type data `dc_r_r` is code 91 / letter R and
 * `dc_remito_x` is code 94 / letter X (l10n_ar/data/l10n_latam.document.type.csv).
 */
export const DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS = [
  'l10n_ar.dc_r_r',
  'l10n_ar.dc_remito_x',
] as const;

/** One of the two Remito document type xmlids. */
export type DeliveryGuideDocumentTypeXmlid = (typeof DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS)[number];

/**
 * `_get_allowed_document_type_ids` (stock_picking_type.py:58-63): resolve the
 * allowed document type ids. `resolveXmlid` is the caller's `env.ref(...).id`;
 * like Odoo, it may throw when a record is missing.
 */
export function allowedDeliveryGuideDocumentTypeIds(
  resolveXmlid: (xmlid: DeliveryGuideDocumentTypeXmlid) => number,
): number[] {
  return DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS.map((xmlid) => resolveXmlid(xmlid));
}

/** Odoo's `[0-9]{8}` fullmatch, ASCII digits only. */
const SEQUENCE_NUMBER_PATTERN = /^[0-9]{8}$/;

/**
 * `_constrains_l10n_ar_sequence_number` (stock_picking_type.py:67-73) for one
 * value: null when Odoo accepts it, otherwise Odoo's ValidationError message.
 * An empty value is skipped by the constraint.
 */
export function sequenceNumberError(number: string | false | null | undefined): string | null {
  if (!number || SEQUENCE_NUMBER_PATTERN.test(number)) return null;
  return `${number} is not a valid sequence number. Sequence numbers should contain exactly 8 digits (e.g. 00012345).`;
}

/**
 * The constraint over both fields (stock_picking_type.py:67-73): Odoo checks
 * `l10n_ar_sequence_number_start` then `..._end` and raises on the first
 * invalid one.
 */
export function sequenceNumbersError(
  start: string | false | null | undefined,
  end: string | false | null | undefined,
): string | null {
  return sequenceNumberError(start) ?? sequenceNumberError(end);
}

/** The ir.sequence values `_compute_l10n_ar_stock_sequence_fields` reads. */
export interface SequenceFieldsInput {
  /** `ir.sequence.prefix`; Odoo Char fields are `string | false`. */
  readonly prefix: string | false | null;
  /** `ir.sequence.number_next`, a required integer. */
  readonly numberNext: number;
}

/** The picking type's computed delivery-guide sequence fields. */
export interface SequenceFields {
  /** `l10n_ar_delivery_sequence_prefix`; false when there is no sequence. */
  readonly deliverySequencePrefix: string | false;
  /** `l10n_ar_next_delivery_number`; false when there is no sequence. */
  readonly nextDeliveryNumber: number | false;
}

/**
 * `_compute_l10n_ar_stock_sequence_fields` (stock_picking_type.py:77-85):
 * strip every trailing dash from the sequence prefix, or false without a
 * sequence.
 */
export function computeDeliverySequenceFields(
  sequence: SequenceFieldsInput | false | null | undefined,
): SequenceFields {
  if (!sequence) return { deliverySequencePrefix: false, nextDeliveryNumber: false };
  return {
    deliverySequencePrefix: (sequence.prefix || '').replace(/-+$/, ''),
    nextDeliveryNumber: sequence.numberNext,
  };
}

/** Input of `deliverySequenceCreationValues`. */
export interface SequenceCreationInput {
  readonly companyName: string;
  readonly displayName: string;
  readonly companyId: number;
}

/** Create values of the picking type's delivery guide sequence. */
export interface SequenceCreationValues {
  readonly name: string;
  readonly company_id: number;
  readonly padding: 8;
  readonly implementation: 'no_gap';
}

/**
 * `_ensure_l10n_ar_stock_sequence` (stock_picking_type.py:89-98): the
 * ir.sequence create values. `sudo()` is an access detail, not a value.
 */
export function deliverySequenceCreationValues(
  input: SequenceCreationInput,
): SequenceCreationValues {
  return {
    name: `${input.companyName} Sequence ${input.displayName}`,
    company_id: input.companyId,
    padding: 8,
    implementation: 'no_gap',
  };
}

/**
 * `_set_l10n_ar_stock_delivery_sequence_prefix` (stock_picking_type.py:100-104):
 * the prefix written to the sequence, or null when Odoo skips the write for a
 * falsy prefix. Odoo always appends one dash, so an already dashed prefix gets
 * a second one.
 */
export function deliverySequencePrefixValue(
  prefix: string | false | null | undefined,
): string | null {
  return prefix ? `${prefix}-` : null;
}

/**
 * `_set_l10n_ar_stock_next_delivery_number` (stock_picking_type.py:106-110):
 * the number written, or null when Odoo skips the write for a falsy number
 * (the inverse does not write 0).
 */
export function nextDeliveryNumberValue(number: number | false | null | undefined): number | null {
  return number ? number : null;
}

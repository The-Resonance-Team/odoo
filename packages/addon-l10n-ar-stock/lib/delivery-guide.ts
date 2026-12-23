/**
 * Pure ports of the stock.picking delivery guide fields, flags and creation
 * in l10n_ar_stock/models/stock_picking.py.
 */

import { formatRecordNames } from './names';
import type { PickingRef } from './types';

/** Values `_compute_l10n_ar_delivery_guide_flags` depends on. */
export interface DeliveryGuideFlagInput {
  readonly state: string;
  /** `picking_type_id.l10n_ar_document_type_id`. */
  readonly documentTypeId?: number | false | null;
  /** `l10n_ar_delivery_guide_number`. */
  readonly deliveryGuideNumber?: string | false | null;
  /** `picking_type_id.code`. */
  readonly pickingTypeCode?: string | null;
}

/** The two computed flags. */
export interface DeliveryGuideFlags {
  readonly allowGenerate: boolean;
  readonly allowSend: boolean;
}

/**
 * `_compute_l10n_ar_delivery_guide_flags` (stock_picking.py:27-39): generation
 * needs a done transfer with a document type and no guide number; sending
 * needs a guide number on an outgoing transfer. Odoo stores the guide number
 * itself in the Boolean send flag (`and` returns its right operand), which the
 * ORM coerces to true; this returns that boolean.
 */
export function computeDeliveryGuideFlags(input: DeliveryGuideFlagInput): DeliveryGuideFlags {
  const hasDocumentType = Boolean(input.documentTypeId);
  const hasGuideNumber = Boolean(input.deliveryGuideNumber);
  return {
    allowGenerate: input.state === 'done' && hasDocumentType && !hasGuideNumber,
    allowSend: hasGuideNumber && input.pickingTypeCode === 'outgoing',
  };
}

/** Pickings grouped by the creation validation, in Odoo's if/elif order. */
export interface DeliveryGuideCreationCategories {
  readonly alreadyGenerated: readonly PickingRef[];
  readonly notDone: readonly PickingRef[];
  readonly noDocType: readonly PickingRef[];
}

/**
 * The classification of `l10n_ar_action_create_delivery_guide`
 * (stock_picking.py:47-54): a guide number wins over the state, and the state
 * wins over the document type, exactly like Odoo's if/elif chain.
 */
export function categorizeDeliveryGuideCreation(
  pickings: readonly PickingRef[],
): DeliveryGuideCreationCategories {
  const alreadyGenerated: PickingRef[] = [];
  const notDone: PickingRef[] = [];
  const noDocType: PickingRef[] = [];
  for (const picking of pickings) {
    if (picking.deliveryGuideNumber) alreadyGenerated.push(picking);
    else if (picking.state !== 'done') notDone.push(picking);
    else if (!picking.pickingType.documentTypeId) noDocType.push(picking);
  }
  return { alreadyGenerated, notDone, noDocType };
}

/**
 * The three bullet errors (stock_picking.py:55-61), in Odoo's order, with the
 * record names rendered as Odoo interpolates the mapped list.
 */
export function deliveryGuideCreationErrors(categories: DeliveryGuideCreationCategories): string[] {
  const errors: string[] = [];
  if (categories.alreadyGenerated.length) {
    errors.push(
      `- ${formatRecordNames(categories.alreadyGenerated.map((picking) => picking.name))} already have a delivery guide.`,
    );
  }
  if (categories.notDone.length) {
    errors.push(
      `- ${formatRecordNames(categories.notDone.map((picking) => picking.name))} must be validated before generating a delivery guide.`,
    );
  }
  if (categories.noDocType.length) {
    errors.push(
      `- The operation types on the deliveries are not configured for delivery guides: ${formatRecordNames(categories.noDocType.map((picking) => picking.name))}.`,
    );
  }
  return errors;
}

/**
 * The UserError message of the creation (stock_picking.py:62-63), or null when
 * Odoo does not raise. Errors are joined with newlines after the first line.
 */
export function deliveryGuideCreationErrorMessage(errors: readonly string[]): string | null {
  if (!errors.length) return null;
  return `Cannot generate delivery guides for the following transfers:\n${errors.join('\n')}`;
}

/** Values of the CAI range check inside the creation loop. */
export interface CaiRangeInput {
  readonly sequenceStart?: string | false | null;
  readonly sequenceEnd?: string | false | null;
  readonly caiAuthorizationCode?: string | false | null;
  /** `picking_type.l10n_ar_next_delivery_number`, read before the sequence increments. */
  readonly nextSequenceNumber?: number | false | null;
  /** The number `ir.sequence.next_by_id()` just produced, for the message. */
  readonly deliveryGuideNumber: string;
}

/** Python `int(value)` on the validated 8-digit sequence strings. */
function sequenceInt(value: string): number {
  if (!/^[+-]?[0-9]+$/.test(value)) {
    // Odoo's int() raises ValueError here; the picking type constraint only
    // allows 8 digits, so this state is outside the constrained data.
    throw new Error(`invalid literal for int() with base 10: '${value}'`);
  }
  return Number(value);
}

/**
 * The CAI range check (stock_picking.py:71-77): Odoo only checks when the
 * start, end and authorization code are all set, and accepts the inclusive
 * bounds. Returns Odoo's UserError message, or null when Odoo does not raise.
 */
export function checkCaiSequenceRange(input: CaiRangeInput): string | null {
  if (!input.sequenceStart || !input.sequenceEnd || !input.caiAuthorizationCode) return null;
  const start = sequenceInt(input.sequenceStart);
  const end = sequenceInt(input.sequenceEnd);
  const next = Number(input.nextSequenceNumber || 0);
  if (start <= next && next <= end) return null;
  return `The delivery guide number ${input.deliveryGuideNumber} exceeds the range specified in the CAI. Please update the range or use a different CAI with a different range.`;
}

/** Values stored in `l10n_ar_cai_data` when a guide is generated. */
export interface CaiData {
  readonly document_type_id: number;
  readonly cai_authorization_code: string | false;
  readonly cai_expiration_date: string | false;
  readonly sequence_number_start: string | false;
  readonly sequence_number_end: string | false;
}

/** Input of `buildCaiData`; the picking type's values. */
export interface CaiDataInput {
  readonly documentTypeId: number;
  readonly caiAuthorizationCode?: string | false | null;
  /** `l10n_ar_cai_expiration_date` as the 'YYYY-MM-DD' strftime output. */
  readonly caiExpirationDate?: string | false | null;
  readonly sequenceStart?: string | false | null;
  readonly sequenceEnd?: string | false | null;
}

/**
 * The `l10n_ar_cai_data` payload (stock_picking.py:79-85). Odoo stores the
 * date as `strftime('%Y-%m-%d')`; the port takes that calendar date directly
 * (the repo convention for fields.Date) and keeps `false` for unset values,
 * like the JSON field does.
 */
export function buildCaiData(input: CaiDataInput): CaiData {
  return {
    document_type_id: input.documentTypeId,
    cai_authorization_code: input.caiAuthorizationCode || false,
    cai_expiration_date: input.caiExpirationDate || false,
    sequence_number_start: input.sequenceStart || false,
    sequence_number_end: input.sequenceEnd || false,
  };
}

/**
 * Shared value types of the l10n_ar_stock port.
 *
 * Odoo works on recordsets and ORM domains; these modules work on plain
 * values and on the same domains in prefix notation (`odoo.fields.Domain`).
 */

/** The `stock.picking.state` selection (odoo-old/addons/stock/models/stock_picking.py:54-61). */
export type PickingState = 'draft' | 'waiting' | 'confirmed' | 'assigned' | 'done' | 'cancel';

/** The `stock.picking.batch.state` selection (odoo-old/addons/stock/models/stock_picking_batch.py:43-49). */
export type PickingBatchState = 'draft' | 'in_progress' | 'done' | 'cancel';

/**
 * The picking-type fields the addon reads, projected from stock.picking.type.
 * `code` is the `stock.picking.type.code` selection (incoming/outgoing/internal,
 * odoo-old/addons/stock/models/stock_picking_type.py); `documentTypeId` is
 * `l10n_ar_document_type_id`, an `l10n_latam.document.type` id or false.
 */
export interface PickingTypeRef {
  readonly code?: string | null;
  readonly documentTypeId?: number | false | null;
}

/**
 * The stock.picking fields the addon reads, projected from the record.
 * Odoo Char/Many2one fields are `value | false`; the projection accepts null
 * too so callers can pass the plain value. `cronUserId` is
 * `l10n_ar_delivery_guide_cron_user_id`.
 */
export interface PickingRef {
  readonly id?: number;
  readonly name: string;
  readonly state: PickingState | string;
  readonly deliveryGuideNumber?: string | false | null;
  readonly pickingType: PickingTypeRef;
  readonly partnerEmail?: string | false | null;
  readonly cronUserId?: number | false | null;
}

/** One leaf of an Odoo domain: `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain in prefix (Polish) notation, as `odoo.fields.Domain` builds it. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

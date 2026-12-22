// Pure port of the l10n_es_stock extension of ir.attachment.
// Source: odoo-old/addons/l10n_es_stock/models/ir_attachment.py (pinned
// 67611077d3ee), lines cited per function.
// The search, the compute write and the action dispatch stay in the caller.

/** The Odoo domain matching pickings linked to any of the attachment ids. */
export type DecaPickingDomain = readonly (readonly [
  'l10n_es_deca_attachment_ids',
  'in',
  readonly bigint[],
])[];

/**
 * The domain both methods search with (ir_attachment.py:13 and :17):
 * `[('l10n_es_deca_attachment_ids', 'in', attachment.ids)]`. On a Many2many
 * field `in` matches a picking when its attachment set intersects the ids.
 */
export function decaPickingSearchDomain(attachmentIds: readonly bigint[]): DecaPickingDomain {
  return [['l10n_es_deca_attachment_ids', 'in', [...attachmentIds]]];
}

/** A picking's DeCA attachment links (`l10n_es_deca_attachment_ids`). */
export interface DecaPickingAttachment {
  readonly decaAttachmentIds: readonly bigint[];
}

/** One attachment's computed `l10n_es_deca_picking_count`. */
export interface DecaPickingCount {
  readonly attachmentId: bigint;
  readonly pickingCount: number;
}

/**
 * `_compute_l10n_es_deca_picking_count` (ir_attachment.py:11-13): the compute
 * loops the attachment recordset and counts, per attachment, the pickings
 * matching `decaPickingSearchDomain(attachment.ids)` (a singleton in the
 * loop). The ORM search is replaced by the given picking attachment links.
 */
export function computeDecaPickingCounts(
  attachmentIds: readonly bigint[],
  pickings: readonly DecaPickingAttachment[],
): DecaPickingCount[] {
  return attachmentIds.map((attachmentId) => ({
    attachmentId,
    pickingCount: pickings.filter((picking) => picking.decaAttachmentIds.includes(attachmentId))
      .length,
  }));
}

/** The `ir.actions.act_window` opening the pickings of one DeCA attachment. */
export interface DecaPickingsWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: 'stock.picking';
  readonly view_mode: 'list';
  readonly views: readonly (readonly [bigint, 'list'])[];
  readonly domain: readonly (readonly ['id', 'in', readonly bigint[]])[];
  readonly target: 'new';
  readonly context: { readonly create: false };
}

export interface DecaPickingsWindowInput {
  /** `self.name`; a False name formats as 'False' under Python `%s`. */
  readonly attachmentName: string | null;
  /** `deca_pickings.ids`, the pickings the search returned. */
  readonly pickingIds: readonly bigint[];
  /** `self.env.ref('stock.vpicktree').id`. */
  readonly treeViewId: bigint;
}

/**
 * `action_l10n_es_open_deca_pickings` (ir_attachment.py:15-28): a list window
 * of the pickings linked to this attachment, in a new target with creation
 * disabled. `ensure_one` is the caller's: this plans one attachment. The
 * search (:17) and the view reference (:24) are inputs.
 */
export function planOpenDecaPickings(input: DecaPickingsWindowInput): DecaPickingsWindowAction {
  return {
    type: 'ir.actions.act_window',
    name: `Deliveries of ${input.attachmentName ?? 'False'}`,
    res_model: 'stock.picking',
    view_mode: 'list',
    views: [[input.treeViewId, 'list']],
    domain: [['id', 'in', [...input.pickingIds]]],
    target: 'new',
    context: { create: false },
  };
}

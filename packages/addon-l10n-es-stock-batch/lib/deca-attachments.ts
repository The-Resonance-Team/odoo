// Pure port of the stock.picking.batch DeCA attachment compute.
// Source: odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py
// (pinned 67611077d3ee), lines 12-22.

/**
 * `_compute_l10n_es_deca_attachment_ids` (:19-22): a batch shows the DeCA
 * attachments of all its pickings.
 *
 * `batch.picking_ids.l10n_es_deca_attachment_ids` reads a Many2many field on a
 * multi-record recordset. Odoo converts the per-record cached id lists into one
 * recordset without duplicates, keeping the first occurrence
 * (odoo/orm/fields_relational.py:727-731 through odoo/tools/misc.py:1181-1192
 * `unique`). The input lists are the already-resolved per-picking values in
 * picking recordset order; each picking's list is in the comodel read order
 * (`ir.attachment._order = 'id desc'`,
 * odoo/addons/base/models/ir_attachment.py:99). A batch without pickings reads
 * the empty recordset, [] here.
 */
export function computeBatchDecaAttachmentIds(
  pickingAttachmentIds: readonly (readonly bigint[])[],
): bigint[] {
  const seen = new Set<bigint>();
  const attachmentIds: bigint[] = [];
  for (const ids of pickingAttachmentIds) {
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      attachmentIds.push(id);
    }
  }
  return attachmentIds;
}

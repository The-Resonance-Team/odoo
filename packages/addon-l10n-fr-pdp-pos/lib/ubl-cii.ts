// Pure port of the l10n_fr_pdp_pos _need_ubl_cii_xml override.
//
// Source: odoo-old/addons/l10n_fr_pdp_pos/models/account_move.py
// (Odoo 20 @ 67611077d3ee). The EDI builder, the XML export and the PDF
// fallback stay in the caller.

/**
 * Inputs of `_need_ubl_cii_xml` (l10n_fr_pdp_pos/models/account_move.py:18-24):
 * the parent answer, whether the move has POS orders, the requested format
 * and Odoo's `_export_invoice` error list.
 */
export interface UblCiiPosFacts {
  /** Result of `super()._need_ubl_cii_xml(ubl_cii_format)`. */
  readonly needsXml: boolean;
  /** `pos_order_ids`: only its emptiness matters. */
  readonly posOrderIds?: readonly number[] | null;
  /** The `ubl_cii_format` argument. */
  readonly ublCiiFormat: string;
  /**
   * Errors of
   * `env['res.partner']._get_edi_builder(format)._export_invoice(move)`.
   * Called only in the branch where Odoo calls it.
   */
  readonly exportInvoiceErrors: () => readonly string[];
}

/**
 * `_need_ubl_cii_xml` (l10n_fr_pdp_pos/models/account_move.py:18-24): keep
 * the parent's need, but for a move with POS orders in the `ubl_21_fr`
 * format drop the XML when the EDI export reports errors, so Odoo falls
 * back to a regular invoice PDF instead of a Pro-Forma one.
 */
export function needUblCiiXml(facts: UblCiiPosFacts): boolean {
  if (facts.needsXml && facts.posOrderIds?.length && facts.ublCiiFormat === 'ubl_21_fr') {
    const errors = facts.exportInvoiceErrors();
    if (errors.length) {
      return false;
    }
  }
  return facts.needsXml;
}

// Pure port of the DIN 5008 stock document title.
//
// Source: odoo-old/addons/l10n_din5008_stock/report/din5008_stock_templates.xml:5-10
// (Odoo 20), read by odoo-old/addons/l10n_din5008/report/din5008_report.xml:105-114.
// QWeb rendering stays in the caller.

import { pickingTypeReportName } from './picking-type';
import { isStockPicking, type StockPickingRecord } from './picking-record';

/** The record fields the title reads. */
export interface StockTitleInput extends StockPickingRecord {
  /** `o.picking_type_id.code`. */
  readonly pickingTypeCode?: string | null;
  /** `o.name`. */
  readonly pickingName?: string | null;
}

/** The two QWeb nodes of the title and their visible text. */
export interface StockDocumentTitle {
  /** `<t t-out="o.picking_type_id._get_code_report_name()"/>` (:7); null renders nothing. */
  readonly reportName: string | null;
  /** `<span t-field="o.name"/>` (:8); '' when the field is unset. */
  readonly pickingName: string;
  /**
   * The visible text: the whitespace between the two nodes collapses to one
   * space in HTML, and an empty part contributes nothing.
   */
  readonly text: string;
}

/**
 * `din5008_document_title` (din5008_stock_templates.xml:5-10): the picking
 * type's report name followed by the picking name. Another model is not a
 * stock picking: null means the template's span renders nothing.
 */
export function stockDocumentTitle(
  input: StockTitleInput | null | undefined,
): StockDocumentTitle | null {
  if (!isStockPicking(input)) {
    return null;
  }
  const reportName = pickingTypeReportName(input.pickingTypeCode);
  const pickingName = input.pickingName ?? '';
  const text = [reportName, pickingName].filter((part) => part != null && part !== '').join(' ');
  return { reportName, pickingName, text };
}

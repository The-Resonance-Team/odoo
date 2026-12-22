/**
 * `account.invoice.report._select_list` (report/invoice_report.py:10-11):
 * Odoo appends `table.move_id.l10n_latam_document_type_id` to the base selected
 * columns. Columns are plain strings here; the caller resolves the table.
 */
export function invoiceReportSelectList(columns: readonly string[]): string[] {
  return [...columns, 'move_id.l10n_latam_document_type_id'];
}

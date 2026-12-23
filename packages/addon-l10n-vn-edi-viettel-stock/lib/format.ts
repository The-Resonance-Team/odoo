// Pure port of the SInvoice wire formatting used by
// l10n_vn_edi_viettel_stock.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
//   SInvoiceService.format_date         :305-311
//   SInvoiceService.format_phone_number :313-317
// (Odoo 20 @ 67611077d3ee).
// The stock addon calls both from StockPicking._l10n_vn_edi_add_general_info
// and the buyer/seller blocks; only the conversions are ported here.

/**
 * SInvoiceService.format_date (sinvoice_service.py:305-311): every SInvoice
 * API uses seconds since the Unix epoch formatted as milliseconds. The
 * millisecond digits are always 000 because the system does not use them.
 * Odoo's naive datetime is read as UTC by the deployment; this port takes an
 * instant and drops below-second precision the same way.
 */
export function formatDate(date: Date | null | undefined): number {
  return date ? Math.trunc(date.getTime() / 1000) * 1000 : 0;
}

/**
 * SInvoiceService.format_phone_number (sinvoice_service.py:313-317):
 * a '+' becomes '00' and every non-digit is removed.
 */
export function formatPhoneNumber(number: string): string {
  return number.replaceAll('+', '00').replace(/[^0-9]+/g, '');
}

// Pure port of the SInvoice wire formatting of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
// (Odoo 20 @ 67611077d3ee).
// Recordsets, HTTP sessions and the ORM stay in the caller: these functions
// only convert values.

/**
 * SInvoiceService.format_date (sinvoice_service.py:305-311): every SInvoice
 * API uses seconds since the Unix epoch formatted as milliseconds. The
 * millisecond digits are always 000 because they are not used by the system.
 * Odoo's naive datetimes are read as UTC by the deployment; the rewrite takes
 * an instant and drops below-second precision the same way.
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

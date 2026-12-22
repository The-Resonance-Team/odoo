// Pure port of the DDT extensions to `account.move` document-type selection.
// Source: odoo-old/addons/l10n_it_stock_ddt/models/account_invoice.py
// (Odoo 20 @ 67611077d3ee), extending l10n_it_edi/models/account_move.py.
// The ORM fields, the compute wiring and the FatturaPA template stay in the
// caller: these functions decide the document-type features and flags.

/**
 * One TDxx entry of `_l10n_it_edi_document_type_mapping`. The named keys are
 * the ones the Odoo mapping uses today; the index signature keeps whatever a
 * base localization adds.
 */
export interface ItDocumentTypeInfo {
  readonly move_types?: readonly string[];
  readonly import_type?: string;
  readonly self_invoice?: boolean;
  readonly simplified?: boolean;
  readonly downpayment?: boolean;
  readonly professional_fees?: boolean;
  readonly debit_note?: boolean;
  readonly direct_invoice?: boolean;
  readonly partner_country_code?: string;
  readonly tax_tags?: ReadonlySet<string> | readonly string[];
  readonly services_or_goods?: string;
  readonly goods_in_italy?: boolean;
  readonly partner_in_eu?: boolean;
  readonly [feature: string]: unknown;
}

/** The TDxx mapping: insertion order is the document-type selection order. */
export type ItDocumentTypeMapping = Readonly<Record<string, ItDocumentTypeInfo>>;

/** The invoice features compared with the TDxx requirements. */
export interface InvoiceFeatures {
  readonly [feature: string]: unknown;
}

/**
 * The date part of an Odoo value, like `ddt.date_done.date()` or
 * `invoice_date`. Odoo datetimes are naive UTC, so the first ten chars of the
 * string are that date; a JS Date is formatted as its UTC day for the same
 * reason.
 */
function dateOnly(value: string | Date): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
}

/**
 * `_l10n_it_edi_document_type_mapping` (account_invoice.py:14-22): every TDxx
 * except TD07 requires a direct invoice, and TD24 is added for deferred
 * invoices (not direct). The base mapping is left untouched; assigning TD24
 * keeps an existing key's position, like a Python dict assignment.
 */
export function documentTypeMapping(base: ItDocumentTypeMapping): ItDocumentTypeMapping {
  const mapped: Record<string, ItDocumentTypeInfo> = {};
  for (const [documentType, info] of Object.entries(base)) {
    mapped[documentType] =
      documentType === 'TD07' ? { ...info } : { ...info, direct_invoice: true };
  }
  mapped['TD24'] = {
    move_types: ['out_invoice'],
    import_type: 'in_invoice',
    direct_invoice: false,
  };
  return mapped;
}

/**
 * `_l10n_it_edi_invoice_is_direct` (account_invoice.py:24-29): an invoice is
 * direct only when every linked DDT is done on the invoice date. No DDT means
 * direct; an unset date_done or invoice_date is never equal.
 */
export function invoiceIsDirect(
  ddtDateDone: readonly (string | Date | null | undefined)[],
  invoiceDate: string | Date | null,
): boolean {
  const invoiceDay = invoiceDate ? dateOnly(invoiceDate) : null;
  for (const dateDone of ddtDateDone) {
    if (!dateDone || dateOnly(dateDone) !== invoiceDay) {
      return false;
    }
  }
  return true;
}

/**
 * `_l10n_it_edi_features_for_document_type_selection` (account_invoice.py:31-34):
 * the base features plus whether the invoice is direct.
 */
export function featuresForDocumentTypeSelection<T extends InvoiceFeatures>(
  base: T,
  isDirect: boolean,
): T & { direct_invoice: boolean } {
  return { ...base, direct_invoice: isDirect };
}

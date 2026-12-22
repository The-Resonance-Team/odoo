// TicketBAI constants.
// Source: odoo-old/addons/l10n_es_edi_tbai/const.py:3-4,
// l10n_es_edi_tbai_document.py:340.

/**
 * TicketBAI-exclusive additions to the shared VAT regime catalog, sale side
 * only (const.py:4). Used by `_l10n_es_regime_available_codes`
 * (res_company.py:104-111).
 */
export const TBAI_EXTRA_CODES_SALE: readonly string[] = ['19', '51', '52', '53', '54'];

/** `L10N_ES_TBAI_VERSION` (l10n_es_edi_tbai_document.py:340). */
export const TBAI_VERSION = 1.2;

/**
 * `_get_header_values` (l10n_es_edi_tbai_document.py:387-392): the TicketBAI
 * version and the Odoo version. `release.version` is supplied by the caller.
 */
export function getHeaderValues(odooVersion: string): {
  tbaiVersion: number;
  odooVersion: string;
} {
  return { tbaiVersion: TBAI_VERSION, odooVersion };
}

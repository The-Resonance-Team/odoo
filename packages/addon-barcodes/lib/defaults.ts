// Pure defaults and session helpers around the barcode models.
// Sources: odoo-old/addons/barcodes/models
//   res_company.py _get_default_nomenclature :9-16
//   ir_http.py     session_info              :10-14

/** The XML id `res.company._get_default_nomenclature` resolves (res_company.py:9-16). */
export const DEFAULT_NOMENCLATURE_XML_ID = 'barcodes.default_barcode_nomenclature';

/** The fallback for `barcode.max_time_between_keys_in_ms` (ir_http.py:13). */
export const DEFAULT_MAX_TIME_BETWEEN_KEYS_IN_MS = 150;

export interface BarcodeSessionInfo {
  readonly max_time_between_keys_in_ms: number;
}

/**
 * `ir_http.session_info` (ir_http.py:10-14): only an internal user gets the
 * barcode key timeout, and a missing or zero config parameter falls back to
 * 150 ms. The config lookup and the super() payload are the caller's.
 */
export function barcodeSessionInfo(
  isInternalUser: boolean,
  maxTimeBetweenKeysInMs: number | null | undefined,
): BarcodeSessionInfo | null {
  if (!isInternalUser) {
    return null;
  }
  return {
    max_time_between_keys_in_ms: maxTimeBetweenKeysInMs || DEFAULT_MAX_TIME_BETWEEN_KEYS_IN_MS,
  };
}

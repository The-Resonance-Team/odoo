// The ES identification document keys the ID-type selector submits, and the
// selector's full option order (VAT first).
//
// Source: odoo-old/addons/l10n_es_website_sale_id_type/controllers/main.py:4-7
// (Odoo 20 @ 67611077d3ee).

/** `L10N_ES_ID_TYPE_KEYS` (controllers/main.py:4): the alternative ES documents. */
export const L10N_ES_ID_TYPE_KEYS = [
  'ES_FOREIGN_ID',
  'ES_PASSPORT',
  'ES_RES_CERT',
  'ES_OTHER_ID',
] as const;

/** An alternative ES identification document key. */
export type EsIdTypeKey = (typeof L10N_ES_ID_TYPE_KEYS)[number];

/**
 * `L10N_ES_ID_TYPE_SELECTOR_KEYS` (controllers/main.py:5-7): VAT is folded into
 * the same selector ahead of the alternative documents.
 */
export const L10N_ES_ID_TYPE_SELECTOR_KEYS = ['vat', ...L10N_ES_ID_TYPE_KEYS] as const;

/** A selector option key: `vat` or an alternative ES document. */
export type EsIdTypeSelectorKey = (typeof L10N_ES_ID_TYPE_SELECTOR_KEYS)[number];

/**
 * `key not in L10N_ES_ID_TYPE_KEYS` (controllers/main.py:40): whether a key is
 * one of the alternative ES documents kept by the selector.
 */
export function esIsIdTypeKey(key: string): key is EsIdTypeKey {
  return (L10N_ES_ID_TYPE_KEYS as readonly string[]).includes(key);
}

/**
 * `id_type in L10N_ES_ID_TYPE_SELECTOR_KEYS` (controllers/main.py:91): whether
 * the submitted selector key is one of the selector's options. An absent
 * `l10n_es_id_type` (None in Odoo) is not.
 */
export function esIsIdTypeSelectorKey(key: string | null | undefined): key is EsIdTypeSelectorKey {
  return key != null && (L10N_ES_ID_TYPE_SELECTOR_KEYS as readonly string[]).includes(key);
}

/** The metadata the selector renders for one option, e.g. `{'label': 'Passport'}`. */
export interface EsIdTypeMetadata {
  readonly label: string;
  readonly [metadataKey: string]: unknown;
}

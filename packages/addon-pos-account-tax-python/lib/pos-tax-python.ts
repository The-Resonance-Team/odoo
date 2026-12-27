// Pure port of Odoo 20 `pos_account_tax_python` account.tax extension.
// Source: odoo-old/addons/pos_account_tax_python/models/account_tax.py
// (pinned 67611077d3ee):
//   _load_pos_data_fields :8-10
//
// The manifest (`__manifest__.py`) auto-installs the bridge when both
// `account_tax_python` and `point_of_sale` are installed and adds
// `account_tax_python/static/src/helpers/*.js` to the POS assets bundle so the
// frontend can evaluate python-formula taxes. The asset wiring and JS helpers
// are out of scope; only the field-loading decision is ported.

/**
 * The tax field the POS must load so python-formula taxes carry their decoded
 * formula (`formula_decoded_info`) into the frontend evaluator.
 * Odoo: _load_pos_data_fields appends 'formula_decoded_info' (:10).
 */
export const POS_TAX_PYTHON_LOADED_FIELD = 'formula_decoded_info';

/**
 * `_load_pos_data_fields` (:8-10): extend the POS-loaded tax fields with
 * `formula_decoded_info`. The caller supplies the base field list (the
 * `super()` result); the bridge appends the field exactly as Odoo does.
 */
export function posTaxPythonLoadedFields(fields: readonly string[]): string[] {
  return [...fields, POS_TAX_PYTHON_LOADED_FIELD];
}

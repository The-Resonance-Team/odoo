// Pure port of the POS data model list of the Argentine localization.
//
// Source: odoo-old/addons/l10n_ar_pos/models/pos_session.py:8-13 (Odoo 20 @
// 67611077d3ee). The session recordset, the RPC loading and the ORM stay in
// the caller: this function decides the model names loaded into the POS.

/** The model of the AFIP responsibility types, loaded for Argentine companies. */
export const AFIP_RESPONSIBILITY_MODEL = 'l10n_ar.afip.responsibility.type';

/**
 * `_load_pos_data_models` (pos_session.py:8-13): for an Argentine company the
 * AFIP responsibility types are loaded too. Odoo checks
 * `self.env.company.country_id.code` and appends unconditionally, so a model
 * already in the list appears twice; the caller passes that company's code.
 * Returns a new array and leaves the input untouched.
 */
export function posDataModels(
  models: readonly string[],
  companyCountryCode: string | null,
): string[] {
  const data = [...models];
  if (companyCountryCode === 'AR') {
    data.push(AFIP_RESPONSIBILITY_MODEL);
  }
  return data;
}

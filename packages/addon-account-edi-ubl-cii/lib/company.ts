// Pure port of the res.company German tax number helper of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/res_company.py:11-17
//
// l10n_de is not a dependency, so the field is read only when it exists.

export interface L10nDeStnrInput {
  readonly countryCode?: string | null;
  readonly hasL10nDeStnrField: boolean;
  readonly l10nDeStnr?: string | null;
}

/**
 * _get_l10n_de_stnr (res_company.py:11-17): the Steuernummer (BT-32) of a
 * German company, or False when the country is not DE or l10n_de is not
 * installed.
 */
export function getL10nDeStnr(input: L10nDeStnrInput): string | null {
  if (input.countryCode === 'DE' && input.hasL10nDeStnrField) {
    return input.l10nDeStnr ?? null;
  }
  return null;
}

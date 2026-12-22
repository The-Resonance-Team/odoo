// POS data and EDI mode of the Spanish TicketBAI company.
// Source: odoo-old/addons/l10n_es_edi_tbai_pos/models/res_company.py:7-13.

/**
 * `res.company._load_pos_data_fields` (res_company.py:7-9): the super list
 * plus `l10n_es_tbai_is_enabled`, which the POS client needs to know whether
 * TicketBAI applies.
 */
export function posDataFields<T extends string>(
  fields: readonly T[],
): (T | 'l10n_es_tbai_is_enabled')[] {
  return [...fields, 'l10n_es_tbai_is_enabled'];
}

/**
 * `res.company._l10n_es_get_pos_edi_mode` (res_company.py:11-13): `tbai`
 * when the company has TicketBAI enabled, otherwise whatever the super
 * implementation returned (`false` in `l10n_es`, `verifactu` from the
 * Veri*factu POS addon).
 */
export function posEdiMode<T extends string | false>(
  isTbaiEnabled: boolean,
  superValue: T,
): 'tbai' | T {
  return isTbaiEnabled ? 'tbai' : superValue;
}

// Pure port of the Argentina partner extensions used by the POS.
//
// Source: odoo-old/addons/l10n_ar_pos/models/res_partner.py:9-21 and
// views/res_partner_views.xml:7-10 (Odoo 20 @ 67611077d3ee). Recordsets,
// ondelete hooks, XML-id resolution and the view stay in the caller: these
// functions decide the loaded field list, the field visibility and the error
// message.

import type { Id } from './types';

/** The UserError message of `_ar_unlink_except_master_data` (res_partner.py:14). */
export const AR_MASTER_DATA_UNLINK_ERROR = 'Deleting this partner is not allowed.';

/**
 * `_load_pos_data_fields` (res_partner.py:16-21): for an Argentine company
 * the POS partner data also loads the AFIP responsibility type. Odoo checks
 * `self.env.company.country_id.code`. Returns a new array and leaves the
 * input untouched.
 */
export function posDataFields(
  fields: readonly string[],
  companyCountryCode: string | null,
): string[] {
  const params = [...fields];
  if (companyCountryCode === 'AR') {
    params.push('l10n_ar_afip_responsibility_type_id');
  }
  return params;
}

/**
 * `_ar_unlink_except_master_data` (res_partner.py:9-14): the anonymous final
 * consumer (`l10n_ar.par_cfa`) is master data and cannot be deleted. Odoo
 * raises UserError on the first matching id; this returns the message, or
 * null when deletion is allowed. The caller resolves the xmlid and raises.
 */
export function arUnlinkErrorMessage(
  partnerIds: readonly Id[],
  consumidorFinalId: Id,
): string | null {
  for (const partnerId of partnerIds) {
    if (partnerId === consumidorFinalId) {
      return AR_MASTER_DATA_UNLINK_ERROR;
    }
  }
  return null;
}

/**
 * The `invisible` expression of the AFIP responsibility field
 * (res_partner_views.xml:9): `'AR' not in fiscal_country_codes`. The field is
 * shown when Argentina is present. `fiscal_country_codes` is a comma-joined
 * Char of country codes (account/models/partner.py:349-368), so Odoo does a
 * Python substring test on the string (e.g. "MAR" contains "AR");
 * `String.includes` reproduces that exactly.
 */
export function showAfipResponsibilityField(fiscalCountryCodes: string): boolean {
  return fiscalCountryCodes.includes('AR');
}

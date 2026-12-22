/** `res.partner.l10n_ke_exemption_number` (res_partner.py:10-13). */
export const KE_EXEMPTION_NUMBER_FIELD = 'l10n_ke_exemption_number';

/**
 * `_commercial_fields` extension
 * (l10n_ke_edi_tremol/models/res_partner.py:15-16): the exemption number is
 * propagated from a company to its contacts.
 */
export function keCommercialFields(base: readonly string[]): string[] {
  return [...base, KE_EXEMPTION_NUMBER_FIELD];
}

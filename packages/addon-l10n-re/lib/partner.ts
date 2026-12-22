/**
 * Partner decisions of the French localizations that apply to Réunion.
 *
 * Source: `l10n_fr_account/models/res_partner.py:29-37` (Odoo 20).
 */

/**
 * `_compute_same_vat_partner_id` override
 * (l10n_fr_account/models/res_partner.py:29-37): after the base compute, a
 * French partner's same-VAT candidate is cleared when both partners have a
 * SIRET and the SIRETs differ. Réunion partners count as French through
 * `l10n_fr_is_french`, which is the France/DOM-TOM country membership.
 */
export function shouldClearSameVatPartner(args: {
  readonly isFrench: boolean;
  readonly sameVatPartnerExists: boolean;
  readonly siret: string | null | undefined;
  readonly sameVatPartnerSiret: string | null | undefined;
}): boolean {
  if (!args.isFrench || !args.sameVatPartnerExists) return false;
  return Boolean(args.siret && args.sameVatPartnerSiret && args.siret !== args.sameVatPartnerSiret);
}

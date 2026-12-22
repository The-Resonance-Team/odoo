/**
 * TW branch of `res.partner._compute_is_company`.
 *
 * l10n_tw_edi_ecpay/models/res_partner.py:11-18: for a Taiwan partner the
 * company flag is forced to false and then set to true only when the partner
 * has a VAT number that is exactly eight digits. Non-TW partners fall through
 * to the base compute, which the caller still runs.
 */

export interface TwPartnerCompanyInput {
  readonly countryCode?: string | false;
  readonly vat?: string | false;
  readonly hasVat: boolean;
}

/**
 * res_partner.py:12-16. Returns `undefined` for a non-TW partner (the caller
 * runs `super()`), otherwise the computed flag.
 *
 * Odoo uses Python's `str.isdigit()`, which also accepts non-ASCII digits;
 * this rewrite tests ASCII digits only (a VAT id is ASCII in practice).
 */
export function partnerIsCompanyForTw(partner: TwPartnerCompanyInput): boolean | undefined {
  if (partner.countryCode !== 'TW') {
    return undefined;
  }
  if (partner.hasVat && partner.vat && /^\d+$/.test(partner.vat) && partner.vat.length === 8) {
    return true;
  }
  return false;
}

/**
 * Pure `res.partner` decisions from Odoo 20 `l10n_gr_edi/models/res_partner.py`.
 */

/** `_CONTRACTING_AUTHORITY_REGEX` (res_partner.py:7). */
export const CONTRACTING_AUTHORITY_CODE_REGEX = /^\d+\.\d+\.\d+$/;

/**
 * Whether a Greek contracting-authority code has the `d.d.d` shape.
 *
 * Odoo 20 `l10n_gr_edi/models/res_partner.py:39-45`
 * (`_check_l10n_gr_edi_contracting_authority_format`): only codes on Greek
 * partners are constrained, and an empty code is accepted.
 */
export function isValidContractingAuthorityCode(code: string | null | undefined): boolean {
  return !code || CONTRACTING_AUTHORITY_CODE_REGEX.test(code);
}

/**
 * The validation error for a contracting-authority code, or null when valid.
 *
 * Same Odoo source as {@link isValidContractingAuthorityCode}: the constraint
 * only fires for country `GR` with a non-empty code that does not match.
 * Odoo raises `ValidationError`; this port returns its message.
 */
export function contractingAuthorityCodeError(
  countryCode: string | null | undefined,
  code: string | null | undefined,
): string | null {
  if (countryCode === 'GR' && code && !CONTRACTING_AUTHORITY_CODE_REGEX.test(code)) {
    return 'The Greek contracting authority code format is invalid';
  }
  return null;
}

/**
 * Branch number for a partner, given its country.
 *
 * Odoo 20 `l10n_gr_edi/models/res_partner.py:31-37`
 * (`_compute_l10n_gr_edi_branch_number`): Greek partners keep their branch
 * number or default to 0; other countries clear it. Odoo's `False` becomes
 * `null`.
 */
export function branchNumberForCountry(
  countryCode: string | null | undefined,
  current: number | null | undefined,
): number | null {
  if (countryCode === 'GR') {
    return current || 0;
  }
  return null;
}

/**
 * Suggested EDI format for a partner.
 *
 * Odoo 20 `l10n_gr_edi/models/res_partner.py:52-53`
 * (`_get_suggested_invoice_edi_format`): `ubl_gr` when a contracting
 * authority code or name is set, otherwise the base implementation decides.
 * This port returns `undefined` for the base case.
 */
export function suggestedInvoiceEdiFormat(partner: {
  contractingAuthorityCode?: string | null;
  contractingAuthorityName?: string | null;
}): 'ubl_gr' | undefined {
  if (partner.contractingAuthorityCode || partner.contractingAuthorityName) {
    return 'ubl_gr';
  }
  return undefined;
}

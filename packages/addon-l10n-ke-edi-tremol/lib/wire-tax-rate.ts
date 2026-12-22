/**
 * Stored `l10n_ke.item.code.tax_rate` -> VAT class byte expected by the fiscal
 * device, from KRA's Tax Type code table (VSCU Specification Document v2.0,
 * section 4.1), transcribed from
 * l10n_ke_edi_tremol/models/account_move.py:13-26.
 *
 * 'B' and 'E' are legacy internal labels that do not match the KRA bytes:
 * 'A' (Taxable at 16%) is sent as 'B', 'B' (Taxable at 8%) as 'E', and
 * 'E' (Exempted) as 'A'.
 */
export const L10N_KE_WIRE_TAX_RATE: Readonly<Record<string, string>> = Object.freeze({
  A: 'B',
  B: 'E',
  C: 'C',
  D: 'D',
  E: 'A',
});

/**
 * `L10N_KE_WIRE_TAX_RATE.get(item_code.tax_rate, 'A')`
 * (l10n_ke_edi_tremol/models/account_move.py:225): the historical default 'A'
 * covers an unset tax rate and a line without an item code.
 */
export function wireTaxRate(storedTaxRate: string | null | undefined): string {
  return (storedTaxRate && L10N_KE_WIRE_TAX_RATE[storedTaxRate]) || 'A';
}

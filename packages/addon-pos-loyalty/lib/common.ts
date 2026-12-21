// Shared plain-value types and decisions of the pos_loyalty port.
// Source: odoo-old/addons/pos_loyalty/models/ (pinned 67611077d3ee).

/** A many2one value: null is Odoo's empty recordset. */
export type Ref = bigint | null;

/**
 * _is_program_pricelist_valid (pos_order.py:388-395) and its JS mirror
 * isProgramPricelistValid (pos_order.js:56-66): an unrestricted program
 * accepts any pricelist; otherwise the order's pricelist must be one of the
 * program's. An empty order pricelist never matches a restricted program,
 * as `empty_recordset in recordset` is False.
 */
export function isProgramPricelistValid(
  program: { readonly pricelistIds: readonly bigint[] },
  pricelistId: Ref,
): boolean {
  return (
    program.pricelistIds.length === 0 ||
    (pricelistId !== null && program.pricelistIds.includes(pricelistId))
  );
}

/**
 * A payment program (gift card or eWallet) funds a card instead of
 * discounting goods; several branches below special-case these two types.
 */
export function isPaymentProgramType(programType: string): boolean {
  return programType === 'gift_card' || programType === 'ewallet';
}

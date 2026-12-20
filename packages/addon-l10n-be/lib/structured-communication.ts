// Belgian structured communication ("OGM-VCS") invoice references.
//
// Source: odoo-old/addons/l10n_be/models/account_move.py:20-50
// (Odoo 20 @ 67611077d3ee). Recordsets and the invoice/partner fields stay in
// the caller: these functions take the partner reference, partner id or
// invoice id and return the reference string Odoo would compute.
//
// The last two digits are the first ten digits modulo 97, where a zero
// remainder becomes 97 (the Belgian check-number rule). Odoo formats the
// result as +++xxx/xxxx/xxxxCC+++.

/** An Odoo database id. Odoo uses ints; the rewrite stores bigints. */
export type BeRecordId = number | bigint;

/** `base % 97 or 97`: a remainder of 0 is reported as 97. */
function checkNumber(base: bigint): bigint {
  return base % 97n || 97n;
}

/** Odoo's shared tail: split 3/4/rest and append the two check digits. */
function formatReference(bbacomm: string): string {
  const check = checkNumber(BigInt(bbacomm)).toString().padStart(2, '0');
  return `+++${bbacomm.slice(0, 3)}/${bbacomm.slice(3, 7)}/${bbacomm.slice(7)}${check}+++`;
}

/**
 * _get_invoice_reference_be_partner (account_move.py:20-35): non-digits of
 * the partner reference are dropped, the last ten digits are kept and
 * left-padded with zeros; without a usable reference the partner id is used.
 */
export function invoiceReferenceForPartner(
  partnerRef: string | null | undefined,
  partnerId: BeRecordId,
): string {
  const digits = (partnerRef ?? '').replace(/\D/g, '') || String(partnerId);
  return formatReference(digits.slice(-10).padStart(10, '0'));
}

/**
 * _get_invoice_reference_be_invoice (account_move.py:37-50): the data is the
 * invoice id left-padded to ten digits. Unlike the partner branch, Odoo does
 * not truncate a longer id.
 */
export function invoiceReferenceForInvoice(invoiceId: BeRecordId): string {
  return formatReference(String(invoiceId).padStart(10, '0'));
}

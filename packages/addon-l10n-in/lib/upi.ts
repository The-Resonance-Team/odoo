// UPI payment QR payload of Odoo 20's l10n_in
// (l10n_in/models/account_invoice.py:464-480).

/**
 * Python's str() of a monetary float: integral values keep one decimal
 * ('110.0'), other values use JavaScript's shortest representation. Odoo
 * interpolates the float with %s, so this keeps the common invoice amounts
 * identical; exponent formatting for extreme values is not claimed.
 */
function pythonFloatStr(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

/** Odoo only builds the UPI QR for an Indian company with a UPI id on a customer invoice with a residual amount. */
export function shouldGenerateUpiQr(input: {
  readonly upiId: string | null | undefined;
  readonly amountResidual: number;
  readonly moveType: string;
}): boolean {
  return Boolean(input.upiId) && Boolean(input.amountResidual) && input.moveType === 'out_invoice';
}

/**
 * The payment URL of `_generate_qr_code` (account_invoice.py:465-480):
 * `upi://pay?pa=<upi>&pn=<company>&am=<residual>&tr=<reference or name>&tn=Payment for <name>`.
 * Odoo does not URL-encode the values; neither does this builder. The barcode
 * image and its data URI are not ported.
 */
export function upiPaymentUrl(input: {
  readonly upiId: string;
  readonly companyName: string;
  readonly amountResidual: number;
  readonly paymentReference: string | null | undefined;
  readonly moveName: string;
}): string {
  const reference = input.paymentReference || input.moveName;
  return (
    `upi://pay?pa=${input.upiId}&pn=${input.companyName}&am=${pythonFloatStr(input.amountResidual)}` +
    `&tr=${reference}&tn=Payment for ${input.moveName}`
  );
}

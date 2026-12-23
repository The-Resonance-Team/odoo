/**
 * ECPay carrier computes on sale.order: the pure port of
 * l10n_tw_edi_ecpay_sale/models/sale_order.py:58-76.
 *
 * Odoo assigns only when a compute's condition holds; with `store=True` and
 * `readonly=False` the previous value survives otherwise. The functions
 * return `undefined` for that "leave the stored value" case and the assigned
 * value otherwise, the same convention as the parent package's account.move
 * computes.
 */

export interface SaleOrderIsPrintInput {
  readonly loveCode?: string | false;
  /** Selection "1".."5" as stored, or false. */
  readonly carrierType?: string | number | false;
  readonly partnerVat?: string | false;
}

/**
 * sale_order.py:58-62 `_compute_is_print`: a love code, or a partner VAT with
 * the carrier type in `[1, 2]`, clears the print flag.
 *
 * The comparison is kept exactly: Odoo compares the stored selection string
 * ("1"/"2") with the integers 1 and 2, so a string carrier never matches. A
 * caller that passes a number matches.
 */
export function computeSaleOrderIsPrint(input: SaleOrderIsPrintInput): false | undefined {
  if (
    input.loveCode ||
    (input.partnerVat && (input.carrierType === 1 || input.carrierType === 2))
  ) {
    return false;
  }
  return undefined;
}

export interface SaleOrderLoveCodeInput {
  readonly isPrint?: boolean;
  /** Selection "1".."5" as stored, or false. */
  readonly carrierType?: string | number | false;
  readonly partnerVat?: string | false;
}

/**
 * sale_order.py:64-68 `_compute_love_code`: a print flag, a carrier type or a
 * partner VAT clears the love code.
 */
export function computeSaleOrderLoveCode(input: SaleOrderLoveCodeInput): false | undefined {
  if (input.isPrint || input.carrierType || input.partnerVat) {
    return false;
  }
  return undefined;
}

export interface SaleOrderCarrierInfoInput {
  readonly isPrint?: boolean;
  readonly loveCode?: string | false;
}

export interface SaleCarrierInfoValues {
  readonly carrierType: false;
  readonly carrierNumber: false;
  readonly carrierNumber2: false;
}

/**
 * sale_order.py:70-76 `_compute_carrier_info`: a print flag or a love code
 * clears the carrier type and both carrier numbers.
 */
export function computeSaleOrderCarrierInfo(
  input: SaleOrderCarrierInfoInput,
): SaleCarrierInfoValues | undefined {
  if (input.isPrint || input.loveCode) {
    return { carrierType: false, carrierNumber: false, carrierNumber2: false };
  }
  return undefined;
}

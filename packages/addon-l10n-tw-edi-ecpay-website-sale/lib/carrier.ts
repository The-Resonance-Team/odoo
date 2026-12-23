/**
 * ECPay carrier validity: the request bodies and response decisions of the
 * three check helpers.
 *
 * l10n_tw_edi_ecpay_website_sale/controllers/main.py:17-42. The HTTP client
 * (`call_ecpay_api`) and the AES envelope stay out of scope.
 */

/** The ECPay response fields the three checks read. */
export interface EcpayCarrierResponse {
  readonly RtnCode?: number | string;
  readonly IsExist?: string;
  readonly CompanyName?: string | false;
}

export interface MobileBarcodeCheckPayload {
  readonly MerchantID: string | false | undefined;
  readonly BarCode: string | false | undefined;
}

/** controllers/main.py:18-21: the `/CheckBarcode` request body. */
export function mobileBarcodeCheckPayload(
  merchantId: string | false | undefined,
  carrierNumber: string | false | undefined,
): MobileBarcodeCheckPayload {
  return { MerchantID: merchantId, BarCode: carrierNumber };
}

export interface TaxIdCheckPayload {
  readonly MerchantID: string | false | undefined;
  readonly UnifiedBusinessNo: string | false | undefined;
}

/** controllers/main.py:27-30: the `/GetCompanyNameByTaxID` request body. */
export function taxIdCheckPayload(
  merchantId: string | false | undefined,
  taxId: string | false | undefined,
): TaxIdCheckPayload {
  return { MerchantID: merchantId, UnifiedBusinessNo: taxId };
}

export interface LoveCodeCheckPayload {
  readonly MerchantID: string | false | undefined;
  readonly LoveCode: string | false | undefined;
}

/** controllers/main.py:36-39: the `/CheckLoveCode` request body. */
export function loveCodeCheckPayload(
  merchantId: string | false | undefined,
  loveCode: string | false | undefined,
): LoveCodeCheckPayload {
  return { MerchantID: merchantId, LoveCode: loveCode };
}

/**
 * controllers/main.py:17-24 `_is_valid_mobile_barcode`: `RtnCode == 1 and
 * IsExist == "Y"`. Python has no string-to-number coercion, so the numeric 1
 * and the string "Y" are compared exactly.
 */
export function isMobileBarcodeValid(response: EcpayCarrierResponse): boolean {
  return response.RtnCode === 1 && response.IsExist === 'Y';
}

/**
 * controllers/main.py:26-33 `_is_valid_tax_id`: `RtnCode == 1 and
 * CompanyName`. Odoo returns the company name itself when valid (the `and`
 * result); the boolean decision is returned here because the JSON-RPC client
 * only tests truthiness.
 */
export function isTaxIdValid(response: EcpayCarrierResponse): boolean {
  return response.RtnCode === 1 && Boolean(response.CompanyName);
}

/** controllers/main.py:35-42 `_is_valid_love_code`: `RtnCode == 1 and IsExist == "Y"`. */
export function isLoveCodeValid(response: EcpayCarrierResponse): boolean {
  return response.RtnCode === 1 && response.IsExist === 'Y';
}

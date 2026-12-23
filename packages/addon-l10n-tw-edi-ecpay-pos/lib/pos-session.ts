/**
 * ECPay carrier validation payloads and outcomes.
 *
 * l10n_tw_edi_ecpay_pos/models/pos_session.py:12-31. The HTTP call
 * (`call_ecpay_api`) and the `UserError` raise stay with the caller: these
 * functions build the request JSON and decide the error message.
 */

export interface EcpayCarrierCheckRequest {
  readonly MerchantID: string | false;
  readonly BarCode?: string;
  readonly LoveCode?: string;
}

export interface EcpayCarrierCheckResponse {
  readonly RtnCode?: number | string | null;
  readonly IsExist?: string | null;
}

/** pos_session.py:12-18 `l10n_tw_edi_check_mobile_barcode` request body. */
export function mobileBarcodeRequest(
  merchantId: string | false,
  barcode: string,
): EcpayCarrierCheckRequest {
  return { MerchantID: merchantId, BarCode: barcode };
}

/** pos_session.py:22-29 `l10n_tw_edi_check_love_code` request body. */
export function loveCodeRequest(
  merchantId: string | false,
  loveCode: string,
): EcpayCarrierCheckRequest {
  return { MerchantID: merchantId, LoveCode: loveCode };
}

/**
 * pos_session.py:19-20: a failed call or an unknown barcode raises
 * "Mobile barcode is invalid!". Python compares `RtnCode != 1`, so the string
 * "1" is an error too.
 */
export function mobileBarcodeError(response: EcpayCarrierCheckResponse): string | null {
  return response.RtnCode !== 1 || response.IsExist !== 'Y' ? 'Mobile barcode is invalid!' : null;
}

/** pos_session.py:30-31: the same decision for a love code. */
export function loveCodeError(response: EcpayCarrierCheckResponse): string | null {
  return response.RtnCode !== 1 || response.IsExist !== 'Y' ? 'Love code is invalid!' : null;
}

import type {
  C2bConfirmation,
  C2bRegisterInput,
  C2bRegisterPayload,
  LipaNaMpesaTransactionValues,
  QrCodeInput,
  QrCodePayload,
  SafaricomEndpoints,
  SafaricomIdentifierType,
  StkCallback,
  StkNotification,
  StkPushInput,
  StkPushPayload,
} from './types';

const SANDBOX = 'https://sandbox.safaricom.co.ke';
const PROD = 'https://api.safaricom.co.ke';

/** Endpoint map selected by `safaricom_test_mode` (Odoo: `_get_*_endpoint`). */
export function getSafaricomEndpoints(testMode: boolean): SafaricomEndpoints {
  const base = testMode ? SANDBOX : PROD;
  return {
    stkPush: `${base}/mpesa/stkpush/v1/processrequest`,
    oauth: `${base}/oauth/v1/generate?grant_type=client_credentials`,
    c2bRegister: `${base}/mpesa/c2b/v2/registerurl`,
    qrCode: `${base}/mpesa/qrcode/v1/generate`,
  };
}

/** `_get_business_shortcode`: first segment before '-'. */
export function getBusinessShortcode(businessShortCode: string): string {
  return businessShortCode.split('-')[0] ?? '';
}

/** `_get_till_number`: second segment after '-' (may be undefined when absent). */
export function getTillNumberFromShortCode(businessShortCode: string): string {
  return businessShortCode.split('-')[1] ?? '';
}

/**
 * `_format_phone_number`: keep digits, strip leading zeros, then prefix 254
 * when missing. An empty/invalid input yields '254' (Odoo does not guard this).
 */
export function formatSafaricomPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.startsWith('254')) {
    return digits;
  }
  return `254${digits}`;
}

/** `_get_password`: base64 of shortcode + passkey + timestamp. */
export function buildSafaricomPassword(
  businessShortCode: string,
  passkey: string,
  timestamp: string,
): string {
  const raw = `${getBusinessShortcode(businessShortCode)}${passkey}${timestamp}`;
  if (typeof btoa === 'function') {
    return btoa(raw);
  }
  return Buffer.from(raw, 'utf-8').toString('base64');
}

export function selectPartyB(
  identifierType: SafaricomIdentifierType,
  paybillNumber: string,
  tillNumber: string,
): { transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline'; partyB: string } {
  if (identifierType === 'paybill') {
    return { transactionType: 'CustomerPayBillOnline', partyB: paybillNumber };
  }
  return { transactionType: 'CustomerBuyGoodsOnline', partyB: tillNumber };
}

/**
 * Build the STK Push JSON body (Odoo: `mpesa_express_send_payment_request`).
 * The caller supplies the signed callback URL and password; HTTP/auth are out of scope.
 */
export function buildStkPushPayload(input: StkPushInput): StkPushPayload {
  const { transactionType, partyB } = selectPartyB(
    input.identifierType,
    input.paybillNumber,
    input.tillNumber,
  );
  const phone = formatSafaricomPhone(input.phoneNumber);
  return {
    BusinessShortCode: getBusinessShortcode(input.businessShortCode),
    Password: input.password,
    Timestamp: input.timestamp,
    TransactionType: transactionType,
    Amount: Math.trunc(input.amount),
    PartyA: phone,
    PartyB: partyB,
    PhoneNumber: phone,
    CallBackURL: input.callbackUrl,
    AccountReference: input.accountReference,
    TransactionDesc: input.transactionDesc,
  };
}

/** Whether an STK push response means the request was accepted (not paid yet). */
export function isStkPushAccepted(response: { readonly ResponseCode?: string }): boolean {
  return response.ResponseCode === '0';
}

/**
 * Parse an STK callback into the POS notification payload
 * (Odoo: `_notify_stk_callback`). Metadata is read only on success.
 */
export function parseStkCallback(stkCallback: StkCallback): StkNotification {
  const paymentSuccessful = stkCallback.ResultCode === 0;
  const metadata: Record<string, unknown> = {};
  if (paymentSuccessful && stkCallback.CallbackMetadata?.Item) {
    for (const item of stkCallback.CallbackMetadata.Item) {
      if (item.Name) {
        metadata[item.Name] = item.Value;
      }
    }
  }
  const phone = metadata['PhoneNumber'];
  return {
    merchant_request_id: stkCallback.MerchantRequestID,
    checkout_request_id: stkCallback.CheckoutRequestID,
    result_desc: stkCallback.ResultDesc,
    success: paymentSuccessful,
    transaction_id: String(metadata['MpesaReceiptNumber'] ?? ''),
    phone_number: phone === undefined || phone === null ? '' : String(phone),
  };
}

/** Select the C2B short code by identifier type (Odoo: `lipa_na_mpesa_register_urls`). */
export function selectC2bShortCode(
  identifierType: SafaricomIdentifierType,
  paybillNumber: string,
  tillNumber: string,
): string {
  return identifierType === 'paybill' ? paybillNumber : tillNumber;
}

/**
 * Build the C2B URL registration payload (Odoo: `lipa_na_mpesa_register_urls`).
 * URL signing and HTTP are the caller's responsibility.
 */
export function buildC2bRegisterPayload(input: C2bRegisterInput): C2bRegisterPayload {
  const baseUrl = input.baseUrl.replace('http://', 'https://');
  const shortcode = selectC2bShortCode(input.identifierType, input.paybillNumber, input.tillNumber);
  return {
    ShortCode: shortcode,
    ResponseType: 'Completed',
    ValidationURL: `${baseUrl}/c2b/validation/callback?payload=${input.signedHashPayload}`,
    ConfirmationURL: `${baseUrl}/c2b/confirmation/callback?payload=${input.signedHashPayload}`,
  };
}

/** Build the QR code request body (Odoo: `generate_qr_code`). */
export function buildQrCodePayload(input: QrCodeInput): QrCodePayload {
  const cpi = input.identifierType === 'paybill' ? input.paybillNumber : input.tillNumber;
  return {
    MerchantName: input.merchantName,
    RefNo: input.ref ?? '',
    Amount: Math.trunc(input.amount),
    TrxCode: input.trxCode ?? 'BG',
    CPI: cpi,
    Size: input.size ?? '300',
  };
}

/** Extract a Lipa na M-PESA transaction from a C2B confirmation callback. */
export function extractC2bTransaction(
  data: C2bConfirmation,
  receivedAt: Date,
): LipaNaMpesaTransactionValues {
  const name = [data.FirstName, data.MiddleName, data.LastName].filter(Boolean).join(' ');
  const amount = Math.trunc(Number(data.TransAmount ?? 0));
  return {
    trans_id: data.TransID ?? '',
    name,
    number: data.MSISDN ?? '',
    amount,
    received_at: receivedAt,
  };
}

/** Odoo skips creation when a transaction with the same `trans_id` exists. */
export function shouldCreateC2bTransaction(
  existingTransIds: readonly string[],
  transId: string,
): boolean {
  return !existingTransIds.includes(transId);
}

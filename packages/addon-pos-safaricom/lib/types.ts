export type SafaricomPaymentType = 'mpesa_express' | 'lipa_na_mpesa';
export type SafaricomIdentifierType = 'paybill' | 'till';

export interface SafaricomEndpoints {
  readonly stkPush: string;
  readonly oauth: string;
  readonly c2bRegister: string;
  readonly qrCode: string;
}

export interface StkPushInput {
  readonly businessShortCode: string;
  readonly password: string;
  readonly timestamp: string;
  readonly amount: number;
  readonly phoneNumber: string;
  readonly identifierType: SafaricomIdentifierType;
  readonly paybillNumber: string;
  readonly tillNumber: string;
  readonly callbackUrl: string;
  readonly accountReference: string;
  readonly transactionDesc: string;
}

export interface StkPushPayload {
  readonly BusinessShortCode: string;
  readonly Password: string;
  readonly Timestamp: string;
  readonly TransactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
  readonly Amount: number;
  readonly PartyA: string;
  readonly PartyB: string;
  readonly PhoneNumber: string;
  readonly CallBackURL: string;
  readonly AccountReference: string;
  readonly TransactionDesc: string;
}

export interface StkCallbackItem {
  readonly Name?: string;
  readonly Value?: unknown;
}

export interface StkCallback {
  readonly ResultCode?: number;
  readonly ResultDesc?: string;
  readonly CheckoutRequestID?: string;
  readonly MerchantRequestID?: string;
  readonly CallbackMetadata?: { readonly Item?: readonly StkCallbackItem[] };
}

export interface StkNotification {
  readonly merchant_request_id: string | undefined;
  readonly checkout_request_id: string | undefined;
  readonly result_desc: string | undefined;
  readonly success: boolean;
  readonly transaction_id: string;
  readonly phone_number: string;
}

export interface C2bRegisterInput {
  readonly baseUrl: string;
  readonly signedHashPayload: string;
  readonly identifierType: SafaricomIdentifierType;
  readonly paybillNumber: string;
  readonly tillNumber: string;
}

export interface C2bRegisterPayload {
  readonly ShortCode: string;
  readonly ResponseType: 'Completed';
  readonly ValidationURL: string;
  readonly ConfirmationURL: string;
}

export interface QrCodeInput {
  readonly merchantName: string;
  readonly ref?: string;
  readonly amount: number;
  readonly trxCode?: string;
  readonly identifierType: SafaricomIdentifierType;
  readonly paybillNumber: string;
  readonly tillNumber: string;
  readonly size?: string;
}

export interface QrCodePayload {
  readonly MerchantName: string;
  readonly RefNo: string;
  readonly Amount: number;
  readonly TrxCode: string;
  readonly CPI: string;
  readonly Size: string;
}

export interface C2bConfirmation {
  readonly TransID?: string;
  readonly TransAmount?: string | number;
  readonly MSISDN?: string;
  readonly FirstName?: string;
  readonly MiddleName?: string;
  readonly LastName?: string;
}

export interface LipaNaMpesaTransactionValues {
  readonly trans_id: string;
  readonly name: string;
  readonly number: string;
  readonly amount: number;
  readonly received_at: Date;
}

export interface ReceiptPayment {
  readonly id: number | string;
  readonly [key: string]: unknown;
}

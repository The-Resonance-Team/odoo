export type OpaqueId = number | string;

export type RazorpayAllowedPaymentMode = 'all' | 'card' | 'upi' | 'bharatqr';

export interface RazorpayPaymentMethodConfig {
  readonly razorpayTid: string;
  readonly razorpayUsername: string;
  readonly razorpayApiKey: string;
  readonly razorpayAllowedPaymentMode: RazorpayAllowedPaymentMode;
  readonly razorpayTestMode: boolean;
}

export type RazorpayEndpoint =
  | 'pay'
  | 'status'
  | 'cancel'
  | 'unified/refund'
  | 'void';

export interface RazorpayErrorResult {
  readonly error: string;
}

export interface RazorpayCancelErrorResult {
  readonly errorMessage: string;
}

export interface RazorpayPaymentSuccess {
  readonly success: true;
  readonly p2pRequestId: string;
}

export interface RazorpayRefundSuccess {
  readonly status?: string;
  readonly authCode?: string;
  readonly cardLastFourDigit?: string;
  readonly externalRefNumber?: string;
  readonly reverseReferenceNumber?: string;
  readonly txnId?: string;
  readonly paymentMode?: string;
  readonly paymentCardType?: string;
  readonly paymentCardBrand?: string;
  readonly nameOnCard?: string;
  readonly acquirerCode?: string;
  readonly postingDate?: number;
}

export interface RazorpayAuthorizedStatus {
  readonly status?: string;
  readonly authCode?: string;
  readonly cardLastFourDigit?: string;
  readonly externalRefNumber?: string;
  readonly reverseReferenceNumber?: string;
  readonly txnId?: string;
  readonly paymentMode?: string;
  readonly paymentCardType?: string;
  readonly paymentCardBrand?: string;
  readonly nameOnCard?: string;
  readonly acquirerCode?: string;
  readonly createdTime?: number;
  readonly p2pRequestId?: string;
  readonly settlementStatus?: string;
}

export interface RazorpayVoidOrRefundedStatus {
  readonly status: string;
  readonly settlementStatus?: string;
}

export interface RazorpayPendingStatus {
  readonly status: string;
}

export interface RazorpayFailedStatus {
  readonly error: string;
  readonly payment_messageCode?: string;
}

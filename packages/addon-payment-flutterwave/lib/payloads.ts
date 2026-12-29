import { PAYMENT_METHODS_MAPPING } from './const';
import { AUTH_RETURN_URL, RETURN_URL } from './routes';
import { joinUrl } from './url';

// re.sub(r"[^\d]", "", (self.partner_phone or "").replace("+", "00"))
// (payment_transaction.py:89)
export function normalizePartnerPhone(phone: string | null | undefined): string {
  return (phone ?? '').replaceAll('+', '00').replace(/[^\p{Nd}]/gu, '');
}

export interface PaymentLinkInput {
  readonly reference: string;
  readonly amount: number;
  readonly currency: string;
  readonly baseUrl: string;
  readonly partnerEmail: string;
  readonly partnerName: string;
  readonly partnerPhone?: string | null;
  readonly companyName: string;
  readonly companyId: number;
  readonly paymentMethodCode: string;
}

export interface PaymentLinkPayload {
  readonly tx_ref: string;
  readonly amount: number;
  readonly currency: string;
  readonly redirect_url: string;
  readonly customer: {
    readonly email: string;
    readonly name: string;
    readonly phonenumber: string;
  };
  readonly customizations: {
    readonly title: string;
    readonly logo: string;
  };
  readonly payment_options: string;
}

// _get_specific_rendering_values payload (payment_transaction.py:79-98)
export function buildPaymentLinkPayload(input: PaymentLinkInput): PaymentLinkPayload {
  return {
    tx_ref: input.reference,
    amount: input.amount,
    currency: input.currency,
    redirect_url: joinUrl(input.baseUrl, RETURN_URL),
    customer: {
      email: input.partnerEmail,
      name: input.partnerName,
      phonenumber: normalizePartnerPhone(input.partnerPhone),
    },
    customizations: {
      title: input.companyName,
      logo: joinUrl(input.baseUrl, `web/image/res.company/${input.companyId}/logo`),
    },
    payment_options: PAYMENT_METHODS_MAPPING[input.paymentMethodCode] ?? input.paymentMethodCode,
  };
}

export interface PaymentLinkRenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
}

// The rendering values returned once the payment link is created
// (payment_transaction.py:105-106).
export function paymentLinkRenderingValues(apiUrl: string): PaymentLinkRenderingValues {
  return { api_url: apiUrl, http_method: 'get' };
}

export interface TokenChargeInput {
  readonly token: string;
  readonly customerEmail: string;
  readonly amount: number;
  readonly currency: string;
  readonly companyCountryCode: string | null;
  readonly reference: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly ipAddress: string;
  readonly baseUrl: string;
}

export interface TokenChargeData {
  readonly token: string;
  readonly email: string;
  readonly amount: number;
  readonly currency: string;
  readonly country: string | null;
  readonly tx_ref: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly ip: string;
  readonly redirect_url: string;
}

// _send_payment_request payload (payment_transaction.py:108-129).
// `split_partner_name` and `get_customer_ip_address` are `payment` utilities,
// so the caller supplies the split names and the IP address.
export function buildTokenChargeData(input: TokenChargeInput): TokenChargeData {
  return {
    token: input.token,
    email: input.customerEmail,
    amount: input.amount,
    currency: input.currency,
    country: input.companyCountryCode,
    tx_ref: input.reference,
    first_name: input.firstName,
    last_name: input.lastName,
    ip: input.ipAddress,
    redirect_url: joinUrl(input.baseUrl, AUTH_RETURN_URL),
  };
}

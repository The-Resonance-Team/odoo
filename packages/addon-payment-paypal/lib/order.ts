// Pure port of the PayPal create-order payload of payment_paypal
// (payment_transaction.py:183-224, Odoo 20 @ 67611077d3ee).
import {
  formatPartnerAddress,
  formatShippingAddress,
  type PaypalAddressValues,
  type PaypalPartnerAddress,
  type PaypalShippingAddressInput,
} from './address';
import {
  prepareLineItemsPayload,
  type PaypalCurrency,
  type PaypalLineItems,
  type PaypalLineItemsPayload,
} from './line-items';
import { preparePaymentSourcePayload, type PaypalPaymentSourceInput } from './payment-source';

export interface PaypalProviderInfo {
  readonly paypalEmailAccount: string | null;
  readonly companyName: string;
  readonly companyEmail: string | null;
}

/** `_paypal_prepare_purchase_units_payload`. */
export function preparePurchaseUnitsPayload(input: {
  readonly reference: string;
  readonly companyName: string;
  readonly provider: PaypalProviderInfo;
  readonly shippingAddressValues: { readonly shipping?: PaypalAddressValues };
  readonly lineItemsPayload: PaypalLineItemsPayload;
}): Record<string, unknown> {
  const payeeData: {
    display_data: { brand_name: string; business_email?: string };
    email_address: string | null;
  } = {
    display_data: { brand_name: input.provider.companyName },
    email_address: input.provider.paypalEmailAccount,
  };
  if (input.provider.companyEmail) {
    payeeData.display_data.business_email = input.provider.companyEmail;
  }
  return {
    reference_id: input.reference,
    description: `${input.companyName}: ${input.reference}`,
    payee: payeeData,
    ...input.shippingAddressValues,
    ...input.lineItemsPayload,
  };
}

export interface PaypalOrderInput {
  readonly partner: PaypalPartnerAddress & { readonly isPublic: boolean };
  readonly company: { readonly name: string; readonly countryCode: string | null };
  readonly provider: PaypalProviderInfo;
  readonly reference: string;
  readonly currency: PaypalCurrency;
  readonly amount: number;
  readonly lineItems: PaypalLineItems;
  readonly shipping?: PaypalShippingAddressInput;
  readonly paymentSource: Omit<
    PaypalPaymentSourceInput,
    'reference' | 'invoiceAddressValues' | 'hasShipping'
  >;
}

/** `_paypal_prepare_order_payload`: the create-order request body. */
export function prepareOrderPayload(input: PaypalOrderInput): Record<string, unknown> {
  let invoiceAddressValues: PaypalAddressValues;
  let shippingAddressValues: { shipping?: PaypalAddressValues };
  if (input.partner.isPublic) {
    invoiceAddressValues = { address: { country_code: input.company.countryCode } };
    shippingAddressValues = {};
  } else {
    invoiceAddressValues = formatPartnerAddress(input.partner);
    shippingAddressValues = formatShippingAddress(input.shipping ?? {});
  }

  return {
    intent: 'CAPTURE',
    purchase_units: [
      preparePurchaseUnitsPayload({
        reference: input.reference,
        companyName: input.company.name,
        provider: input.provider,
        shippingAddressValues,
        lineItemsPayload: prepareLineItemsPayload({
          currency: input.currency,
          amount: input.amount,
          lineItems: input.lineItems,
        }),
      }),
    ],
    payment_source: preparePaymentSourcePayload({
      ...input.paymentSource,
      reference: input.reference,
      invoiceAddressValues,
      hasShipping: Boolean(shippingAddressValues.shipping),
    }),
  };
}

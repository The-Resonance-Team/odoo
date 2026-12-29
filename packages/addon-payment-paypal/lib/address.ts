// Pure port of payment_paypal/utils.py address formatting (Odoo 20 @
// 67611077d3ee, utils.py:8-65). Recordsets are plain values; an empty record
// (Odoo False) is null. PayPal payload keys keep PayPal's own spelling.

export interface PaypalPartnerAddress {
  readonly email: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  /** `state_id.code`. */
  readonly stateCode: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  /** `country_id.code`; null models an empty country recordset. */
  readonly countryCode: string | null;
}

export interface PaypalShippingPartnerAddress extends PaypalPartnerAddress {
  /** `country_id.state_required`. */
  readonly countryStateRequired?: boolean;
  /** `country_id.zip_applicability`: 'required', 'optional' or 'hidden'. */
  readonly countryZipApplicability?: string | null;
}

export interface PaypalAddressValues {
  email_address?: string;
  /** PayPal address members; null models an Odoo False value. */
  address?: Record<string, string | null>;
}

/**
 * `format_partner_address` (utils.py:8-38): email plus the non-empty address
 * lines. PayPal requires at least a country code when an address is sent, so
 * a partner without a country only contributes its email.
 */
export function formatPartnerAddress(partner: PaypalPartnerAddress): PaypalAddressValues {
  const addressValues: PaypalAddressValues = partner.email ? { email_address: partner.email } : {};
  if (partner.countryCode === null) return addressValues;

  const mapping: Record<string, string | null> = {
    address_line_1: partner.street,
    address_line_2: partner.street2,
    admin_area_1: partner.stateCode,
    admin_area_2: partner.city,
    postal_code: partner.zip,
    country_code: partner.countryCode,
  };
  const address: Record<string, string> = {};
  for (const [key, value] of Object.entries(mapping)) {
    if (value) address[key] = value;
  }
  addressValues.address = address;
  return addressValues;
}

export interface PaypalShippingAddressInput {
  /**
   * `sale_order_ids[0].partner_shipping_id`. Present (even as null) models a
   * non-empty sale order set: Odoo then never falls back to invoices.
   */
  readonly saleOrderShippingPartner?: PaypalShippingPartnerAddress | null;
  /** `invoice_ids[0].partner_shipping_id`; only read without sale orders. */
  readonly invoiceShippingPartner?: PaypalShippingPartnerAddress | null;
}

/**
 * `format_shipping_address` (utils.py:41-65): the `shipping` payload member,
 * only when the sales order/invoice delivery address is complete enough for
 * PayPal (street, city, country, zip when required, state when required).
 */
export function formatShippingAddress(input: PaypalShippingAddressInput): {
  shipping?: PaypalAddressValues;
} {
  let partner: PaypalShippingPartnerAddress | null;
  if (input.saleOrderShippingPartner !== undefined) {
    partner = input.saleOrderShippingPartner;
  } else if (input.invoiceShippingPartner !== undefined) {
    partner = input.invoiceShippingPartner;
  } else {
    return {};
  }
  if (
    partner?.street &&
    partner.city &&
    partner.countryCode !== null &&
    (partner.zip || partner.countryZipApplicability !== 'required') &&
    (partner.stateCode !== null || !partner.countryStateRequired)
  ) {
    return { shipping: formatPartnerAddress(partner) };
  }
  return {};
}

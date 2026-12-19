// Shipping address payload for Stripe API requests.
// Source: Odoo 20 addons/payment_stripe/utils.py:43-84.

/** The partner fields the shipping address formatter reads. */
export interface ShippingPartnerValues {
  readonly city: string | null;
  readonly countryCode: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly stateName: string | null;
  readonly name: string | null;
  readonly parentName: string | null;
}

/** The transaction fields that may hold a sales order or invoice (utils.py:43-61). */
export interface ShippingSourceInput {
  readonly hasSaleOrderField: boolean;
  readonly saleOrderShippingPartner: ShippingPartnerValues | null;
  readonly hasInvoiceField: boolean;
  readonly invoiceShippingPartner: ShippingPartnerValues | null;
}

/**
 * `format_shipping_address` (utils.py:64-84): the shipping address in Stripe payload form,
 * falling back to the parent partner's name.
 */
export function formatShippingAddress(
  shippingPartner: ShippingPartnerValues,
): Readonly<Record<string, string>> {
  return {
    'shipping[address][city]': shippingPartner.city || '',
    'shipping[address][country]': shippingPartner.countryCode || '',
    'shipping[address][line1]': shippingPartner.street || '',
    'shipping[address][line2]': shippingPartner.street2 || '',
    'shipping[address][postal_code]': shippingPartner.zip || '',
    'shipping[address][state]': shippingPartner.stateName || '',
    'shipping[name]': shippingPartner.name || shippingPartner.parentName || '',
  };
}

/**
 * The shipping partner selection in `include_shipping_address` (utils.py:43-61): the first
 * sales order's shipping partner when the field exists and is set, otherwise the first
 * invoice's, otherwise none.
 */
export function selectShippingPartner(input: ShippingSourceInput): ShippingPartnerValues | null {
  if (input.hasSaleOrderField && input.saleOrderShippingPartner) {
    return input.saleOrderShippingPartner;
  }
  if (input.hasInvoiceField && input.invoiceShippingPartner) {
    return input.invoiceShippingPartner;
  }
  return null;
}

/**
 * `include_shipping_address` (utils.py:43-61): the formatted shipping address, or an empty
 * payload when the transaction is linked to neither a sales order nor an invoice.
 */
export function includeShippingAddress(
  input: ShippingSourceInput,
): Readonly<Record<string, string>> {
  const partner = selectShippingPartner(input);
  return partner ? formatShippingAddress(partner) : {};
}

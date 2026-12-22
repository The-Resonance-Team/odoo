// Checkout billing-address requirements for Spanish e-commerce.
//
// Source: odoo-old/addons/l10n_es_website_sale/models/res_partner.py:8-39
// (Odoo 20 @ 67611077d3ee), on top of website_sale's base method.
import { esIsWithinSimplifiedInvoiceLimit } from './limits';

/** `vat` is the field name Odoo adds or discards (res_partner.py:28-37). */
export const VAT_FIELD = 'vat';

export interface MandatoryBillingAddressInput {
  /**
   * The field names `super()._get_mandatory_billing_address_fields()`
   * returned (res_partner.py:17). The base method owns the country rules.
   */
  readonly fieldNames: ReadonlySet<string>;
  /** `self.env.company.country_code` (res_partner.py:19). */
  readonly companyCountryCode: string | null;
  /** `self.env.company.l10n_es_simplified_invoice_limit` (res_partner.py:33). */
  readonly simplifiedInvoiceLimit: number;
  /**
   * `kwargs['order_sudo'].amount_total` (res_partner.py:25). Odoo's empty
   * recordset is falsy, so null or undefined means no order was forwarded.
   */
  readonly orderAmountTotal?: number | null;
}

/**
 * `_get_mandatory_billing_address_fields` (res_partner.py:8-39): for a Spanish
 * company, VAT is optional exactly when an order total is at or below the
 * simplified-invoice limit, whatever the customer's billing country. Without
 * an order the amount cannot be determined, so VAT stays mandatory.
 *
 * Odoo mutates the set returned by super(); this port copies the input set and
 * returns the resulting set, so the caller's value is left untouched.
 */
export function esMandatoryBillingAddressFields(input: MandatoryBillingAddressInput): Set<string> {
  const fieldNames = new Set(input.fieldNames);

  if (input.companyCountryCode !== 'ES') {
    return fieldNames;
  }

  if (input.orderAmountTotal == null) {
    fieldNames.add(VAT_FIELD);
    return fieldNames;
  }

  if (esIsWithinSimplifiedInvoiceLimit(input.orderAmountTotal, input.simplifiedInvoiceLimit)) {
    fieldNames.delete(VAT_FIELD);
  } else {
    fieldNames.add(VAT_FIELD);
  }

  return fieldNames;
}

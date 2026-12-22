// Pure port of the DIN 5008 sale main-address override.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_order_layout.xml:4-27
// (Odoo 20), which inserts an `address` before the
// `din5008_report_main_address` div of
// odoo-old/addons/l10n_din5008/report/din5008_report.xml. The contact widget
// and the markup stay in the caller.

import { samePartner, type SaleAddressPartner } from './partner';
import { isSaleOrder, type SaleRecord } from './sale-record';
import { taxIdentifierLine, type TaxIdentifierLine } from './tax-identifier';

/** The record fields the main-address decision reads. */
export interface MainAddressInput extends SaleRecord {
  /** `doc.partner_id`. */
  readonly partner?: SaleAddressPartner | null;
  /** `doc.partner_invoice_id`. */
  readonly invoicePartner?: SaleAddressPartner | null;
  /** `doc.partner_id.commercial_partner_id`. */
  readonly commercialPartnerOfPartner?: SaleAddressPartner | null;
  /** `doc.env.context.get('proforma')` is truthy. */
  readonly proforma?: boolean;
  /** `doc.company_id.account_fiscal_country_id.vat_label`. */
  readonly vatLabel?: string | null;
}

export interface MainAddressPlan {
  /** The override renders: `doc and doc._name == 'sale.order' and doc.partner_id` (:6). */
  readonly showOverride: boolean;
  /** The partner the main address renders; null is an empty address. */
  readonly addressPartnerId: number | null;
  /** The VAT line under the address; null when it does not render. */
  readonly taxIdentifier: TaxIdentifierLine | null;
}

/**
 * The address and VAT line of the main address
 * (din5008_sale_order_layout.xml:6-24). A proforma renders the invoice partner
 * and shows its VAT only when the order partner's commercial entity is the
 * invoice partner and the invoice partner has a VAT (:8-14); otherwise the
 * order partner renders with its own VAT (:16-22).
 */
export function mainAddressPlan(input: MainAddressInput | null | undefined): MainAddressPlan {
  if (!isSaleOrder(input) || input.partner == null) {
    return { showOverride: false, addressPartnerId: null, taxIdentifier: null };
  }
  if (input.proforma) {
    const invoice = input.invoicePartner ?? null;
    const commercial = input.commercialPartnerOfPartner ?? null;
    return {
      showOverride: true,
      addressPartnerId: invoice?.id ?? null,
      taxIdentifier: samePartner(commercial, invoice)
        ? taxIdentifierLine(invoice?.vat, input.vatLabel)
        : null,
    };
  }
  return {
    showOverride: true,
    addressPartnerId: input.partner.id,
    taxIdentifier: taxIdentifierLine(input.partner.vat, input.vatLabel),
  };
}

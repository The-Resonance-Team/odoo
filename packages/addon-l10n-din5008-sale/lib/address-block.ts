// Pure port of the DIN 5008 sale secondary address block.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:52-91
// (Odoo 20). The contact widget, the address markup and the partner values
// stay in the caller; this module decides which cells render and which
// partner each cell reads.

import { samePartner, type SaleAddressPartner } from './partner';
import { isSaleOrder, type SaleRecord } from './sale-record';
import { taxIdentifierLine, type TaxIdentifierLine } from './tax-identifier';

/**
 * Contact-widget fields of every address in the addon
 * (din5008_sale_templates.xml:61,65,76,82,86;
 * din5008_sale_order_layout.xml:9,17): address, name and phone, with no
 * marker. The widget rendering itself is out of scope.
 */
export const SALE_ADDRESS_CONTACT_FIELDS = ['address', 'name', 'phone'] as const;

/** The four cell variants of the block. */
export type SaleAddressCellKind =
  | 'shipping'
  | 'invoicing'
  | 'invoicing-and-shipping'
  | 'beneficiary';

/** One `<td class="shipping_address">` of the block. */
export interface SaleAddressCell {
  readonly kind: SaleAddressCellKind;
  /** The bold label, exactly the Odoo source string. */
  readonly label: string;
  /**
   * The partner whose contact address renders. Null is the empty recordset:
   * Odoo still renders the cell and its address is empty.
   */
  readonly partnerId: number | null;
  /** The VAT line under the beneficiary address; null when it does not render. */
  readonly taxIdentifier: TaxIdentifierLine | null;
}

/** The labels, in source order (din5008_sale_templates.xml:60,64,75,81,85). */
export const SALE_ADDRESS_CELL_LABELS = {
  shipping: 'Shipping Address:',
  beneficiary: 'Beneficiary:',
  'invoicing-and-shipping': 'Invoicing and Shipping Address:',
  invoicing: 'Invoicing Address:',
} as const;

/** The record fields the address-block decision reads. */
export interface SaleAddressBlockInput extends SaleRecord {
  /** `doc.partner_id`. */
  readonly commercialPartner?: SaleAddressPartner | null;
  /** `doc.partner_invoice_id`. */
  readonly invoicePartner?: SaleAddressPartner | null;
  /** `doc.partner_shipping_id`. */
  readonly deliveryPartner?: SaleAddressPartner | null;
  /** `doc.env.context.get('proforma')` is truthy. */
  readonly proforma?: boolean;
  /** `doc.company_id.account_fiscal_country_id.vat_label`. */
  readonly vatLabel?: string | null;
}

export interface SaleAddressBlockPlan {
  /** The outer `<tr>` renders: the record is a sale.order (:53). */
  readonly showRow: boolean;
  readonly cells: readonly SaleAddressCell[];
}

/**
 * The cells of `din5008_address_block` (din5008_sale_templates.xml:53-90), in
 * QWeb order. A proforma shows a shipping cell for another delivery partner
 * and a beneficiary cell for another invoice partner, the latter rendering
 * the commercial partner and its VAT (:58-70). Otherwise, when either the
 * invoice or the delivery partner differs from the commercial one (:72), it
 * shows one combined cell when invoice and delivery are equal (:73-78), else
 * separate shipping and invoicing cells (:79-88).
 */
export function saleAddressBlockPlan(
  input: SaleAddressBlockInput | null | undefined,
): SaleAddressBlockPlan {
  if (!isSaleOrder(input)) {
    return { showRow: false, cells: [] };
  }
  const commercial = input.commercialPartner ?? null;
  const invoice = input.invoicePartner ?? null;
  const delivery = input.deliveryPartner ?? null;
  const cells: SaleAddressCell[] = [];
  if (input.proforma) {
    if (delivery != null && !samePartner(delivery, commercial)) {
      cells.push({
        kind: 'shipping',
        label: SALE_ADDRESS_CELL_LABELS.shipping,
        partnerId: delivery.id,
        taxIdentifier: null,
      });
    }
    if (invoice != null && !samePartner(invoice, commercial)) {
      cells.push({
        kind: 'beneficiary',
        label: SALE_ADDRESS_CELL_LABELS.beneficiary,
        partnerId: commercial?.id ?? null,
        taxIdentifier: taxIdentifierLine(commercial?.vat, input.vatLabel),
      });
    }
    return { showRow: true, cells };
  }
  if (samePartner(commercial, invoice) && samePartner(commercial, delivery)) {
    return { showRow: true, cells };
  }
  if (samePartner(invoice, delivery)) {
    cells.push({
      kind: 'invoicing-and-shipping',
      label: SALE_ADDRESS_CELL_LABELS['invoicing-and-shipping'],
      partnerId: delivery?.id ?? null,
      taxIdentifier: null,
    });
    return { showRow: true, cells };
  }
  cells.push({
    kind: 'shipping',
    label: SALE_ADDRESS_CELL_LABELS.shipping,
    partnerId: delivery?.id ?? null,
    taxIdentifier: null,
  });
  cells.push({
    kind: 'invoicing',
    label: SALE_ADDRESS_CELL_LABELS.invoicing,
    partnerId: invoice?.id ?? null,
    taxIdentifier: null,
  });
  return { showRow: true, cells };
}

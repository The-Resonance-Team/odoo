// Pure port of the DIN 5008 stock secondary address block.
//
// Source: odoo-old/addons/l10n_din5008_stock/report/din5008_stock_templates.xml:11-39
// (Odoo 20). The contact widget, the address markup and the partner values stay
// in the caller; this module decides which cells render and which partner each
// cell reads.

import { mainAddressPartnerId, type DeliveryAddressInput } from './delivery-address';
import { isStockPicking } from './picking-record';
import { taxIdentifierLine, type TaxIdentifierLine } from './tax-identifier';

/**
 * Contact-widget fields of every address in the block (:16,20,26,34):
 * address, name and phone, with no marker.
 */
export const STOCK_ADDRESS_CONTACT_FIELDS = ['address', 'name', 'phone'] as const;

/** The four cell variants of the block. */
export type StockAddressCellKind = 'vendor' | 'warehouse' | 'beneficiary' | 'customer';

/** One address cell of the `<td class="shipping_address">` (:13). */
export interface StockAddressCell {
  readonly kind: StockAddressCellKind;
  /** The bold label, exactly the Odoo source string. */
  readonly label: string;
  /** The partner whose contact address renders; null is the empty recordset. */
  readonly partnerId: number | null;
  /** The VAT line under a beneficiary address; null when it does not render. */
  readonly taxIdentifier: TaxIdentifierLine | null;
}

/** The labels, in source order (:15,19,25,33). */
export const STOCK_ADDRESS_CELL_LABELS = {
  vendor: 'Vendor Address:',
  warehouse: 'Warehouse Address:',
  beneficiary: 'Beneficiary:',
  customer: 'Customer Address:',
} as const;

/** The record fields the address-block decision reads. */
export interface StockAddressBlockInput extends DeliveryAddressInput {
  /** `o.partner_id.commercial_partner_id`; null is the empty recordset. */
  readonly commercialPartnerId?: number | null;
  /** `o.partner_id.vat`. */
  readonly partnerVat?: string | null;
  /** `o.partner_id.company_id.account_fiscal_country_id.vat_label` (:28). */
  readonly partnerCompanyVatLabel?: string | null;
  /** `o.company_id.account_fiscal_country_id.vat_label` (:28). */
  readonly companyVatLabel?: string | null;
}

export interface StockAddressBlockPlan {
  /** The outer `<tr>` renders (:12): a stock.picking with a partner. */
  readonly showRow: boolean;
  /** The cells inside it, in QWeb order. */
  readonly cells: readonly StockAddressCell[];
}

// Recordset identity as the template compares `.id`: an empty recordset is
// False, so two empties are equal and an empty differs from any id.
function sameId(left: number | null | undefined, right: number | null | undefined): boolean {
  return (left ?? null) === (right ?? null);
}

/**
 * The address block of the delivery report
 * (din5008_stock_templates.xml:12-38). The row renders for every stock.picking
 * with a partner; the operation type then selects the cell: the partner for an
 * incoming (Vendor) or internal (Warehouse) operation, and for an outgoing one
 * the beneficiary and customer cells decided by the main address box (:23-35).
 */
export function stockAddressBlockPlan(
  input: StockAddressBlockInput | null | undefined,
): StockAddressBlockPlan {
  if (!isStockPicking(input) || input.partnerId == null) {
    return { showRow: false, cells: [] };
  }
  const partnerId = input.partnerId;
  const commercialPartnerId = input.commercialPartnerId ?? null;
  const cells: StockAddressCell[] = [];
  switch (input.pickingTypeCode) {
    case 'incoming':
      cells.push({
        kind: 'vendor',
        label: STOCK_ADDRESS_CELL_LABELS.vendor,
        partnerId,
        taxIdentifier: null,
      });
      break;
    case 'internal':
      cells.push({
        kind: 'warehouse',
        label: STOCK_ADDRESS_CELL_LABELS.warehouse,
        partnerId,
        taxIdentifier: null,
      });
      break;
    case 'outgoing': {
      const mainAddressId = mainAddressPartnerId(input);
      if (!sameId(mainAddressId, commercialPartnerId)) {
        cells.push({
          kind: 'beneficiary',
          label: STOCK_ADDRESS_CELL_LABELS.beneficiary,
          partnerId: commercialPartnerId,
          taxIdentifier: taxIdentifierLine(
            input.partnerVat,
            input.partnerCompanyVatLabel,
            input.companyVatLabel,
          ),
        });
      }
      if (!sameId(mainAddressId, partnerId)) {
        cells.push({
          kind: 'customer',
          label: STOCK_ADDRESS_CELL_LABELS.customer,
          partnerId: commercialPartnerId,
          taxIdentifier: null,
        });
      }
      break;
    }
    default:
      break;
  }
  return { showRow: true, cells };
}

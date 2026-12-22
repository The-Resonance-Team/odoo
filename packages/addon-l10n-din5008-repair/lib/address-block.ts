// Pure port of the DIN 5008 repair address block.
//
// Source: odoo-old/addons/l10n_din5008_repair/report/
// din5008_repair_order_layout.xml:6-17 (Odoo 20), the `address` variable of the
// base layout: the contact widget over the partner with a fixed field list,
// and the VAT line with the fiscal country's label.
// odoo-old/addons/l10n_din5008/report/din5008_report.xml renders it.

import { isRepairOrder, type RepairRecord } from './repair-record';

/** The contact widget's field list (:9): fields, no marker. */
export const ADDRESS_CONTACT_FIELDS = ['address', 'name', 'phone'] as const;

/** The record fields the address block reads. */
export type RepairAddressBlockInput = RepairRecord;

/** What the layout template decides for one record. */
export interface RepairAddressBlockPlan {
  /** `t-if="o and o._name == 'repair.order' and o.partner_id"`: the whole block. */
  readonly showAddressBlock: boolean;
  /** The contact widget fields. */
  readonly contactFields: readonly string[];
  /** `no_marker: True` (:9). */
  readonly noMarker: boolean;
  /** `t-if="o.partner_id.vat"`: the VAT line under the address. */
  readonly showTaxId: boolean;
  /** The VAT line's label: the fiscal country's vat_label, or "Tax ID" (:12-14). */
  readonly taxIdLabel: string;
  /** The partner VAT value (:15). */
  readonly taxId: string | null;
}

/** The VAT label: the fiscal country's, with Odoo's "Tax ID" fallback (:13-14). */
export function taxIdLabel(companyVatLabel?: string | null): string {
  return companyVatLabel ? companyVatLabel : 'Tax ID';
}

/**
 * The plan of the repair address block (:6-17). The block renders only for a
 * repair order with a partner; the VAT line only when the partner has a VAT.
 */
export function repairAddressBlockPlan(
  input: RepairAddressBlockInput | null | undefined,
): RepairAddressBlockPlan {
  const showAddressBlock = isRepairOrder(input) && Boolean(input?.partnerId);
  const taxId = input?.partnerVat ? input.partnerVat : null;
  return {
    showAddressBlock,
    contactFields: ADDRESS_CONTACT_FIELDS,
    noMarker: true,
    showTaxId: showAddressBlock && taxId !== null,
    taxIdLabel: taxIdLabel(input?.companyVatLabel),
    taxId,
  };
}

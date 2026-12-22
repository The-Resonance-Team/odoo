// Pure port of the DIN 5008 repair model guard.
//
// Source: odoo-old/addons/l10n_din5008_repair/report/
// din5008_repair_templates.xml:4,24 and din5008_repair_order_layout.xml:6
// (Odoo 20): `o and o._name == 'repair.order'`. The record itself stays in
// the caller.

import type { CalendarDate } from './calendar-date';

export const REPAIR_ORDER_MODEL = 'repair.order';

/** The repair.order fields the DIN 5008 templates read. */
export interface RepairRecord {
  /** `o._name`. */
  readonly _name?: string | null;
  /** `o.state`. */
  readonly state?: string | null;
  /** `o.product_id.name`; null when `o.product_id` is unset. */
  readonly productName?: string | null;
  /** `o.lot_id.name`; null when `o.lot_id` is unset. */
  readonly lotName?: string | null;
  /** `o.l10n_din5008_printing_date`. */
  readonly printingDate?: CalendarDate | null;
  /** `o.partner_id` (the id, for its truthiness). */
  readonly partnerId?: number | null;
  /** `o.partner_id.name`. */
  readonly partnerName?: string | null;
  /** `o.partner_id.contact_address` (the contact widget's address line). */
  readonly partnerAddress?: string | null;
  /** `o.partner_id.phone`. */
  readonly partnerPhone?: string | null;
  /** `o.partner_id.vat`. */
  readonly partnerVat?: string | null;
  /** `o.company_id.account_fiscal_country_id.vat_label`. */
  readonly companyVatLabel?: string | null;
}

/** The `o and o._name == 'repair.order'` guard of every template. */
export function isRepairOrder(
  record: { readonly _name?: string | null } | null | undefined,
): boolean {
  return record != null && record._name === REPAIR_ORDER_MODEL;
}

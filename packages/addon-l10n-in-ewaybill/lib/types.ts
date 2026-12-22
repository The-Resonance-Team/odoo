/**
 * Plain-data stand-ins for the Odoo records the e-waybill port reads.
 *
 * Every interface mirrors fields of one Odoo model; the matching Odoo field
 * path is named in the comment. Recordsets, ORM fields and the database stay
 * in the caller (docs/diff/l10n-in-ewaybill.md).
 */

/** `res.country.state` as reached through `state_id`. */
export interface EwaybillState {
  /** `state_id.name` */
  readonly name: string;
  /** `state_id.l10n_in_tin`, the GST state code such as '24' */
  readonly tin: string | null;
}

/** The `res.partner` fields `l10n_in_ewaybill` reads. */
export interface EwaybillPartner {
  readonly id: number;
  /** `name` */
  readonly name: string | null;
  /** `display_name` */
  readonly displayName: string;
  /** `vat`, the GSTIN for Indian partners */
  readonly vat: string | null;
  /** `country_id.code`; null when no country is set */
  readonly countryCode: string | null;
  /** `state_id`; null when no state is set */
  readonly state: EwaybillState | null;
  /** `street` */
  readonly street: string | null;
  /** `street2` */
  readonly street2: string | null;
  /** `city` */
  readonly city: string | null;
  /** `zip` */
  readonly zip: string | null;
  /** `l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
  /** `commercial_partner_id.vat` */
  readonly commercialPartnerVat: string | null;
  /** `commercial_partner_id.name` */
  readonly commercialPartnerName: string | null;
}

/** The `account.move` fields used to choose the e-waybill partners. */
export interface EwaybillMove {
  readonly id: number;
  /** `name` */
  readonly name: string | null;
  /** `ref` */
  readonly ref: string | null;
  /** `move_type` */
  readonly moveType: string;
  /** `state` */
  readonly state: string;
  /** `date` (YYYY-MM-DD) */
  readonly date: string | null;
  /** `partner_id` */
  readonly partner: EwaybillPartner;
  /** `partner_shipping_id`; null when unset */
  readonly partnerShipping: EwaybillPartner | null;
  /** `company_id.partner_id` */
  readonly companyPartner: EwaybillPartner;
  /** `l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
  /** `_l10n_in_get_warehouse_address()`; null for the base implementation */
  readonly warehouseAddress: EwaybillPartner | null;
}

/** One `account.move.line` of the invoice, as read by the payload builders. */
export interface EwaybillLine {
  /** `product_id`; null when the line has no product */
  readonly productId: number | null;
  /** `product_id.name` */
  readonly productName: string | null;
  /** `name` */
  readonly name: string | null;
  /** `quantity` */
  readonly quantity: number;
  /** `product_uom_id.l10n_in_code` */
  readonly uomCode: string | null;
  /** `l10n_in_hsn_code` */
  readonly hsnCode: string | null;
  /** `balance` (signed company-currency amount) */
  readonly balance: number;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
  /** `display_type`, e.g. 'product', 'tax' or 'rounding' */
  readonly displayType: string;
}

/** The `account.tax` fields the e-waybill tax detail grouping reads. */
export interface EwaybillTax {
  /** `amount` (the rate for percent taxes) */
  readonly amount: number;
  /** `l10n_in_reverse_charge` */
  readonly reverseCharge: boolean;
}

/**
 * One entry of `_prepare_invoice_aggregated_taxes`' tax detail dicts
 * (l10n_in/models/account_invoice.py:504-547).
 */
export interface TaxDetailEntry {
  readonly tax: EwaybillTax;
  /** `line_code`: cgst, sgst, igst, cess, cess_non_advol, *_rc, state_cess or other */
  readonly lineCode: string;
  /** `tax_amount` in company currency */
  readonly taxAmount: number;
  /** `tax_amount_currency` in the document currency */
  readonly taxAmountCurrency: number;
}

/** A tax detail dict keyed by Odoo's grouping key. */
export type TaxDetailMap = Readonly<Record<string, TaxDetailEntry>>;

/** The parts of `_l10n_in_prepare_tax_details()` the e-waybill reads. */
export interface EwaybillTaxDetails {
  /** `base_amount` */
  readonly baseAmount: number;
  /** `tax_amount` */
  readonly taxAmount: number;
  /** `tax_details`, aggregated over the invoice */
  readonly taxDetails: TaxDetailMap;
  /** `tax_details_per_record`, keyed by the invoice line */
  readonly taxDetailsPerRecord: ReadonlyMap<EwaybillLine, TaxDetailMap>;
}

/**
 * `_get_l10n_in_tax_details_by_line_code` output: `<code>_rate`,
 * `<code>_amount`, `<code>_amount_currency` per line code, plus
 * `is_reverse_charge` when any grouped tax is reverse-charged.
 */
export interface TaxDetailsByCode {
  readonly [key: string]: number | boolean | undefined;
  readonly is_reverse_charge?: boolean;
}

/** An `l10n.in.ewaybill.type` row (data/ewaybill_type_data.xml). */
export interface EwaybillType {
  /** `code` such as 'INV' */
  readonly code: string;
  /** `sub_type` such as 'Supply' or 'Export' */
  readonly subType: string | null;
  /** `sub_type_code` such as '1' or '3' */
  readonly subTypeCode: string;
}

// GSTR section classification of Odoo 20's l10n_in
// (l10n_in/models/account_move_line.py:72-321). Odoo groups account.move.line
// recordsets; here a line is a plain value and the result is a map from section
// to line ids, in Odoo's grouped() order.

import type { GstTreatment } from './gst';

export type GstrTaxType = 'gst' | 'tcs' | 'tds' | 'nil_rated' | 'exempt' | 'non_gst' | null;

/** One account.tax as the classifier reads it. */
export interface GstrTax {
  readonly id: number;
  readonly taxType: GstrTaxType;
  readonly reverseCharge: boolean;
  readonly isLut: boolean;
  /** `tax_scope`: 'service' for services, 'consu' for goods. */
  readonly taxScope: string;
  /** Direct child taxes, for Odoo's `flatten_taxes_hierarchy()`. */
  readonly children?: readonly GstrTax[];
}

/** One account.move as the classifier reads it. */
export interface GstrMove {
  readonly id: number;
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly isPurchaseDocument: boolean;
  /** `is_inbound()`: out_invoice/out_receipt/in_refund. */
  readonly isInbound: boolean;
  /** `is_outbound()`: in_invoice/in_receipt/out_refund. */
  readonly isOutbound: boolean;
  readonly debitOriginId: number | null;
  readonly reversedEntryId: number | null;
  readonly amountTotal: number;
  readonly debitOriginAmountTotal?: number | null;
  readonly reversedEntryAmountTotal?: number | null;
  readonly gstTreatment: GstTreatment | null;
  readonly registrationType: 'regular' | 'composition' | null;
  readonly placeOfSupplyStateId: number | null;
  readonly companyStateId: number | null;
  readonly commercialPartnerStateId: number | null;
}

/** One account.move.line as the classifier reads it. */
export interface GstrLine {
  readonly id: number;
  readonly move: GstrMove;
  readonly taxes: readonly GstrTax[];
  readonly taxLine: GstrTax | null;
  readonly taxTagIds: readonly number[];
  /** 'product', 'tax', 'rounding', ... */
  readonly displayType: string;
  /** `invoice_date` as 'YYYY-MM-DD', null when unset. */
  readonly invoiceDate: string | null;
}

/** Resolved account.account.tag ids per category (`_get_l10n_in_tax_tag_ids`, account_move_line.py:72-85). */
export interface GstrTaxTags {
  readonly sgst: readonly number[];
  readonly cgst: readonly number[];
  readonly igst: readonly number[];
  readonly cess: readonly number[];
  readonly eco_9_5: readonly number[];
}

/**
 * Tax-tag xmlids per GSTR category (`_get_l10n_in_tax_tag_ids`,
 * account_move_line.py:72-85). GstrTaxTags holds their resolved database ids.
 */
export const GSTR_TAG_REFS = {
  sgst: ['l10n_in.tax_tag_base_sgst', 'l10n_in.tax_tag_sgst'],
  cgst: ['l10n_in.tax_tag_base_cgst', 'l10n_in.tax_tag_cgst'],
  igst: ['l10n_in.tax_tag_base_igst', 'l10n_in.tax_tag_igst'],
  cess: ['l10n_in.tax_tag_base_cess', 'l10n_in.tax_tag_cess'],
  eco_9_5: ['l10n_in.tax_tag_eco_9_5'],
} as const;

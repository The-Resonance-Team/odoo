// Shared plain-value types of the Jordan localization port.
//
// Source: odoo-old/addons/l10n_jo_edi (Odoo 20 @ 67611077d3ee). Odoo stores
// these values on recordsets; here they are plain objects so the decisions can
// run without a database.

import type { OpaqueId } from '@odoo/pkg-tax';

/** l10n_jo_edi_invoice_type selection (account_move.py:53-58). */
export type JoInvoiceType = 'local' | 'export' | 'development' | 'transit' | 'foreign' | 'freezone';

/** l10n_jo_edi_taxpayer_type selection (res_company.py:17-19). */
export type JoTaxPayerType = 'income' | 'sales' | 'special';

/** l10n_jo_edi_state selection (account_move.py:19-25). */
export type JoEdiState = 'to_send' | 'sent' | 'demo';

/**
 * The part of a tax grouping key that the Jordan nodes read. The base UBL
 * builder also stores a name and exemption reasons; the Jordan override only
 * reads the category code, the amount and the amount type
 * (account_edi_xml_ubl_21_jo.py:350-370).
 */
export interface JoTaxGroupingKey {
  /** pkg-tax grouping identity: equal key means equal grouping key. */
  readonly key: string;
  readonly taxCategoryCode: string;
  readonly amount: number;
  readonly amountType: string;
}

/**
 * The 9-decimal "currency" of `HashableNamespace`
 * (account_edi_xml_ubl_21_jo.py:12-17 and 36-41). Odoo cannot use a
 * res.currency record because its rounding field stops at 6 decimals.
 */
export interface JoCurrency {
  readonly name: string;
  readonly rounding: number;
  readonly decimalPlaces: number;
  round(amount: number): number;
  isZero(amount: number): boolean;
}

/** The fields of a base line the Jordan line matching reads (account_edi_xml_ubl_21_jo.py:44-73). */
export interface JoBaseLineRef {
  /** product_id, opaque: only compared for equality. */
  readonly productId: OpaqueId;
  readonly priceUnit: number;
  readonly discount: number;
  readonly quantity: number;
  /** special_type; 'early_payment' marks a document allowance charge. */
  readonly specialType?: string | null;
}

/** decimal.precision values used by the Jordan line matching (account_edi_xml_ubl_21_jo.py:44-73). */
export interface JoDecimalPrecisions {
  /** 'Product Price'. */
  readonly productPrice: number;
  /** 'Discount'. */
  readonly discount: number;
  /** 'Product Unit'. */
  readonly productUnit: number;
}

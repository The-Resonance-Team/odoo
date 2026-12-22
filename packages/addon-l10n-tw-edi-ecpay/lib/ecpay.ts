/**
 * Shared ECPay value shapes.
 *
 * These mirror the Odoo selection values and the tax recordset fields the
 * payload builders read; they carry no ORM behavior.
 */

/** `account.tax.l10n_tw_edi_tax_type` selection (account_tax.py:9-19). */
export type EcpayTaxType = '1' | '2' | '3' | '4';

/** The `account.tax` values the ECPay code reads. */
export interface EcpayTaxLike {
  readonly taxType?: string | false;
  readonly specialTaxType?: string | false;
  readonly priceInclude?: boolean;
  readonly amount?: number;
}

/** One invoice line reduced to its product taxes. */
export interface EcpayLineLike {
  readonly taxes: readonly EcpayTaxLike[];
}

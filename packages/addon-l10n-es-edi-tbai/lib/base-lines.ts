// Per-base-line TicketBAI amounts, after the tax details are computed.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:475-503.

/** One tax amount of a base line, as `tax_details['taxes_data']` carries it. */
export interface TbaiTaxesData {
  readonly tax: { readonly l10nEsType?: string | null };
  readonly taxAmount: number;
}

/** The base-line fields the TicketBAI amount loop reads and writes. */
export interface TbaiBaseLineAmounts {
  readonly discount: number;
  readonly priceUnit: number;
  readonly rate: number;
  readonly quantity: number;
  readonly name?: string | null;
  readonly productDisplayName?: string | null;
  readonly taxDetails: {
    readonly rawTotalExcluded: number;
    readonly rawTotalIncluded: number;
    readonly taxesData: readonly TbaiTaxesData[];
  };
  priceSubtotal?: number;
  priceTotal?: number;
  grossPriceSubtotal?: number;
  discountAmount?: number;
  description?: string;
  grossPriceUnit?: number;
}

/**
 * The per-line loop of `_add_base_lines_tax_amounts`
 * (l10n_es_edi_tbai_document.py:480-503), once the tax details are computed
 * and rounded: the subtotal and total, the total without withholdings, the
 * gross subtotal rebuilt from the discount, the discount amount, the sanitized
 * description (250 chars) and the gross unit price.
 *
 * The two `account.tax` calls before the loop (`_add_tax_details_in_base_lines`,
 * `_round_base_lines_tax_details`) are Odoo tax-engine behavior and are not
 * reimplemented here; the caller supplies the computed details.
 */
export function addBaseLinesTaxAmounts(baseLines: TbaiBaseLineAmounts[]): void {
  for (const baseLine of baseLines) {
    const discount = baseLine.discount;
    const priceUnit = baseLine.rate ? baseLine.priceUnit / baseLine.rate : 0.0;
    const quantity = baseLine.quantity;
    const priceSubtotal = baseLine.taxDetails.rawTotalExcluded;
    baseLine.priceSubtotal = priceSubtotal;
    let priceTotal = baseLine.taxDetails.rawTotalIncluded;
    for (const taxData of baseLine.taxDetails.taxesData) {
      if (taxData.tax.l10nEsType === 'retencion') priceTotal -= taxData.taxAmount;
    }
    baseLine.priceTotal = priceTotal;

    const grossPriceSubtotalBeforeDiscount =
      discount === 100.0 ? priceUnit * quantity : priceSubtotal / (1 - discount / 100.0);
    baseLine.grossPriceSubtotal = grossPriceSubtotalBeforeDiscount;
    baseLine.discountAmount = grossPriceSubtotalBeforeDiscount - priceSubtotal;
    baseLine.description = (baseLine.name || baseLine.productDisplayName || '')
      .replace(/[^0-9a-zA-Z ]+/g, '')
      .slice(0, 250);
    baseLine.grossPriceUnit = quantity ? grossPriceSubtotalBeforeDiscount / quantity : 0.0;
  }
}

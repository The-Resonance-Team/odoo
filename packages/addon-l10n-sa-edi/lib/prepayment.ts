// Pure ZATCA prepayment (down-payment) line values.
// Source: odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py
//   _get_prepayment_line_node        :203-253
//   _get_prepayment_line_tax_total_node :255-284
// and odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   _add_document_line_tax_total_nodes :175-202

import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

import { riyadhParts } from './datetime';
import type { SaTaxGroupingKey } from './refs';
import { classifiedTaxCategories } from './tax-category';

export interface AggregatedTaxDetail {
  /** Null groups are skipped by ZATCA (withholding or no category). */
  readonly groupingKey: SaTaxGroupingKey | null;
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

export interface PrepaymentTaxSubtotal {
  readonly taxableAmount: string | null;
  readonly taxAmount: string | null;
  readonly percent: number;
  readonly taxCategory: {
    readonly code: string;
    readonly percent: number;
    readonly exemptionReasonCode: string | null;
    readonly exemptionReason: string | null;
  };
}

/**
 * _get_prepayment_line_tax_total_node (account_edi_xml_ubl_21_zatca.py:255-284):
 * the line TaxAmount/RoundingAmount are fixed at 0.00 and each truthy grouping
 * key becomes a TaxSubtotal.
 */
export function prepaymentLineTaxTotal(input: {
  readonly aggregatedTaxDetails: readonly AggregatedTaxDetail[];
  readonly currencyName: string;
  readonly currencyDp: number;
}): {
  readonly taxAmount: string;
  readonly roundingAmount: string;
  readonly currencyId: string;
  readonly taxSubtotals: readonly PrepaymentTaxSubtotal[];
} {
  return {
    taxAmount: '0.00',
    roundingAmount: '0.00',
    currencyId: input.currencyName,
    taxSubtotals: input.aggregatedTaxDetails
      .filter(
        (detail): detail is AggregatedTaxDetail & { groupingKey: SaTaxGroupingKey } =>
          detail.groupingKey !== null,
      )
      .map((detail) => ({
        taxableAmount: formatFloat(detail.baseAmountCurrency, input.currencyDp),
        taxAmount: formatFloat(detail.taxAmountCurrency, input.currencyDp),
        percent: detail.groupingKey.amount,
        taxCategory: {
          code: detail.groupingKey.taxCategoryCode,
          percent: detail.groupingKey.amount,
          exemptionReasonCode: detail.groupingKey.taxExemptionReasonCode,
          exemptionReason: detail.groupingKey.taxExemptionReason,
        },
      })),
  };
}

/** The line TaxTotal of _add_document_line_tax_total_nodes (zatca_ubl_mixin.py:175-202). */
export function lineTaxTotal(input: {
  readonly aggregatedTaxDetails: readonly AggregatedTaxDetail[];
  readonly currencyDp: number;
}): { readonly taxAmount: string | null; readonly roundingAmount: string | null } {
  let totalTaxAmount = 0;
  let totalBaseAmount = 0;
  for (const detail of input.aggregatedTaxDetails) {
    if (detail.groupingKey) {
      totalTaxAmount += detail.taxAmountCurrency;
      totalBaseAmount += detail.baseAmountCurrency;
    }
  }
  return {
    taxAmount: formatFloat(totalTaxAmount, input.currencyDp),
    roundingAmount: formatFloat(totalBaseAmount + totalTaxAmount, input.currencyDp),
  };
}

export interface PrepaymentLineNode {
  readonly id: string;
  readonly invoicedQuantity: { readonly text: '1.0'; readonly unitCode: 'C62' };
  readonly lineExtensionAmount: { readonly text: '0.00'; readonly currencyId: string };
  readonly documentReference: {
    readonly id: string;
    readonly issueDate: string | null;
    readonly issueTime: string | null;
    readonly documentTypeCode: '386';
  };
  readonly taxTotal: ReturnType<typeof prepaymentLineTaxTotal>;
  readonly item: {
    readonly description: 'Down Payment';
    readonly name: 'Down Payment';
    readonly classifiedTaxCategories: ReturnType<typeof classifiedTaxCategories>;
  };
  readonly price: { readonly priceAmount: { readonly text: '0'; readonly currencyId: string } };
}

/**
 * _get_prepayment_line_node (account_edi_xml_ubl_21_zatca.py:203-253): the
 * down-payment adjustment line, referencing the prepayment move. Odoo maps
 * every aggregated key to a tax category here; the rewrite skips null keys
 * like the TaxSubtotal loop does, instead of raising on a withholding tax.
 */
export function prepaymentLineNode(input: {
  readonly lineIndex: number;
  readonly prepaymentMoveName: string;
  readonly prepaymentMoveIssueDate: Date | null;
  readonly currencyName: string;
  readonly currencyDp: number;
  readonly aggregatedTaxDetails: readonly AggregatedTaxDetail[];
}): PrepaymentLineNode {
  let issueDate: string | null = null;
  let issueTime: string | null = null;
  if (input.prepaymentMoveIssueDate) {
    const parts = riyadhParts(input.prepaymentMoveIssueDate);
    const pad = (value: number) => String(value).padStart(2, '0');
    issueDate = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
    issueTime = `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
  }
  return {
    id: String(input.lineIndex),
    invoicedQuantity: { text: '1.0', unitCode: 'C62' },
    lineExtensionAmount: { text: '0.00', currencyId: input.currencyName },
    documentReference: {
      id: input.prepaymentMoveName,
      issueDate,
      issueTime,
      documentTypeCode: '386',
    },
    taxTotal: prepaymentLineTaxTotal({
      aggregatedTaxDetails: input.aggregatedTaxDetails,
      currencyName: input.currencyName,
      currencyDp: input.currencyDp,
    }),
    item: {
      description: 'Down Payment',
      name: 'Down Payment',
      classifiedTaxCategories: classifiedTaxCategories(
        input.aggregatedTaxDetails.map((detail) => detail.groupingKey),
      ),
    },
    price: { priceAmount: { text: '0', currencyId: input.currencyName } },
  };
}

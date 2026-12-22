// Pure port of the KSeF invoice type decision of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/models/account_move.py:75-135
//   _l10n_pl_edi_get_ksef_invoice_type (:75-111)
//   _l10n_pl_edi_get_related_invoices (:113-135)
import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/** The TRodzajFaktury codes the addon emits. */
export type KsefInvoiceType = 'VAT' | 'KOR' | 'KOR_ZAL' | 'KOR_ROZ' | 'ZAL' | 'ROZ';

/** One invoice line, reduced to what the type decision reads. */
export interface KsefInvoiceLineInput {
  /** account.move.line._get_downpayment_lines() is non-empty (overridden by sale). */
  readonly isDownpayment: boolean;
  readonly priceSubtotal: number;
  /** res.currency.rounding of the line currency. */
  readonly currencyRounding: number;
}

export interface KsefInvoiceTypeInput {
  readonly moveType: string;
  /** The KSeF type of reversed_entry_id, when the move is a reversal. */
  readonly reversedEntryType?: KsefInvoiceType | null;
  readonly invoiceLines: readonly KsefInvoiceLineInput[];
}

/**
 * _l10n_pl_edi_get_ksef_invoice_type (account_move.py:75-111): a refund is KOR,
 * KOR_ZAL or KOR_ROZ after its origin's type; a sale invoice with downpayment
 * lines is ROZ when it also has regular lines and a deducted downpayment, ZAL
 * otherwise; everything else is VAT.
 */
export function ksefInvoiceType(input: KsefInvoiceTypeInput): KsefInvoiceType {
  if (input.moveType === 'out_refund') {
    if (!input.reversedEntryType) {
      return 'KOR';
    }
    if (input.reversedEntryType === 'ZAL') {
      return 'KOR_ZAL';
    }
    if (input.reversedEntryType === 'ROZ') {
      return 'KOR_ROZ';
    }
    return 'KOR';
  }

  if (input.moveType === 'out_invoice') {
    const downpayments = input.invoiceLines.filter((line) => line.isDownpayment);
    if (downpayments.length > 0) {
      const hasRegularLines = input.invoiceLines.some((line) => !line.isDownpayment);
      const hasDeductedDownpayment = downpayments.some(
        (line) => compareCurrencyAmounts(line.priceSubtotal, 0, line.currencyRounding) === -1,
      );
      if (hasRegularLines && hasDeductedDownpayment) {
        return 'ROZ';
      }
      return 'ZAL';
    }
  }

  return 'VAT';
}

/** One previous invoice of the sale orders linked to the current invoice's lines. */
export interface PreviousSaleInvoice {
  readonly id: number;
  readonly state: string;
  readonly name: string;
  readonly invoiceType: KsefInvoiceType;
}

/**
 * _l10n_pl_edi_get_related_invoices (account_move.py:113-135): the names of the
 * posted ZAL invoices among the previous invoices of the linked sale orders,
 * deduplicated in first-seen order (OrderedSet).
 *
 * Gap: the sale.order links (line_ids.sale_line_ids.order_id) are resolved by
 * the caller; this function starts from that invoice list.
 */
export function relatedAdvanceInvoiceNumbers(
  currentInvoiceId: number,
  previousInvoices: readonly PreviousSaleInvoice[],
): string[] {
  const numbers: string[] = [];
  for (const invoice of previousInvoices) {
    if (invoice.id === currentInvoiceId || invoice.state !== 'posted') {
      continue;
    }
    if (invoice.invoiceType === 'ZAL' && !numbers.includes(invoice.name)) {
      numbers.push(invoice.name);
    }
  }
  return numbers;
}

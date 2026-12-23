import type { PosEtaState } from './state';

/** One POS line as the receipt checks read it. */
export interface EtaValidationLine {
  readonly productName: string;
  /** `product_uom_id.l10n_eg_unit_code_id.code`. */
  readonly uomCode: string | null | undefined;
  /** `tax_ids_after_fiscal_position` with their ETA codes. */
  readonly taxes: readonly {
    readonly name: string;
    readonly etaCode: string | null | undefined;
  }[];
}

export interface EtaValidationInput {
  /** `journal.l10n_eg_branch_id` is set. */
  readonly hasBranch: boolean;
  readonly branchIdentifier: string | null | undefined;
  /** `journal.l10n_eg_activity_type_id` is set. */
  readonly hasActivityType: boolean;
  /** `bool(self.refunded_order_id)`. */
  readonly isRefund: boolean;
  readonly originalState: PosEtaState | null | undefined;
  readonly originalPartnerId: number | null | undefined;
  readonly partnerId: number | null | undefined;
  /** Any line has `qty < 0`. */
  readonly hasNegativeLine: boolean;
  readonly amountTotal: number;
  /** `company._get_invoicing_threshold()`. */
  readonly invoicingThreshold: number;
  readonly hasPartner: boolean;
  /** `_l10n_eg_edi_pos_get_buyer_type()`: `P` for EG or unknown, `F` otherwise. */
  readonly buyerType: 'P' | 'F';
  /** `partner._get_additional_identifier('EG_NIN')`. */
  readonly partnerNin: string | null | undefined;
  readonly branchVat: string | null | undefined;
  readonly partnerVat: string | null | undefined;
  /** `branch._check_l10n_eg_missing_address_data()` (l10n_eg_edi_eta/models/res_partner.py:16-26). */
  readonly branchMissingAddress: boolean;
  readonly lines: readonly EtaValidationLine[];
}

export const ETA_RECEIPT_ERRORS = {
  journal: 'The sales journal is missing ETA branch, branch identifier, or activity type.',
  originalNotSent: 'The original receipt must be submitted to ETA before a return can be issued.',
  refundPartner: 'Customer on the return must match the original receipt.',
  negativeLines:
    'Negative quantities are only allowed on return orders created from the original receipt.',
  threshold:
    'As the Order Value is equal to or above 150,000 EGP, depending on the nature of the buyer, please either select an Individual Egypt Customer and fill in the "Tax ID" with their National ID or an Individual non-Egypt Customer.',
  branchVat: 'Cannot issue a receipt to a partner with the same VAT as the branch.',
  branchAddress: 'The branch partner is missing required address fields.',
} as const;

const SENT_STATES: readonly (PosEtaState | null | undefined)[] = ['sent', 'sent_test'];

/**
 * `pos.order._l10n_eg_edi_pos_check_data`
 * (l10n_eg_edi_pos/models/pos_order.py:401-432): every blocking receipt
 * problem, in Odoo's order. A refund is checked against its original receipt
 * instead of the negative-line rule; the threshold message is the fixed ETA
 * text (it always says 150,000 even when the configured threshold differs).
 */
export function checkEtaReceiptData(input: EtaValidationInput): string[] {
  const errors: string[] = [];

  if (!input.hasBranch || !input.branchIdentifier || !input.hasActivityType) {
    errors.push(ETA_RECEIPT_ERRORS.journal);
  }

  if (input.isRefund) {
    if (!SENT_STATES.includes(input.originalState)) {
      errors.push(ETA_RECEIPT_ERRORS.originalNotSent);
    }
    if (input.originalPartnerId !== input.partnerId) {
      errors.push(ETA_RECEIPT_ERRORS.refundPartner);
    }
  } else if (input.hasNegativeLine) {
    errors.push(ETA_RECEIPT_ERRORS.negativeLines);
  }

  if (
    !input.isRefund &&
    input.amountTotal >= input.invoicingThreshold &&
    (!input.hasPartner || (input.buyerType === 'P' && !input.partnerNin))
  ) {
    errors.push(ETA_RECEIPT_ERRORS.threshold);
  }
  if (
    input.hasBranch &&
    input.hasPartner &&
    input.branchVat &&
    input.partnerVat === input.branchVat
  ) {
    errors.push(ETA_RECEIPT_ERRORS.branchVat);
  }
  if (input.hasBranch && input.branchMissingAddress) {
    errors.push(ETA_RECEIPT_ERRORS.branchAddress);
  }

  for (const line of input.lines) {
    if (!line.uomCode) {
      errors.push(`Product ${line.productName} has no ETA unit-of-measure code.`);
    }
    for (const tax of line.taxes) {
      if (!tax.etaCode) {
        errors.push(`Tax ${tax.name} has no ETA tax code.`);
      }
    }
  }

  return errors;
}

// Payment terms to Facturae <Installment> values.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:304-322
// (Odoo 20 @ 67611077d3ee),
// _l10n_es_edi_facturae_convert_payment_terms_to_installments. Recordsets stay
// in the caller: the payment term lines are plain values here.

/** The bank account fields the installment writes. */
export interface PartnerBankInput {
  readonly sanitizedAccountNumber: string;
  readonly bankBic?: string | null;
}

/** One payment term line of the invoice. */
export interface PaymentTermInput {
  readonly displayType?: string | null;
  readonly dateMaturity: string;
  readonly amountResidualCurrency: number;
}

/** What the installment conversion reads. */
export interface InstallmentsInput {
  readonly isInbound: boolean;
  readonly partnerBank?: PartnerBankInput | null;
  readonly paymentMeans?: string | null;
  readonly paymentTerms: readonly PaymentTermInput[];
}

/** One <Installment> of <PaymentDetails>. */
export interface FacturaeInstallment {
  readonly InstallmentDueDate: string;
  readonly InstallmentAmount: number;
  readonly PaymentMeans: string;
  readonly AccountToBeCredited: {
    readonly IBAN: string;
    readonly BIC: string | null;
  };
}

/**
 * _convert_payment_terms_to_installments (account_move.py:304-322): only an
 * inbound move with a partner bank gets installments; the payment term lines
 * are sorted by maturity date and each keeps its residual amount. The default
 * payment means is '04'.
 */
export function convertPaymentTermsToInstallments(input: InstallmentsInput): FacturaeInstallment[] {
  if (!input.isInbound || !input.partnerBank) return [];
  const bank = input.partnerBank;
  return input.paymentTerms
    .filter((term) => term.displayType === 'payment_term')
    .sort((left, right) =>
      left.dateMaturity < right.dateMaturity ? -1 : left.dateMaturity > right.dateMaturity ? 1 : 0,
    )
    .map((term) => ({
      InstallmentDueDate: term.dateMaturity,
      InstallmentAmount: term.amountResidualCurrency,
      PaymentMeans: input.paymentMeans || '04',
      AccountToBeCredited: { IBAN: bank.sanitizedAccountNumber, BIC: bank.bankBic ?? null },
    }));
}

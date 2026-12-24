// Pure port of the entry values built in _check_interco_clearing.
//
// Source: odoo-old/addons/account_payment_interco/models/account_move.py:45-134
// (Odoo 20 @ 67611077d3ee). Creating, posting and reconciling the entries is
// the caller's.

export interface IntercoEntryLine {
  readonly name: string;
  readonly accountId: number;
  readonly partnerId: number;
  readonly currencyId: number;
  /** Omitted when Odoo leaves the line's amount_currency to its compute. */
  readonly amountCurrency?: number;
  readonly balance: number;
}

export interface IntercoEntry {
  readonly moveType: 'entry';
  readonly journalId: number;
  readonly ref: string | null;
  readonly lines: readonly IntercoEntryLine[];
}

/** Python's f-string rendering of a possibly unset record: `False`. */
function sourceValue(value: string | null): string {
  return value ?? 'False';
}

/** :45: `f"{self.partner_id.display_name} / {self.name}"`. */
export function buildIntercoLabel(
  partnerDisplayName: string | null,
  moveName: string | null,
): string {
  return `${sourceValue(partnerDisplayName)} / ${sourceValue(moveName)}`;
}

/** :113, :117: `Interco Settlement - %s` over the payments' memos. */
export function buildSettlementRef(memos: readonly string[]): string {
  return `Interco Settlement - ${memos.join(', ')}`;
}

export interface PaymentClearingEntryInput {
  readonly journalId: number;
  /** `payment.memo`. */
  readonly ref: string | null;
  readonly label: string;
  readonly counterpartAccountId: number;
  readonly otherIntercoAccountId: number;
  readonly movePartnerId: number;
  readonly moveCompanyPartnerId: number;
  readonly paymentCurrencyId: number;
  readonly clearingBalance: number;
  readonly clearingAmountCurrency: number;
}

/**
 * :64-86: one clearing entry per payment: the counterpart account against the
 * other company's interco account, in the payment currency.
 */
export function buildPaymentClearingEntry(input: PaymentClearingEntryInput): IntercoEntry {
  return {
    moveType: 'entry',
    journalId: input.journalId,
    ref: input.ref,
    lines: [
      {
        name: input.label,
        accountId: input.counterpartAccountId,
        partnerId: input.movePartnerId,
        currencyId: input.paymentCurrencyId,
        amountCurrency: input.clearingAmountCurrency,
        balance: input.clearingBalance,
      },
      {
        name: input.label,
        accountId: input.otherIntercoAccountId,
        partnerId: input.moveCompanyPartnerId,
        currencyId: input.paymentCurrencyId,
        amountCurrency: -input.clearingAmountCurrency,
        balance: -input.clearingBalance,
      },
    ],
  };
}

export interface SettlementEntryInput {
  readonly journalId: number;
  readonly memos: readonly string[];
  readonly label: string;
  readonly selfIntercoAccountId: number;
  readonly invoiceLineAccountId: number;
  readonly paymentCompanyPartnerId: number;
  readonly paymentPartnerId: number;
  readonly companyCurrencyId: number;
  readonly clearingCounterpartBalance: number;
}

/**
 * :114-134: the settlement entry: the move company's interco account against
 * the invoice's receivable/payable account, in the company currency.
 */
export function buildSettlementEntry(input: SettlementEntryInput): IntercoEntry {
  return {
    moveType: 'entry',
    journalId: input.journalId,
    ref: buildSettlementRef(input.memos),
    lines: [
      {
        name: input.label,
        accountId: input.selfIntercoAccountId,
        partnerId: input.paymentCompanyPartnerId,
        currencyId: input.companyCurrencyId,
        balance: -input.clearingCounterpartBalance,
      },
      {
        name: input.label,
        accountId: input.invoiceLineAccountId,
        partnerId: input.paymentPartnerId,
        currencyId: input.companyCurrencyId,
        balance: input.clearingCounterpartBalance,
      },
    ],
  };
}

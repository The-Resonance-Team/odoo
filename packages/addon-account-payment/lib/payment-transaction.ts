// Pure ports of the account_payment transaction-link decisions of Odoo 20.
// Source: odoo-old/addons/account_payment/models/
//   account_payment.py
//     _compute_transaction_uuid         :107-114
//     _create_payment_transaction       :178-194
//     _prepare_payment_transaction_vals :196-214
//   payment_transaction.py
//     _compute_reference_prefix          :68-94
//     _should_create_payment            :159-175
//     _create_payment (payment values)  :177-255
//
// The functions decide values and validation outcomes; creates, writes and
// reconciliation are the caller's.

// ---------------------------------------------------------------------------
// _compute_transaction_uuid (account_payment.py:107-114)
// ---------------------------------------------------------------------------

/**
 * _compute_transaction_uuid (account_payment.py:107-114): a linked transaction
 * overrides the base uuid with its provider reference.
 */
export function computeTransactionUuid(
  hasTransaction: boolean,
  providerReference: string | null,
  baseUuid: string | null,
): string | null {
  return hasTransaction ? providerReference : baseUuid;
}

// ---------------------------------------------------------------------------
// _create_payment_transaction (account_payment.py:178-194)
// ---------------------------------------------------------------------------

export interface PaymentToTransact {
  /** `payment.payment_transaction_id.reference`; null when no transaction. */
  readonly transactionReference: string | null;
  /** `payment.payment_token_id.id`; null when no token. */
  readonly tokenId: bigint | null;
}

export type PaymentTransactionCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'transaction_exists';
      readonly reference: string | null;
    }
  | { readonly ok: false; readonly reason: 'token_required' };

/**
 * _create_payment_transaction (account_payment.py:178-194): Odoo raises a
 * ValidationError for the first payment that already has a transaction
 * ("A payment transaction with reference %s already exists.") or, failing
 * that, has no token ("A token is required to create a new payment
 * transaction."). The caller renders the message.
 */
export function checkPaymentTransaction(
  payments: readonly PaymentToTransact[],
): PaymentTransactionCheck {
  for (const payment of payments) {
    if (payment.transactionReference != null) {
      return {
        ok: false,
        reason: 'transaction_exists',
        reference: payment.transactionReference,
      };
    }
    if (payment.tokenId == null) {
      return { ok: false, reason: 'token_required' };
    }
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// _prepare_payment_transaction_vals (account_payment.py:196-214)
// ---------------------------------------------------------------------------

export interface PreparePaymentTransactionValuesInput {
  readonly providerId: bigint | null;
  readonly paymentMethodId: bigint | null;
  /** `payment.transaction._compute_reference(provider_code, prefix=memo)`. */
  readonly reference: string;
  readonly amount: number;
  readonly currencyId: bigint | null;
  readonly partnerId: bigint | null;
  readonly tokenId: bigint;
  readonly paymentId: bigint;
  /** `env.context['active_model']`; only 'account.move' adds invoices. */
  readonly activeModel?: string | null;
  /** `env.context['active_ids']`; becomes Command.set when the model is account.move. */
  readonly activeIds?: readonly bigint[];
  readonly extraValues?: Readonly<Record<string, unknown>>;
}

/**
 * _prepare_payment_transaction_vals (account_payment.py:196-214): an offline
 * transaction on the token's provider and method for the payment's amount,
 * currency, partner and memo reference. When the wizard runs on account.move,
 * the active ids are invoice ids (Odoo Command.set; the caller builds the X2M
 * command from the returned list). Extra values override the defaults.
 */
export function preparePaymentTransactionValues(
  input: PreparePaymentTransactionValuesInput,
): Record<string, unknown> {
  return {
    providerId: input.providerId,
    paymentMethodId: input.paymentMethodId,
    reference: input.reference,
    amount: input.amount,
    currencyId: input.currencyId,
    partnerId: input.partnerId,
    tokenId: input.tokenId,
    operation: 'offline',
    paymentId: input.paymentId,
    ...(input.activeModel === 'account.move' ? { invoiceIds: [...(input.activeIds ?? [])] } : {}),
    ...input.extraValues,
  };
}

// ---------------------------------------------------------------------------
// _compute_reference_prefix (payment_transaction.py:68-94)
// ---------------------------------------------------------------------------

export interface InvoiceRef {
  readonly id: bigint;
  readonly name: string | null;
}

/**
 * The X2M ids of Odoo `Command.link` (4, id, 0) and `Command.set`
 * (6, 0, ids) commands, deduplicated in order. Other commands carry no ids.
 */
function invoiceIdsFromCommands(commands: readonly (readonly number[])[]): bigint[] {
  const ids = new Set<bigint>();
  for (const command of commands) {
    if (command[0] === 4 && command[1] != null) {
      ids.add(BigInt(command[1]));
    } else if (command[0] === 6) {
      for (const id of command.slice(2)) {
        ids.add(BigInt(id));
      }
    }
  }
  return [...ids];
}

export interface ReferencePrefixInput {
  readonly separator: string;
  /** `values['invoice_ids']` X2M commands; null/undefined when absent. */
  readonly invoiceIdsCommands?: readonly (readonly number[])[] | null;
  /** The existing invoices by id (`browse(ids).exists()`). */
  readonly invoicesById: ReadonlyMap<bigint, InvoiceRef>;
  /** `values.get('name_next_installment') `. */
  readonly nameNextInstallment?: string | null;
  /** `super()._compute_reference_prefix(separator, **values)`. */
  readonly fallback: string;
}

/**
 * _compute_reference_prefix (payment_transaction.py:68-94): when the invoice
 * commands resolve to existing invoices only, the prefix joins their non-empty
 * names with the separator, unless a next-installment name overrides it.
 * Otherwise the base prefix is kept. Conversion of the commands and the
 * existence check are modeled with a plain id list and an invoice map.
 */
export function computeReferencePrefix(input: ReferencePrefixInput): string {
  const commands = input.invoiceIdsCommands;
  if (commands && commands.length > 0) {
    const invoiceIds = invoiceIdsFromCommands(commands);
    const invoices = invoiceIds
      .map((id) => input.invoicesById.get(id))
      .filter((invoice): invoice is InvoiceRef => invoice != null);
    if (invoices.length === invoiceIds.length) {
      const prefix = invoices
        .filter((invoice) => invoice.name)
        .map((invoice) => invoice.name)
        .join(input.separator);
      if (input.nameNextInstallment) {
        return input.nameNextInstallment;
      }
      return prefix;
    }
  }
  return input.fallback;
}

// ---------------------------------------------------------------------------
// _should_create_payment (payment_transaction.py:159-175)
// ---------------------------------------------------------------------------

export interface ShouldCreatePaymentInput {
  readonly hasPayment: boolean;
  /** `tx.operation`. */
  readonly operation: string;
  /** `tx.child_transaction_ids.state`. */
  readonly childStates: readonly string[];
}

/**
 * _should_create_payment (payment_transaction.py:159-175): a payment is
 * created when the transaction has none, is not a validation, and has no child
 * transaction that is done or cancelled (partial captures and voids reconcile
 * in the child).
 */
export function shouldCreatePayment(input: ShouldCreatePaymentInput): boolean {
  return (
    !input.hasPayment &&
    input.operation !== 'validation' &&
    !input.childStates.some((state) => state === 'done' || state === 'cancel')
  );
}

// ---------------------------------------------------------------------------
// _create_payment payment values (payment_transaction.py:177-255)
// ---------------------------------------------------------------------------

export interface TransactionPaymentValuesInput {
  /** `tx.amount`; may be negative. */
  readonly amount: number;
  readonly currencyId: bigint | null;
  readonly commercialPartnerId: bigint | null;
  readonly journalId: bigint | null;
  readonly companyId: bigint | null;
  readonly paymentMethodLineId: bigint | null;
  readonly tokenId: bigint | null;
  readonly transactionId: bigint;
  readonly memo: string | null;
  readonly invoiceIds: readonly bigint[];
  readonly extraValues?: Readonly<Record<string, unknown>>;
}

/**
 * _create_payment (payment_transaction.py:177-255), the payment values: the
 * amount is absolute, the type follows the sign (inbound when positive, else
 * outbound), the partner is the commercial partner with partner type customer,
 * and the transaction, token, memo and invoices are linked. The destination
 * account, writeoff lines and the early-payment-discount counterpart values
 * need the move lines and stay with the caller.
 */
export function prepareTransactionPaymentValues(
  input: TransactionPaymentValuesInput,
): Record<string, unknown> {
  return {
    amount: Math.abs(input.amount),
    paymentType: input.amount > 0 ? 'inbound' : 'outbound',
    currencyId: input.currencyId,
    partnerId: input.commercialPartnerId,
    partnerType: 'customer',
    journalId: input.journalId,
    companyId: input.companyId,
    paymentMethodLineId: input.paymentMethodLineId,
    paymentTokenId: input.tokenId,
    paymentTransactionId: input.transactionId,
    memo: input.memo,
    writeOffLineVals: [],
    invoiceIds: [...input.invoiceIds],
    ...input.extraValues,
  };
}

// ---------------------------------------------------------------------------
// _post_process memo update (payment_transaction.py:120-155)
// ---------------------------------------------------------------------------

export interface PaymentMemoUpdateInput {
  readonly providerReference: string | null;
  /** `tx.payment_id.memo`; null when unset. */
  readonly paymentMemo: string | null;
  readonly transactionReference: string;
  readonly paymentMethodLineName: string;
}

export interface PaymentMemoUpdate {
  readonly memo: string;
  /** The name written on the liquidity and counterpart lines. */
  readonly lineName: string;
}

/**
 * _post_process (payment_transaction.py:120-155): a provider reference that
 * is not yet part of the payment memo updates it to
 * "<transaction reference> - <provider reference>" and renames the liquidity
 * and counterpart lines to "<payment method line name>: <reference>". A
 * reference already contained in the memo changes nothing.
 */
export function computePaymentMemoUpdate(input: PaymentMemoUpdateInput): PaymentMemoUpdate | null {
  if (!input.providerReference || (input.paymentMemo ?? '').includes(input.providerReference)) {
    return null;
  }
  const reference = `${input.transactionReference} - ${input.providerReference}`;
  return {
    memo: reference,
    lineName: `${input.paymentMethodLineName}: ${reference}`,
  };
}

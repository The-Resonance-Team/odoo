/**
 * QRIS transactions and invoice payment updates
 * (odoo-old/addons/l10n_id/models/qris_transaction.py:27-83 and
 * odoo-old/addons/l10n_id/models/account_move.py:8-105).
 *
 * The pure parts are ported: the supported-model check, status aggregation,
 * the paid message, the payment plan, the garbage-collection cutoff and the
 * domains/context Odoo builds. ORM search/create/unlink, `_get_record`'s
 * browse/exists, `_message_log_batch` and the payment registration stay in the
 * ledger as gaps.
 */

/** `_get_supported_models` (qris_transaction.py:27-28). */
export const ID_QRIS_SUPPORTED_MODELS = ['account.move'] as const;

export function idQrisModelSupported(model: string): boolean {
  return (ID_QRIS_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/** `_constraint_model`'s ValidationError message (qris_transaction.py:30-34). */
export function idQrisUnsupportedModelMessage(model: string): string {
  return `QRIS capability is not extended to model ${model} yet!`;
}

export interface IdQrisTransactionRecord {
  /** Stable identity carried into the aggregate result. */
  readonly id: string;
  readonly amount: number;
  readonly createdAt: Date;
  readonly content: string;
  readonly paid: boolean;
}

/**
 * `_get_latest_transaction` (qris_transaction.py:44-47): order by
 * qris_creation_datetime desc, limit 1. Equal dates keep the first row of the
 * input, since the database order for a tie is not specified.
 */
export function idQrisLatestTransaction<T extends { readonly createdAt: Date }>(
  rows: readonly T[],
): T | null {
  let latest: T | null = null;
  for (const row of rows) {
    if (latest === null || row.createdAt.getTime() > latest.createdAt.getTime()) latest = row;
  }
  return latest;
}

export interface IdQrisStatusAggregate {
  readonly paid: boolean;
  /** The transaction Odoo sets paid=True on, when one returned 'paid'. */
  readonly paidTransactionId: string | null;
  /** The paid status alone, or every unpaid status in transaction order. */
  readonly qrStatuses: readonly Readonly<Record<string, unknown>>[];
}

/**
 * `_l10n_id_get_qris_qr_statuses` (qris_transaction.py:49-74): transactions in
 * ascending creation order, fetched one by one; the first 'paid' status stops
 * the loop and is the only returned status, otherwise every fetched status is
 * returned with paid false.
 */
export function idQrisAggregateStatuses(
  transactions: readonly IdQrisTransactionRecord[],
  fetchStatus: (transaction: IdQrisTransactionRecord) => Readonly<Record<string, unknown>>,
): IdQrisStatusAggregate {
  const ordered = [...transactions].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const unpaidStatuses: Readonly<Record<string, unknown>>[] = [];
  for (const transaction of ordered) {
    const status = fetchStatus(transaction);
    if (status['qris_status'] === 'paid') {
      return { paid: true, paidTransactionId: transaction.id, qrStatuses: [status] };
    }
    unpaidStatuses.push(status);
  }
  return { paid: false, paidTransactionId: null, qrStatuses: unpaidStatuses };
}

/** Python's str() for the JSON values Odoo interpolates into the message. */
function pyStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

/**
 * The payment note (account_move.py:85-95): both keys present uses the
 * customer and method, otherwise the generic sentence.
 */
export function idQrisPaidMessage(status: Readonly<Record<string, unknown>>): string {
  if ('qris_payment_customername' in status && 'qris_payment_methodby' in status) {
    return `This invoice was paid by ${pyStr(
      status['qris_payment_customername'],
    )} using QRIS with the payment method ${pyStr(status['qris_payment_methodby'])}.`;
  }
  return 'This invoice was paid using QRIS.';
}

export interface IdQrisInvoiceStatus {
  readonly invoiceId: number | bigint;
  readonly paid: boolean;
  readonly qrStatuses: readonly Readonly<Record<string, unknown>>[];
}

export interface IdQrisProcessPlan {
  /** Paid invoices in input order; Odoo unions them into one recordset. */
  readonly paidInvoiceIds: readonly (number | bigint)[];
  /** invoice id -> note body, as Odoo's `paid_messages` dict. */
  readonly messages: ReadonlyMap<number | bigint, string>;
}

/**
 * `_l10n_id_process_invoices` up to the payment registration
 * (account_move.py:75-105): for each paid invoice prepare its note; unpaid
 * invoices are ignored (their QR data is garbage-collected separately).
 */
export function idQrisProcessInvoices(statuses: readonly IdQrisInvoiceStatus[]): IdQrisProcessPlan {
  const paidInvoiceIds: (number | bigint)[] = [];
  const messages = new Map<number | bigint, string>();
  for (const status of statuses) {
    if (!status.paid) continue;
    paidInvoiceIds.push(status.invoiceId);
    const paidStatus = status.qrStatuses[0] ?? {};
    messages.set(status.invoiceId, idQrisPaidMessage(paidStatus));
  }
  return { paidInvoiceIds, messages };
}

/** `time_limit = fields.Datetime.now() - timedelta(seconds=2100)` (qris_transaction.py:81). */
export const QRIS_GC_AGE_SECONDS = 2100;

export function idQrisGcTimeLimit(now: Date): Date {
  return new Date(now.getTime() - QRIS_GC_AGE_SECONDS * 1000);
}

/**
 * The `_gc_remove_pointless_qris_transactions` search condition
 * (qris_transaction.py:77-83): created at or before the limit and unpaid.
 */
export function idQrisIsGarbageCollectable(
  transaction: { readonly createdAt: Date; readonly paid: boolean },
  now: Date,
): boolean {
  return !transaction.paid && transaction.createdAt.getTime() <= idQrisGcTimeLimit(now).getTime();
}

/** One Odoo domain leaf, in the rewrite's plain-object form. */
export interface IdDomainLeaf {
  readonly field: string;
  readonly operator: '=' | '!=';
  readonly value: string | boolean;
}

/**
 * The invoice domain shared by the cron search and the action's
 * filtered_domain (account_move.py:28-31 and 42-45):
 * `[('payment_state', '=', 'not_paid'), ('l10n_id_qris_transaction_ids', '!=', False)]`.
 */
export function idQrisUnpaidInvoiceDomain(): readonly IdDomainLeaf[] {
  return [
    { field: 'payment_state', operator: '=', value: 'not_paid' },
    { field: 'l10n_id_qris_transaction_ids', operator: '!=', value: false },
  ];
}

/** The `_generate_qr_code` context (account_move.py:10-18). */
export interface IdQrisInvoiceContext {
  readonly qris_model: 'account.move';
  readonly qris_model_id: string;
}

export function idQrisInvoiceContext(invoiceId: number | bigint): IdQrisInvoiceContext {
  return { qris_model: 'account.move', qris_model_id: String(invoiceId) };
}

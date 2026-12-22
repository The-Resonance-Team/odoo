// Pure received-bill matching of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_move.py
//   _l10n_ro_edi_process_bill_messages :433-528 (matching decisions)
//
// The domain is evaluated here over plain bill values; creating or updating
// the bill, its attachments, its PDF and its chatter is the caller's.

export interface SpvInvoiceAnswer {
  readonly name?: string;
  readonly error?: string;
  readonly amountTotal?: string;
  readonly sellerVat?: string;
  readonly date?: string;
}

export interface SpvMessageAnswer {
  readonly signature?: {
    readonly attachmentRaw?: string;
    readonly keySignature?: string;
    readonly keyCertificate?: string;
  };
  readonly invoice?: SpvInvoiceAnswer;
  readonly error?: string;
}

export interface SpvMessage {
  readonly id: string;
  readonly idSolicitare: string;
  readonly answer: SpvMessageAnswer;
}

export interface BillRef {
  readonly id: number;
  readonly index?: string | null;
  readonly state?: string | null;
  readonly partnerVat?: string | null;
  readonly amountTotal?: number | null;
  /** Odoo date or False, represented as an ISO date or null. */
  readonly invoiceDate?: string | null;
}

export type ReceivedBillMatch =
  | { readonly kind: 'message-error' }
  | { readonly kind: 'skip-indexed' }
  | { readonly kind: 'update'; readonly billId: number }
  | { readonly kind: 'create' };

export interface ReceivedBillsPlan {
  /** Bills selected by Odoo's similar-bill domain. */
  readonly similarBillIds: number[];
  /** Indexes of similar bills that were already imported. */
  readonly indexedSimilarBillIndexes: string[];
  readonly matches: readonly { readonly messageId: string; readonly match: ReceivedBillMatch }[];
}

function billKey(vat: string | null | undefined, amount: number, date: string | null) {
  return `${vat ?? ''}|${amount}|${date ?? ''}`;
}

function messageAmount(message: SpvMessage): number {
  return Number(message.answer.invoice?.amountTotal ?? 0);
}

/**
 * _l10n_ro_edi_process_bill_messages (account_move.py:449-482): a bill is a
 * candidate when it has no SPV state yet and matches any message's seller VAT,
 * amount and date (or no date), or when its index belongs to a message and it
 * is validated. A message with an already-imported index is skipped; otherwise
 * a bill is updated by exact key, then by the no-date key, else created.
 */
export function planReceivedBills(
  messages: readonly SpvMessage[],
  bills: readonly BillRef[],
): ReceivedBillsPlan {
  const messageIds = messages.map((message) => message.idSolicitare);
  const usable = messages.filter((message) => !message.answer.error);

  const similar = bills.filter(
    (bill) =>
      (!bill.index &&
        !bill.state &&
        usable.some(
          (message) =>
            bill.amountTotal === messageAmount(message) &&
            bill.partnerVat === message.answer.invoice?.sellerVat &&
            (bill.invoiceDate === message.answer.invoice?.date || !bill.invoiceDate),
        )) ||
      (bill.index && messageIds.includes(bill.index) && bill.state === 'invoice_validated'),
  );

  const indexedSimilarBillIndexes = similar
    .filter((bill) => bill.index)
    .map((bill) => bill.index as string);
  const nonIndexed = new Map<string, BillRef>();
  for (const bill of similar) {
    if (!bill.index) {
      nonIndexed.set(
        billKey(bill.partnerVat, bill.amountTotal ?? 0, bill.invoiceDate ?? null),
        bill,
      );
    }
  }

  const matches: { messageId: string; match: ReceivedBillMatch }[] = [];
  for (const message of messages) {
    if (message.answer.error) {
      matches.push({ messageId: message.id, match: { kind: 'message-error' } });
      continue;
    }
    if (indexedSimilarBillIndexes.includes(message.idSolicitare)) {
      matches.push({ messageId: message.id, match: { kind: 'skip-indexed' } });
      continue;
    }
    const sellerVat = message.answer.invoice?.sellerVat;
    const amount = messageAmount(message);
    const date = message.answer.invoice?.date ?? null;
    const bill =
      nonIndexed.get(billKey(sellerVat, amount, date)) ??
      nonIndexed.get(billKey(sellerVat, amount, null));
    matches.push({
      messageId: message.id,
      match: bill ? { kind: 'update', billId: bill.id } : { kind: 'create' },
    });
  }

  return {
    similarBillIds: similar.map((bill) => bill.id),
    indexedSimilarBillIndexes,
    matches,
  };
}

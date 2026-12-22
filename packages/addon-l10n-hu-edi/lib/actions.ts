// Pure port of the NAV-flow decisions of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/models/account_move.py).
// Recordset graph walks are ported over plain move references; the fields they
// read are inputs, and the caller applies the returned decisions.

export type HuEdiAction = 'upload' | 'query_status' | 'request_cancel';

export interface HuValidActionsInput {
  readonly countryCode?: string | null;
  readonly isSaleDocument: boolean;
  readonly state?: string | null;
  readonly ediState?: string | null;
  readonly transactionCode?: string | null;
}

const NOT_SENT_STATES: readonly (string | null | undefined)[] = [
  undefined,
  null,
  '',
  'rejected',
  'cancelled',
];

/**
 * _l10n_hu_edi_get_valid_actions (account_move.py:247-265): the NAV flows that
 * apply to a posted Hungarian sale document. `true` is Odoo's placeholder for
 * an invoice already processed by a NAV flow.
 */
export function validHuEdiActions(input: HuValidActionsInput): Array<HuEdiAction | true> {
  if (input.countryCode !== 'HU' || !input.isSaleDocument || input.state !== 'posted') return [];
  const actions: Array<HuEdiAction | true> = [];
  if (NOT_SENT_STATES.includes(input.ediState)) actions.push('upload');
  if (input.transactionCode) actions.push('query_status');
  if (input.ediState === 'confirmed' || input.ediState === 'confirmed_warning')
    actions.push('request_cancel');
  if (!actions.length) actions.push(true);
  return actions;
}

/**
 * _compute_l10n_hu_edi_attachment_filename (account_move.py:163-167):
 * `<ref or name or nav30>.xml` with slashes replaced by underscores.
 */
export function huEdiAttachmentFilename(invoice: {
  readonly ref?: string | null;
  readonly name?: string | null;
}): string {
  return `${(invoice.ref || invoice.name || 'nav30').replaceAll('/', '_')}.xml`;
}

export interface HuMoveRef {
  readonly id: number;
  readonly reversedEntryId?: number | null;
  readonly debitOriginId?: number | null;
  readonly reversalMoveIds?: readonly number[];
  readonly debitNoteIds?: readonly number[];
}

function moveMap(
  moves: readonly HuMoveRef[] | ReadonlyMap<number, HuMoveRef>,
): ReadonlyMap<number, HuMoveRef> {
  if (moves instanceof Map) return moves;
  return new Map((moves as readonly HuMoveRef[]).map((move) => [move.id, move]));
}

// Odoo recordsets iterate in _order (id): return ids ascending and unique.
function sortedIds(ids: Iterable<number>): number[] {
  return [...new Set(ids)].sort((left, right) => left - right);
}

/**
 * _l10n_hu_get_chain_base (account_move.py:267-274): walk reversed_entry_id
 * and debit_origin_id up to the base invoices of the chain.
 */
export function huChainBaseIds(
  moveIds: readonly number[],
  moves: readonly HuMoveRef[] | ReadonlyMap<number, HuMoveRef>,
): number[] {
  const byId = moveMap(moves);
  const baseIds = new Set<number>();
  let pending = [...moveIds];
  while (pending.length) {
    const next: number[] = [];
    for (const id of pending) {
      const move = byId.get(id);
      if (!move) continue;
      if (!move.reversedEntryId && !move.debitOriginId) baseIds.add(id);
      if (move.reversedEntryId) next.push(move.reversedEntryId);
      if (move.debitOriginId) next.push(move.debitOriginId);
    }
    pending = next;
  }
  return sortedIds(baseIds);
}

/**
 * _l10n_hu_get_chain_invoices (account_move.py:276-282): from base invoices,
 * collect every reversal and debit note down the chain.
 */
export function huChainInvoiceIds(
  moveIds: readonly number[],
  moves: readonly HuMoveRef[] | ReadonlyMap<number, HuMoveRef>,
): number[] {
  const byId = moveMap(moves);
  const chainIds = new Set<number>();
  let next = [...moveIds];
  while (next.length) {
    const following: number[] = [];
    for (const id of next) {
      if (chainIds.has(id)) continue;
      chainIds.add(id);
      const move = byId.get(id);
      if (!move) continue;
      following.push(...(move.reversalMoveIds ?? []), ...(move.debitNoteIds ?? []));
    }
    next = following;
  }
  return sortedIds(chainIds);
}

export interface HuOperationTypeInput {
  readonly isBase: boolean;
  readonly baseResidual: number;
  readonly modificationResiduals: readonly number[];
}

/**
 * _l10n_hu_edi_get_operation_type (account_move.py:503-513): a base invoice is
 * a CREATE; a modification is a STORNO when the base and every modification
 * are fully reconciled, else a MODIFY.
 */
export function huEdiOperationType(input: HuOperationTypeInput): 'CREATE' | 'MODIFY' | 'STORNO' {
  const allModificationsResidualZero = input.modificationResiduals.every(
    (residual) => residual === 0,
  );
  if (input.isBase) return 'CREATE';
  if (input.baseResidual === 0 && allModificationsResidualZero) return 'STORNO';
  return 'MODIFY';
}

export interface HuChainIndexMove {
  readonly ediState?: string | null;
  readonly chainIndex?: number | null;
}

export interface HuChainIndexInput {
  readonly isBase: boolean;
  /** Chain invoices, the invoice included (Odoo _l10n_hu_get_chain_invoices). */
  readonly chainInvoices: readonly HuChainIndexMove[];
}

/**
 * _l10n_hu_edi_set_chain_index (account_move.py:298-314): -1 for a base
 * invoice; otherwise the first gap in the chain indexes already sent
 * (rejected/cancelled invoices do not reserve an index). Odoo iterates
 * `range(1, len(indexes) + 1)`, so when every value of that range is taken the
 * field is left at 0: `undefined` here preserves that quirk.
 */
export function huChainIndex(input: HuChainIndexInput): number | undefined {
  if (input.isBase) return -1;
  const alreadySent = input.chainInvoices
    .filter((move) => !NOT_SENT_STATES.includes(move.ediState))
    .map((move) => move.chainIndex ?? 0);
  for (let index = 1; index <= alreadySent.length; index += 1) {
    if (!alreadySent.includes(index)) return index;
  }
  return undefined;
}

export interface HuNeedCancelInput {
  /** The account-level `_need_cancel_request()` result. */
  readonly baseNeedCancel: boolean;
  readonly ediState?: string | null;
  /** Debug mode is required for a technical annulment. */
  readonly debug: boolean;
}

/**
 * _need_cancel_request (account_move.py:175-178): the account decision, plus
 * a technical annulment for a NAV-confirmed invoice in debug mode.
 */
export function huNeedCancelRequest(input: HuNeedCancelInput): boolean {
  return (
    input.baseNeedCancel ||
    ((input.ediState === 'confirmed' || input.ediState === 'confirmed_warning') && input.debug)
  );
}

export interface HuPostedCheckInput {
  readonly state?: string | null;
  readonly ediState?: string | null;
  readonly invoiceName?: string | null;
}

/**
 * _check_posted_if_active (account_move.py:119-125): a posted invoice already
 * sent to NAV cannot be reset to draft or cancelled.
 */
export function checkPostedIfActive(input: HuPostedCheckInput): string | null {
  if (
    (input.state === 'draft' || input.state === 'cancel') &&
    !NOT_SENT_STATES.includes(input.ediState)
  ) {
    return `Cannot reset to draft or cancel invoice ${input.invoiceName ?? ''} because an electronic document was already sent to NAV!`;
  }
  return null;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:152-156): the account
 * compute result is forced off once an invoice was sent to NAV.
 */
export function huShowResetToDraft(baseShow: boolean, ediState?: string | null): boolean {
  if (!NOT_SENT_STATES.includes(ediState)) return false;
  return baseShow;
}

export interface HuCurrencyRateDateInput {
  readonly countryCode?: string | null;
  readonly deliveryDate?: string | null;
  readonly invoiceDate?: string | null;
  readonly today: string;
}

/**
 * _get_invoice_currency_rate_date (account_move.py:132-136): the delivery date
 * is the exchange-rate date for a Hungarian invoice, else account's invoice
 * date or today (account_move.py:1164-1166).
 */
export function huCurrencyRateDate(input: HuCurrencyRateDateInput): string {
  if (input.countryCode === 'HU' && input.deliveryDate) return input.deliveryDate;
  return input.invoiceDate ?? input.today;
}

export interface HuExchangeRateInput {
  readonly companyCurrencyIsHuf: boolean;
  /** `invoice.invoice_currency_rate` (company currency -> invoice currency). */
  readonly invoiceCurrencyRate: number;
  /** Conversion rate from the invoice currency to HUF at the rate date. */
  readonly invoiceToHufRate: number;
}

/**
 * _l10n_hu_get_currency_rate (account_move.py:284-296): HUF per invoice
 * currency unit. The non-HUF-company branch is Odoo's res.currency conversion,
 * taken here as `invoiceToHufRate`.
 */
export function huExchangeRate(input: HuExchangeRateInput): number {
  return input.companyCurrencyIsHuf ? 1 / input.invoiceCurrencyRate : input.invoiceToHufRate;
}

// TicketBAI state, posting and QR decisions for POS orders.
// Source: odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py.

/** `l10n_es_edi_tbai.document.state` values the POS addon reads. */
export type TbaiDocumentState = 'to_send' | 'accepted' | 'rejected' | null;

/** `pos.order.l10n_es_tbai_state` values. */
export type TbaiPosState = 'to_send' | 'sent' | null;

/** An Odoo domain, as its list of `(field, operator, value)` leaves. */
export type OdooDomain = readonly (readonly [string, string, unknown])[];

/**
 * `pos.order._compute_l10n_es_tbai_state` (pos_order.py:56-63): `to_send`
 * while the order needs TicketBAI and has no invoice yet. An accepted post
 * document always turns it into `sent`, even when an invoice exists.
 */
export function computeTbaiPosState(input: {
  readonly isRequired: boolean;
  readonly hasAccountMove: boolean;
  readonly postDocumentState: TbaiDocumentState;
}): TbaiPosState {
  let state: TbaiPosState = input.isRequired && !input.hasAccountMove ? 'to_send' : null;
  if (input.postDocumentState === 'accepted') state = 'sent';
  return state;
}

/** The document steps of `_l10n_es_tbai_post` before the web service call (pos_order.py:139-148). */
export interface TbaiPostDocumentPlan {
  /** A rejected document is unlinked (`sudo().unlink()`), then replaced. */
  readonly unlinkRejected: boolean;
  /** No document at all, or the one just unlinked, means a new one is created. */
  readonly createDocument: boolean;
}

/**
 * The document lifecycle of `_l10n_es_tbai_post` (pos_order.py:142-146): a
 * rejected document is unlinked and, since the field is then empty, a new
 * one is created; an existing to-send or accepted document is reused.
 */
export function postDocumentPlan(state: TbaiDocumentState | undefined): TbaiPostDocumentPlan {
  const unlinkRejected = state === 'rejected';
  return { unlinkRejected, createDocument: !state || unlinkRejected };
}

/**
 * The return value of `_l10n_es_tbai_post` (pos_order.py:150-158): a web
 * service error wins, an accepted document returns nothing, and any other
 * state returns the response message. Odoo may return `False` for an empty
 * message; this normalizes it to `null`.
 */
export function postResultError(input: {
  readonly postError: string | null | undefined;
  readonly documentState: TbaiDocumentState;
  readonly responseMessage: string | null | undefined;
}): string | null {
  if (input.postError) return input.postError;
  if (input.documentState === 'accepted') return null;
  return input.responseMessage ?? null;
}

/**
 * `l10n_es_tbai_retry_post` (pos_order.py:134-137): a returned error is
 * raised as a `UserError`. Raising is the ORM boundary, so the error to
 * raise (or `null`) is returned here.
 */
export function retryPostError(error: string | null | undefined): string | null {
  return error ? error : null;
}

/** A TicketBAI document reduced to what the QR source decision reads. */
export interface TbaiQrDocument {
  readonly state: TbaiDocumentState;
  /** `_get_tbai_qr()` output; the base module builds it (`getTbaiQr`). */
  readonly qrUrl: string;
}

/**
 * `pos.order.get_l10n_es_pos_tbai_qrurl` (pos_order.py:121-128): the
 * invoice's post document takes precedence over the order's own; the QR is
 * returned only when the chosen document is accepted, otherwise the empty
 * string. A rejected invoice document does not fall back to the order's.
 */
export function tbaiQrUrl(input: {
  readonly accountMoveDocument: TbaiQrDocument | null;
  readonly orderDocument: TbaiQrDocument | null;
}): string {
  const document = input.accountMoveDocument || input.orderDocument;
  if (document && document.state === 'accepted') return document.qrUrl;
  return '';
}

/**
 * The `search` domain of `action_pos_order_paid` (pos_order.py:94): the
 * order whose post document is the company's chain head. The chain head
 * itself comes from `res.company._get_l10n_es_tbai_last_chained_document`
 * (base module).
 */
export function chainHeadOrderDomain(chainHeadDocumentId: number): OdooDomain {
  return [['l10n_es_tbai_post_document_id', '=', chainHeadDocumentId]];
}

/** What `action_pos_order_paid` does after a failed post (pos_order.py:92-100). */
export interface ChainRetryPlan {
  /** Repost the chain-head order first. */
  readonly retryChainHead: boolean;
  /** Commit after that repost when the sending machinery allows it. */
  readonly commit: boolean;
  /** Repost this order afterwards. */
  readonly retrySelf: boolean;
}

/**
 * The retry block of `action_pos_order_paid` (pos_order.py:86-102): after a
 * failed post of a required, non-invoiced order, a stale chain head (not
 * accepted) belonging to another order is posted again, optionally
 * committed, and this order is posted once more. The recordset comparison is
 * reproduced by ids: the chain-head search equals `self` only when it holds
 * exactly this order.
 */
export function chainRetryPlan(input: {
  readonly isRequired: boolean;
  readonly toInvoice: boolean;
  readonly postError: string | null | undefined;
  readonly chainHeadDocument: { readonly state: TbaiDocumentState } | null;
  readonly chainHeadOrderIds: readonly number[];
  readonly selfId: number;
  readonly canCommit: boolean;
}): ChainRetryPlan {
  const noRetry: ChainRetryPlan = { retryChainHead: false, commit: false, retrySelf: false };
  if (!input.isRequired || input.toInvoice || !input.postError) return noRetry;
  const document = input.chainHeadDocument;
  const orderIds = input.chainHeadOrderIds;
  if (!document || orderIds.length === 0 || document.state === 'accepted') return noRetry;
  if (orderIds.length === 1 && orderIds[0] === input.selfId) return noRetry;
  return { retryChainHead: true, commit: input.canCommit, retrySelf: true };
}

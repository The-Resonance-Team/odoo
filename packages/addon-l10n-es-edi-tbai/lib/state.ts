// TicketBAI document and journal-entry state decisions.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/account_move.py:81-141 and
// l10n_es_edi_tbai_document.py:99-101.

import type { TbaiAgency } from './agencies';

export type TbaiDocumentState = 'to_send' | 'accepted' | 'rejected' | null;
export type TbaiMoveState = 'to_send' | 'sent' | 'cancelled' | null;

/** `_is_in_chain` (l10n_es_edi_tbai_document.py:99-101): posted and accepted. */
export function isInChain(input: {
  chainIndex: number | null | undefined;
  state: TbaiDocumentState;
}): boolean {
  return Boolean(input.chainIndex) && input.state === 'accepted';
}

/** `_compute_l10n_es_tbai_is_enabled` (res_company.py:90-94): Spanish company with an agency. */
export function computeTbaiIsEnabled(input: {
  countryCode: string | null;
  taxAgency: TbaiAgency | null;
}): boolean {
  return input.countryCode === 'ES' && Boolean(input.taxAgency);
}

/**
 * `_compute_l10n_es_tbai_state` (account_move.py:79-89): `to_send` when
 * required, then `sent` for an accepted post document and `cancelled` for an
 * accepted cancellation (the cancellation wins).
 */
export function computeTbaiState(input: {
  isRequired: boolean;
  postDocumentState: TbaiDocumentState;
  cancelDocumentState: TbaiDocumentState;
}): TbaiMoveState {
  let state: TbaiMoveState = input.isRequired ? 'to_send' : null;
  if (input.postDocumentState === 'accepted') state = 'sent';
  if (input.cancelDocumentState === 'accepted') state = 'cancelled';
  return state;
}

/**
 * `_compute_l10n_es_tbai_is_required` (account_move.py:91-101): an enabled
 * company needs TicketBAI for every sale document and, on Bizkaia, for every
 * purchase document, as long as one invoice line is not ignored.
 */
export function computeTbaiIsRequired(input: {
  isEnabled: boolean;
  isSaleDocument: boolean;
  isPurchaseDocument: boolean;
  taxAgency: TbaiAgency | null;
  hasNonIgnoredLine: boolean;
}): boolean {
  return (
    input.isEnabled &&
    (input.isSaleDocument || (input.isPurchaseDocument && input.taxAgency === 'bizkaia')) &&
    input.hasNonIgnoredLine
  );
}

/** `account.move.line._l10n_es_tbai_is_ignored` (account_move_line.py:6-10). */
export function isTbaiLineIgnored(taxL10nEsTypes: readonly (string | null)[]): boolean {
  return taxL10nEsTypes.includes('ignore');
}

/**
 * The TicketBAI part of `_compute_show_reset_to_draft_button`
 * (account_move.py:103-110): a chained entry can never be reset.
 */
export function showResetToDraft(
  superValue: boolean,
  chainIndex: number | null | undefined,
): boolean {
  return superValue && !chainIndex;
}

/**
 * `button_draft` (account_move.py:112-121): the reset is refused for a chained
 * entry unless it is being cancelled (`button_cancel` calls `button_draft`).
 */
export function checkCanResetToDraft(input: {
  chainIndex: number | null | undefined;
  tbaiState: TbaiMoveState;
}): string | null {
  if (input.chainIndex && input.tbaiState !== 'cancelled') {
    return "You cannot reset to draft an entry that has been posted to TicketBAI's chain";
  }
  return null;
}

/** `_l10n_es_tbai_check_can_send` (account_move.py:132-139). */
export function checkCanSend(input: {
  moveState: string;
  tbaiState: TbaiMoveState;
  batuzCorrection?: boolean;
  taxAgency: TbaiAgency | null;
  isPurchaseDocument: boolean;
  ref: string | null;
}): string | null {
  if (input.moveState !== 'posted') {
    return 'Cannot send an entry that is not posted to TicketBAI.';
  }
  if ((input.tbaiState === 'sent' || input.tbaiState === 'cancelled') && !input.batuzCorrection) {
    return 'This entry has already been posted.';
  }
  if (input.taxAgency === 'bizkaia' && input.isPurchaseDocument && !input.ref) {
    return 'You need to fill in the Reference field as the invoice number from your vendor.';
  }
  return null;
}

/**
 * `_l10n_es_tbai_unlink_except_in_chain` (account_move.py:123-127): a move with a
 * chain index cannot be deleted unless `force_delete` is in the context.
 */
export function checkCanUnlink(input: {
  chainIndex: number | null | undefined;
  forceDelete?: boolean;
}): string | null {
  if (!input.forceDelete && input.chainIndex) {
    return 'You cannot delete a move that has a TicketBAI chain id.';
  }
  return null;
}

/** `_is_tbai_applicable` (account_move_send.py:8-10): required and still to send. */
export function isTbaiApplicable(input: {
  isRequired: boolean;
  tbaiState: TbaiMoveState;
}): boolean {
  return input.isRequired && input.tbaiState === 'to_send';
}

/**
 * The state write of `_post_to_web_service` (l10n_es_edi_tbai_document.py:188-196):
 * an accepted response keeps the chain index, a rejected one resets it to 0.
 */
export function documentStateAfterResponse(success: boolean): {
  state: 'accepted' | 'rejected';
  resetChainIndex: boolean;
} {
  return { state: success ? 'accepted' : 'rejected', resetChainIndex: !success };
}

/** `_l10n_es_tbai_get_attachment_name` (account_move.py:141-142). */
export function getAttachmentName(name: string, cancel = false): string {
  return name + (cancel ? '_cancel.xml' : '_post.xml');
}

/**
 * `_l10n_es_tbai_create_edi_document` name choice (account_move.py:144-153):
 * a vendor bill is named by its vendor reference.
 */
export function ediDocumentName(input: {
  name: string;
  ref: string | null;
  isPurchaseDocument: boolean;
}): string {
  return input.isPurchaseDocument ? input.ref! : input.name;
}

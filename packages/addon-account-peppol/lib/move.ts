// Pure ports of the Odoo 20 account_peppol account.move behavior.
// Source: odoo-old/addons/account_peppol/models/account_move.py
//   peppol_move_state selection        :16-30
//   action_peppol_open_rejection_wizard :47-58
//   action_open_peppol_reponses        :60-67
//   action_cancel_peppol_documents     :74-83
//   _compute_display_send_button      :85-91
//   _unlink_except_sent_peppol        :93-99
//   _compute_peppol_move_state        :101-126
//   _compute_peppol_is_sent           :128-131
//   _compute_peppol_can_send_response :133-142
//   _notify_by_email_prepare_rendering_context :144-165
//   _post                            :167-170
//   action_peppol_cancel_and_remove_sequence :172-174
//   action_peppol_reset_documents     :176-180
// and odoo-old/addons/account_peppol/models/account_edi_proxy_user.py:260-329
//   (_peppol_extract_response_info, _peppol_import_response).
// The records, the writes, the mail posts and the XML parsing are the
// caller's; the functions return decisions, values and plans.

export interface PeppolMoveStateInput {
  /** response_code of the responses whose peppol_state is 'done'. */
  readonly doneResponseCodes: readonly string[];
  readonly companyCanSend: boolean;
  readonly partnerVerificationState?: string | null;
  readonly moveState: string;
  readonly isSaleDocument: boolean;
  readonly currentPeppolMoveState?: string | false | null;
  readonly peppolIsSent: boolean;
}

/**
 * _compute_peppol_move_state (account_move.py:101-126): a done response wins
 * (RE, then AP/PD, else AB); otherwise a posted sale document of a
 * sending company with a valid partner becomes ready; a draft unsent sale
 * document clears the state; anything else keeps it.
 */
export function computePeppolMoveState(input: PeppolMoveStateInput): string | false {
  if (input.doneResponseCodes.length) {
    if (input.doneResponseCodes.includes('RE')) {
      return 'RE';
    }
    if (input.doneResponseCodes.some((status) => status === 'AP' || status === 'PD')) {
      return 'AP';
    }
    return 'AB';
  }
  if (
    input.companyCanSend &&
    input.partnerVerificationState === 'valid' &&
    input.moveState === 'posted' &&
    input.isSaleDocument &&
    !input.currentPeppolMoveState
  ) {
    return 'ready';
  }
  if (input.moveState === 'draft' && input.isSaleDocument && !input.peppolIsSent) {
    return false;
  }
  return input.currentPeppolMoveState ?? false;
}

/**
 * _compute_peppol_is_sent (account_move.py:128-131): anything but unset, ready,
 * queued, error or skipped has left the database.
 */
export function computePeppolIsSent(state: string | false | null | undefined): boolean {
  return Boolean(state && !['ready', 'to_send', 'error', 'skipped'].includes(state));
}

export interface PeppolCanSendResponseInput {
  readonly peppolMessageUuid?: string | null;
  readonly moveType: string;
  readonly responses: readonly {
    readonly peppolState?: string | null;
    readonly responseCode?: string | null;
  }[];
  readonly partnerResponseSupport: boolean;
}

/**
 * _compute_peppol_can_send_response (account_move.py:133-142): an incoming
 * invoice or refund with a message uuid, no final response yet, and a partner
 * that supports responses.
 */
export function computePeppolCanSendResponse(input: PeppolCanSendResponseInput): boolean {
  const hasFinalResponse = input.responses.some(
    (response) =>
      response.peppolState === 'not_serviced' ||
      (response.peppolState !== 'error' &&
        (response.responseCode === 'AP' || response.responseCode === 'RE')),
  );
  return Boolean(
    input.peppolMessageUuid &&
    (input.moveType === 'in_invoice' || input.moveType === 'in_refund') &&
    !hasFinalResponse &&
    input.partnerResponseSupport,
  );
}

/** _compute_display_send_button (account_move.py:85-91). */
export function computeDisplaySendButton(
  superValue: boolean,
  isExportableAsSelfInvoice: boolean,
): boolean {
  return superValue || isExportableAsSelfInvoice;
}

/** _unlink_except_sent_peppol (account_move.py:93-99): sent sale documents cannot be deleted. */
export function checkPeppolMoveUnlink(input: {
  readonly isSaleDocument: boolean;
  readonly peppolIsSent: boolean;
}): string | null {
  if (input.isSaleDocument && input.peppolIsSent) {
    return (
      'You cannot delete invoices that were sent via Peppol / PDP. ' +
      'If you need to modify them, you must issue a credit or debit note.'
    );
  }
  return null;
}

/** action_cancel_peppol_documents (account_move.py:74-83): a sent move cannot be cancelled. */
export function checkPeppolCancelDocuments(
  peppolIsSent: boolean,
  networkName = 'Peppol',
): string | null {
  return peppolIsSent
    ? `Cannot cancel an entry that has already been sent via ${networkName}`
    : null;
}

export interface PeppolResetMove {
  readonly id: number;
  readonly state: string;
  readonly inalterableHash?: string | null;
}

/**
 * action_peppol_reset_documents (account_move.py:176-180): draft moves are
 * cancelled and lose their sequence, other non-cancelled unhashed moves go
 * back to draft, and the explicitly listed moves are unlinked.
 */
export function planPeppolResetDocuments(input: {
  readonly moves: readonly PeppolResetMove[];
  readonly idsToDelete?: readonly number[];
}): {
  readonly toCancelAndSlash: number[];
  readonly toDraft: number[];
  readonly toUnlink: number[];
} {
  return {
    toCancelAndSlash: input.moves.filter((move) => move.state === 'draft').map((move) => move.id),
    toDraft: input.moves
      .filter((move) => move.state !== 'draft' && move.state !== 'cancel' && !move.inalterableHash)
      .map((move) => move.id),
    toUnlink: [...(input.idsToDelete ?? [])],
  };
}

/** action_peppol_open_rejection_wizard (account_move.py:47-58): null when nothing can respond. */
export function buildRejectionWizardAction(moveIds: readonly number[]): {
  readonly type: 'ir.actions.act_window';
  readonly name: 'Reject Peppol Document';
  readonly viewMode: 'form';
  readonly resModel: 'account.peppol.rejection.wizard';
  readonly target: 'new';
  readonly moveIds: readonly number[];
} | null {
  if (!moveIds.length) {
    return null;
  }
  return {
    type: 'ir.actions.act_window',
    name: 'Reject Peppol Document',
    viewMode: 'form',
    resModel: 'account.peppol.rejection.wizard',
    target: 'new',
    moveIds,
  };
}

/** action_open_peppol_reponses (account_move.py:60-67). */
export function buildPeppolResponsesAction(responseIds: readonly number[]): {
  readonly type: 'ir.actions.act_window';
  readonly name: 'Peppol Responses';
  readonly viewMode: 'list';
  readonly resModel: 'account.peppol.response';
  readonly domain: readonly (readonly [string, string, readonly number[]])[];
} {
  return {
    type: 'ir.actions.act_window',
    name: 'Peppol Responses',
    viewMode: 'list',
    resModel: 'account.peppol.response',
    domain: [['id', 'in', responseIds]],
  };
}

export interface PeppolMailInfoInput {
  readonly companyProxyState?: string | null;
  readonly companyCountryCode?: string | null;
  readonly partnerCountryCode?: string | null;
  readonly peppolIsSent: boolean;
  readonly partnerHasVat: boolean;
  readonly partnerVerificationState?: string | null;
  readonly networkName?: string;
  readonly canSendStates: readonly string[];
  readonly mailingCountries: readonly string[];
}

export interface PeppolMailInfo {
  readonly peppolCountry: string | null;
  readonly isPeppolSent: boolean;
  readonly isPartnerB2c: boolean;
  readonly partnerOnPeppol: boolean;
  readonly networkName: string;
}

/**
 * _notify_by_email_prepare_rendering_context (account_move.py:144-165): the
 * Peppol footnote values only when the company can send and both company and
 * partner are in mailing countries.
 */
export function buildPeppolMailInfo(input: PeppolMailInfoInput): PeppolMailInfo | null {
  const companyOnPeppol = Boolean(
    input.companyProxyState && input.canSendStates.includes(input.companyProxyState),
  );
  if (
    !companyOnPeppol ||
    !input.companyCountryCode ||
    !input.mailingCountries.includes(input.companyCountryCode) ||
    !input.partnerCountryCode ||
    !input.mailingCountries.includes(input.partnerCountryCode)
  ) {
    return null;
  }
  return {
    peppolCountry: input.partnerCountryCode,
    isPeppolSent: input.peppolIsSent,
    isPartnerB2c: !input.partnerHasVat,
    partnerOnPeppol:
      input.partnerVerificationState === 'valid' ||
      input.partnerVerificationState === 'not_valid_format',
    networkName: input.networkName ?? 'Peppol',
  };
}

// Pure port of the Jordan submission decisions.
// Source: odoo-old/addons/l10n_jo_edi/models/account_move_send.py,
// account_move.py and res_company.py (Odoo 20 @ 67611077d3ee):
//   _l10n_jo_is_edi_applicable          account_move_send.py:19-20
//   _get_all_extra_edis                account_move_send.py:22-27
//   _get_alerts                        account_move_send.py:33-58
//   _get_placeholder_mail_attachments_data account_move_send.py:64-78
//   _hook_if_errors                    account_move_send.py:111-119
//   _l10n_jo_edi_send                  account_move.py:299-311
//   _l10n_jo_build_jofotara_headers     res_company.py:40-45
//
// The HTTP request, the mail wizard and the recordset actions stay out.

/** _l10n_jo_is_edi_applicable (account_move_send.py:19-20): needed and not already sent. */
export function joEdiApplicable(input: {
  readonly isNeeded: boolean;
  readonly state: string | null;
}): boolean {
  return input.isNeeded && input.state !== 'sent' && input.state !== 'demo';
}

/** _get_all_extra_edis (account_move_send.py:22-27): the JoFotara label follows the demo mode. */
export function joExtraEdiLabel(demoMode: boolean): string {
  return demoMode ? 'To JoFotara (Demo)' : 'To JoFotara';
}

export interface JoPlaceholderAttachment {
  readonly id: string;
  readonly name: string;
  readonly mimetype: 'application/xml';
  readonly placeholder: true;
}

/**
 * _get_placeholder_mail_attachments_data (account_move_send.py:64-78): when
 * the JoFotara EDI is selected and no XML attachment exists yet, the mail
 * lists a placeholder for the future file.
 */
export function joPlaceholderAttachment(input: {
  readonly hasXmlAttachment: boolean;
  readonly extraEdis: readonly string[];
  readonly attachmentName: string;
}): JoPlaceholderAttachment | null {
  if (input.hasXmlAttachment || !input.extraEdis.includes('jo_edi')) {
    return null;
  }
  return {
    id: `placeholder_${input.attachmentName}`,
    name: input.attachmentName,
    mimetype: 'application/xml',
    placeholder: true,
  };
}

export interface JoAlertMove {
  readonly id: number;
  readonly extraEdis: readonly string[];
  readonly isApplicable: boolean;
  readonly validationErrors: readonly string[];
}

export interface JoAlert {
  readonly key: string;
  readonly level: 'danger' | null;
  readonly message: string;
  readonly actionText: string;
  readonly moveIds: readonly number[];
}

/**
 * _get_alerts (account_move_send.py:33-58): one danger alert per distinct
 * validation message (moves merged in first-seen order), then one alert for
 * the selected JoFotara invoices that cannot be e-invoiced. The action
 * recordsets are replaced by their ids.
 */
export function joValidationAlerts(moves: readonly JoAlertMove[]): JoAlert[] {
  const invalidMoves = new Map<string, number[]>();
  for (const move of moves) {
    if (!move.extraEdis.includes('jo_edi') || !move.isApplicable) {
      continue;
    }
    for (const message of move.validationErrors) {
      const ids = invalidMoves.get(message) ?? [];
      if (!ids.includes(move.id)) {
        ids.push(move.id);
      }
      invalidMoves.set(message, ids);
    }
  }
  const alerts: JoAlert[] = [...invalidMoves.entries()].map(([message, moveIds], index) => ({
    key: `l10n_jo_edi_validation_error_${index}`,
    level: 'danger',
    message,
    actionText: 'View Invoices',
    moveIds,
  }));
  const nonEligibleMoveIds = moves
    .filter((move) => move.extraEdis.includes('jo_edi') && !move.isApplicable)
    .map((move) => move.id);
  if (nonEligibleMoveIds.length) {
    alerts.push({
      key: 'l10n_jo_edi_non_eligible_moves',
      level: null,
      message:
        'JoFotara e-invoicing was enabled but some of the selected invoices cannot be e-invoiced.',
      actionText: 'View Invoices',
      moveIds: nonEligibleMoveIds,
    });
  }
  return alerts;
}

export type JoSendDecision =
  | { readonly outcome: 'skipped' }
  | { readonly outcome: 'error'; readonly error: string }
  | { readonly outcome: 'sent'; readonly state: 'sent' | 'demo' };

/**
 * _l10n_jo_edi_send (account_move.py:299-311): a move that cannot be locked is
 * skipped; the joined validation errors win over the web-service error; a
 * successful submission is marked sent (or demo) and clears the error.
 */
export function joSendDecision(input: {
  readonly canLock: boolean;
  readonly validationErrors: readonly string[];
  readonly submitError: string | null | undefined;
  readonly demoMode: boolean;
}): JoSendDecision {
  if (!input.canLock) {
    return { outcome: 'skipped' };
  }
  const errorMessage = input.validationErrors.join('\n') || input.submitError;
  if (errorMessage) {
    return { outcome: 'error', error: errorMessage };
  }
  return { outcome: 'sent', state: input.demoMode ? 'demo' : 'sent' };
}

export interface JoRejectionDecision {
  readonly raise: boolean;
  /** Serialized exception context read by the error dialog; Odoo's snake_case keys. */
  readonly context?: { readonly l10n_jo_edi: { readonly xml_url: string } };
}

/**
 * _hook_if_errors (account_move_send.py:111-119): for a single move with a
 * JoFotara XML URL, Odoo raises a JoFotaraRejection carrying that URL in its
 * context instead of the generic error. The error text formatting itself is
 * the account module's and is not ported.
 */
export function joRejectionDecision(input: {
  readonly allowRaising: boolean;
  readonly movesCount: number;
  readonly xmlUrl: string | null | undefined;
}): JoRejectionDecision {
  if (input.allowRaising && input.movesCount === 1 && input.xmlUrl) {
    return {
      raise: true,
      context: { l10n_jo_edi: { xml_url: input.xmlUrl } },
    };
  }
  return { raise: false };
}

/** _l10n_jo_build_jofotara_headers (res_company.py:40-45): the two credential headers. */
export function joJofotaraHeaders(company: {
  readonly clientIdentifier: string | null;
  readonly secretKey: string | null;
}): { readonly 'Client-Id': string | null; readonly 'Secret-Key': string | null } {
  return {
    'Client-Id': company.clientIdentifier,
    'Secret-Key': company.secretKey,
  };
}

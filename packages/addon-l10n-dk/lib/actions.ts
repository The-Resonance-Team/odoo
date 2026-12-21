// Pure action, domain and context builders from l10n_dk/models/account_move.py,
// account_journal.py and wizard/nemhandel_registration.py. No ORM: the caller
// creates records and runs the searches.
// Sources:
//   account_move.py:108-113  button_cancel context
//   account_move.py:120-131  action_nemhandel_open_rejection_wizard
//   account_move.py:133-140  action_open_nemhandel_reponses
//   account_journal.py:10-21 journal button visibility
//   account_journal.py:23-37 _prepare_liquidity_account_vals
//   account_journal.py:39-62  EDI user search for fetch/refresh
//   res_company.py:38-43     purchase journal domain
//   wizard/nemhandel_registration.py:112-136 _action_send_notification

export type OdooDomain = readonly (readonly [
  string,
  string,
  string | number | readonly number[],
])[];

export interface WindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly view_mode: string;
  readonly res_model: string;
  readonly target?: string;
  readonly res_id?: number;
  readonly domain?: OdooDomain;
  readonly context?: Readonly<Record<string, unknown>>;
}

/**
 * action_nemhandel_open_rejection_wizard (account_move.py:120-131): the
 * rejection wizard action for moves that can send a response, or null when
 * there are none. The caller creates the wizard record and passes its id.
 */
export function nemhandelRejectionWizardAction(wizardId: number | null): WindowAction | null {
  if (wizardId === null) return null;
  return {
    type: 'ir.actions.act_window',
    name: 'Reject Nemhandel Document',
    view_mode: 'form',
    res_model: 'nemhandel.rejection.wizard',
    target: 'new',
    res_id: wizardId,
  };
}

/** action_open_nemhandel_reponses (account_move.py:133-140). */
export function nemhandelResponsesAction(responseIds: readonly number[]): WindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Nemhandel Responses',
    view_mode: 'list',
    res_model: 'nemhandel.response',
    domain: [['id', 'in', [...responseIds]]],
  };
}

/**
 * button_cancel (account_move.py:108-113): when the rejection wizard opens,
 * Odoo passes the cancel result through the action context.
 */
export function nemhandelCancelContext<T extends WindowAction>(
  action: T,
  cancelResult: unknown,
): T & { readonly context: Readonly<Record<string, unknown>> } {
  return { ...action, context: { cancel_res: cancelResult } };
}

/**
 * _compute_show_refresh_out_einvoices_status_button (account_journal.py:10-14)
 * and _compute_show_fetch_in_einvoices_button (account_journal.py:16-21): the
 * DK extension only turns buttons on, so the base value is kept.
 */
export function nemhandelJournalButtons(input: {
  readonly baseShowRefresh: boolean;
  readonly baseShowFetch: boolean;
  readonly isNemhandelJournal: boolean;
  readonly proxyState: string | null;
  readonly journalType: string;
}): { readonly showRefresh: boolean; readonly showFetch: boolean } {
  return {
    showRefresh:
      input.baseShowRefresh || (input.proxyState === 'receiver' && input.journalType === 'sale'),
    showFetch:
      input.baseShowFetch ||
      (input.isNemhandelJournal &&
        input.proxyState === 'receiver' &&
        input.journalType === 'purchase'),
  };
}

export interface AccountTagCommand {
  readonly operation: 'link';
  readonly xmlid: string;
}

/**
 * _prepare_liquidity_account_vals (account_journal.py:23-37): for a Danish
 * company a new bank account links tag 6480 and a new cash account tag 6470,
 * appended to the base commands.
 */
export function liquidityAccountTagCommands(input: {
  readonly companyFiscalCountryCode: string;
  readonly accountType: string | null;
  readonly baseCommands?: readonly AccountTagCommand[];
}): readonly AccountTagCommand[] {
  const commands = [...(input.baseCommands ?? [])];
  if (input.companyFiscalCountryCode === 'DK') {
    if (input.accountType === 'bank') {
      commands.push({ operation: 'link', xmlid: 'l10n_dk.account_tag_6480' });
    } else if (input.accountType === 'cash') {
      commands.push({ operation: 'link', xmlid: 'l10n_dk.account_tag_6470' });
    }
  }
  return commands;
}

/**
 * The account_edi_proxy_client.user search of button_fetch_in_einvoices and
 * button_refresh_out_einvoices_status (account_journal.py:42-49, :52-59).
 */
export function nemhandelEdiUserDomain(companyIds: readonly number[]): OdooDomain {
  return [
    ['company_id.l10n_dk_nemhandel_proxy_state', '=', 'receiver'],
    ['company_id', 'in', [...companyIds]],
    ['proxy_type', '=', 'nemhandel'],
  ];
}

/** res_company.py:38-43: the purchase journal field domain. */
export function nemhandelPurchaseJournalDomain(): OdooDomain {
  return [['type', '=', 'purchase']];
}

export interface NotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly title: string;
    readonly type: 'success';
    readonly message: string;
    readonly next: unknown;
  };
}

/**
 * _action_send_notification (wizard/nemhandel_registration.py:112-136): a
 * success notification that continues to the next action, or closes the
 * window when no follow-up move action is requested.
 */
export function nemhandelNotificationAction(input: {
  readonly title: string;
  readonly message: string;
  readonly next: unknown;
}): NotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { title: input.title, type: 'success', message: input.message, next: input.next },
  };
}

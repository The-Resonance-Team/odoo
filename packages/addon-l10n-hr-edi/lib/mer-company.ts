// Pure ports of the MojEracun company and document state decisions of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/res_company.py
//   _check_l10n_hr_mer_purchase_journal_id  :59-63
//   _compute_l10n_hr_mer_purchase_journal_id :69-78
//   _compute_l10n_hr_mojeracun_state        :80-87
//   _l10n_hr_activate_mojeracun            :93-96
// and odoo-old/addons/l10n_hr_edi/models/account_journal.py:26-32
// and odoo-old/addons/l10n_hr_edi/models/account_move.py
//   _post                                   :183-199
//   l10n_hr_edi_mer_action_reject           :201-213
// and odoo-old/addons/l10n_hr_edi/wizard/l10n_hr_edi_mojeracun_reject_wizard.py:25-31.
//
// Searches, writes and API calls are the caller's; only the decisions are
// ported.

export type MerConnectionState = 'active' | 'inactive';

export interface MerConnectionStateInput {
  readonly username?: string | null;
  readonly password?: string | null;
  readonly current?: MerConnectionState | null;
}

/**
 * _compute_l10n_hr_mojeracun_state (res_company.py:80-87): a missing username
 * or password forces the connection inactive; otherwise Odoo leaves the
 * stored value untouched.
 */
export function computeMerConnectionState(
  input: MerConnectionStateInput,
): MerConnectionState | null {
  if (!input.username || !input.password) {
    return 'inactive';
  }
  return input.current ?? null;
}

/**
 * _compute_l10n_hr_mer_purchase_journal_id (res_company.py:69-78): Odoo
 * searches for a purchase journal only when none is set and the connection is
 * active.
 */
export function shouldSearchMerPurchaseJournal(input: {
  readonly hasJournal: boolean;
  readonly connectionState?: string | null;
}): boolean {
  return !input.hasJournal && input.connectionState === 'active';
}

/**
 * _check_l10n_hr_mer_purchase_journal_id (res_company.py:59-63): a configured
 * journal must be a purchase journal. Returns the ValidationError message or
 * null.
 */
export function merPurchaseJournalError(journalType?: string | null): string | null {
  if (journalType && journalType !== 'purchase') {
    return 'A purchase journal must be used to receive eRacun document via MojEracun.';
  }
  return null;
}

/**
 * _l10n_hr_activate_mojeracun (res_company.py:93-96): activation needs both
 * credentials.
 */
export function canActivateMojeracun(input: {
  readonly username?: string | null;
  readonly password?: string | null;
}): boolean {
  return Boolean(input.username && input.password);
}

/**
 * _compute_l10n_hr_is_mer_journal (account_journal.py:26-32): the journal is
 * the company's eRacun purchase journal.
 */
export function isMerJournal(
  companyPurchaseJournalId?: number | null,
  journalId?: number | null,
): boolean {
  return (companyPurchaseJournalId ?? null) === (journalId ?? null);
}

export interface MerRejectAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly view_mode: 'form';
  readonly res_model: 'l10n_hr_edi.mojeracun_reject_wizard';
  readonly target: 'new';
  readonly context: {
    readonly active_model: 'account.move';
    readonly active_ids: readonly number[];
  };
}

/**
 * l10n_hr_edi_mer_action_reject (account_move.py:201-213): the window action
 * opening the rejection wizard for the selected moves.
 */
export function merRejectAction(ids: readonly number[]): MerRejectAction {
  return {
    name: 'Reject MojEracun invoice',
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'l10n_hr_edi.mojeracun_reject_wizard',
    target: 'new',
    context: { active_model: 'account.move', active_ids: [...ids] },
  };
}

/**
 * default_get (wizard/l10n_hr_edi_mojeracun_reject_wizard.py:25-31): when the
 * wizard asks for move_id and no default exists, the first selected id is
 * used. Odoo would raise IndexError on an empty selection; undefined is
 * returned here instead.
 */
export function merRejectWizardMoveId(
  fieldsList: readonly string[],
  results: Readonly<Record<string, unknown>>,
  activeIds: readonly number[],
): number | undefined {
  if (fieldsList.includes('move_id') && !('move_id' in results)) {
    return activeIds[0];
  }
  return undefined;
}

export type MerPostDecision =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'approve'; readonly statusUpdate: 0; readonly addendumStatus: '0' }
  | { readonly kind: 'none' };

/**
 * _post (account_move.py:183-199): a purchase document received through
 * MojEracun cannot be posted when already rejected, and a receiving-confirmed
 * or received document is reported as approved before posting.
 */
export function merPostDecision(input: {
  readonly hasMerDocumentEid: boolean;
  readonly isPurchaseDocument: boolean;
  readonly businessDocumentStatus?: string | null;
}): MerPostDecision {
  if (!input.hasMerDocumentEid || !input.isPurchaseDocument) {
    return { kind: 'none' };
  }
  if (input.businessDocumentStatus === '1') {
    return {
      kind: 'error',
      message: 'This vendor bill is already rejected according to the Tax Authority.',
    };
  }
  if (['4', '99'].includes(input.businessDocumentStatus ?? '')) {
    return { kind: 'approve', statusUpdate: 0, addendumStatus: '0' };
  }
  return { kind: 'none' };
}

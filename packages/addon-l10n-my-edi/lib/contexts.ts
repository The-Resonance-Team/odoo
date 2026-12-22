// Pure action context builders for the MyInvois wizards.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/myinvois_document.py
//   odoo-old/addons/l10n_my_edi/models/account_journal_dashboard.py
//   odoo-old/addons/l10n_my_edi/wizard/myinvois_document_status_update_wizard.py
// The ir.actions.act_window dictionaries and the ORM stay in the caller; only
// the contexts they carry are ported.

/** `_action_myinvois_update_document` context (myinvois_document.py:1260-1277). */
export function statusUpdateActionContext(input: {
  readonly documentId: number;
  readonly newStatus: string;
}): { readonly default_document_id: number; readonly default_new_status: string } {
  return { default_document_id: input.documentId, default_new_status: input.newStatus };
}

/** `action_open_consolidate_invoice_wizard` context (myinvois_document.py:455-490). */
export function consolidationWizardContext(input: {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly consolidationType?: string;
}): {
  readonly default_date_from: string;
  readonly default_date_to: string;
  readonly default_consolidation_type: string;
} {
  return {
    default_date_from: input.dateFrom,
    default_date_to: input.dateTo,
    default_consolidation_type: input.consolidationType ?? 'pos',
  };
}

/**
 * The default period of `action_open_consolidate_invoice_wizard`
 * (myinvois_document.py:469-478): the day after the latest active document's
 * issuance date, or the first day of last month; the end is the end of that
 * month.
 */
export function consolidationDefaultDates(input: {
  readonly latestIssuanceDate?: Date | null;
  readonly today: Date;
}): { readonly dateFrom: string; readonly dateTo: string } {
  const format = (date: Date) =>
    `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;

  let dateFrom: Date;
  if (input.latestIssuanceDate) {
    dateFrom = new Date(input.latestIssuanceDate.getTime() + 24 * 60 * 60 * 1000);
  } else {
    dateFrom = new Date(Date.UTC(input.today.getUTCFullYear(), input.today.getUTCMonth() - 1, 1));
  }
  const dateTo = new Date(Date.UTC(dateFrom.getUTCFullYear(), dateFrom.getUTCMonth() + 1, 0));
  return { dateFrom: format(dateFrom), dateTo: format(dateTo) };
}

/** `open_myinvois_document` context (account_journal_dashboard.py:10-24). */
export function journalDocumentsActionContext(journalId: number): {
  readonly display_consolidate_invoice_button: true;
  readonly journal_id: number;
  readonly search_default_journal_id: number;
} {
  return {
    display_consolidate_invoice_button: true,
    journal_id: journalId,
    search_default_journal_id: journalId,
  };
}

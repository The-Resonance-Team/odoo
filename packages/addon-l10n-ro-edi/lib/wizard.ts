// Pure wizard behavior of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/wizard/account_move_fetch_invoices_wizard.py
//   action_l10n_ro_edi_fetch_invoices_from_date :18-24
//   _compute_nb_days                           :26-30
//   _check_start_date                          :32-37
// and odoo-old/addons/l10n_ro_edi/models/ciusro_document.py
//   action_l10n_ro_edi_download_attachment      :45-56
// and odoo-old/addons/l10n_ro_edi/models/account_move.py
//   action_l10n_ro_edi_fetch_invoices           :530-538
// and odoo-old/addons/l10n_ro_edi/models/res_config_settings.py
//   button_l10n_ro_edi_generate_token           :24-30
//
// The transient-model fields, the reload client action and the ORM calls are
// the caller's.

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * _compute_nb_days (account_move_fetch_invoices_wizard.py:26-30): the number of
 * days between the start date and today, inclusive.
 */
export function computeFetchInvoicesNbDays(startDate: Date, today: Date): number {
  const start = Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate(),
  );
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.floor((end - start) / DAY_MS) + 1;
}

/**
 * _check_start_date (account_move_fetch_invoices_wizard.py:32-37): the ANAF
 * window is at most 60 days and cannot start in the future.
 */
export function checkFetchInvoicesStartDate(nbDays: number): string | null {
  return nbDays > 0 && nbDays <= 60
    ? null
    : 'You cannot synchronize invoices that are older than 60 days';
}

/** action_l10n_ro_edi_fetch_invoices_from_date (wizard:18-24). */
export function fetchInvoicesFromDateAction(): { type: 'ir.actions.client'; tag: 'reload' } {
  return { type: 'ir.actions.client', tag: 'reload' };
}

/** action_l10n_ro_edi_fetch_invoices (account_move.py:530-538). */
export function openFetchInvoicesWizardAction(): {
  name: string;
  type: 'ir.actions.act_window';
  view_mode: 'form';
  res_model: string;
  target: 'new';
} {
  return {
    name: 'Period selection',
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'l10n_ro_edi.account_move_fetch_invoices.wizard',
    target: 'new',
  };
}

/** button_l10n_ro_edi_generate_token (res_config_settings.py:24-30). */
export function generateTokenAction(companyId: number): {
  type: 'ir.actions.act_url';
  url: string;
  target: 'new';
} {
  return {
    type: 'ir.actions.act_url',
    url: `/l10n_ro_edi/authorize/${companyId}`,
    target: 'new',
  };
}

/** action_l10n_ro_edi_download_attachment (ciusro_document.py:45-56). */
export function downloadAttachmentAction(attachmentId: number): {
  type: 'ir.actions.act_url';
  url: string;
} {
  return { type: 'ir.actions.act_url', url: `/web/content/${attachmentId}?download=true` };
}

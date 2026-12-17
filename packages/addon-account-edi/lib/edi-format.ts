// Pure ports of the account.edi.format base decisions of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_edi_format.py
//   _needs_web_services               :71-77
//   _is_compatible_with_journal       :79-88
//   _is_enabled_by_default_on_journal :90-97
//   _check_move_configuration        :99-106
//   _format_error_message            :125-128
//
// The format registry, the ORM and the mail rendering are out of scope.

import type { JournalType } from '@odoo/addon-account';

/**
 * _needs_web_services (account_edi_format.py:71-77): the base format is fully
 * synchronous; a format using an asynchronous web service overrides it.
 */
export function needsWebServices(): boolean {
  return false;
}

/**
 * _check_move_configuration (account_edi_format.py:99-106): the base format
 * has no configuration error; a format-specific check returns its messages.
 */
export function checkMoveConfiguration(): string[] {
  return [];
}

/**
 * _is_compatible_with_journal (account_edi_format.py:79-88): the base format
 * is offered on sale journals only; a format overrides it for other journals.
 */
export function isCompatibleWithJournal(journalType: JournalType): boolean {
  return journalType === 'sale';
}

/**
 * _is_enabled_by_default_on_journal (account_edi_format.py:90-97): the base
 * format is selected by default on a compatible journal.
 */
export function isEnabledByDefaultOnJournal(): boolean {
  return true;
}

// markupsafe.escape, which odoo.tools.html_escape re-exports.
function htmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('>', '&gt;')
    .replaceAll('<', '&lt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * _format_error_message (account_edi_format.py:125-128): the title followed
 * by an HTML bullet list of the escaped errors.
 */
export function formatErrorMessage(errorTitle: string, errors: readonly string[]): string {
  const bullets = errors.map((error) => `<li>${htmlEscape(error)}</li>`).join('');
  return `${errorTitle}<ul>${bullets}</ul>`;
}

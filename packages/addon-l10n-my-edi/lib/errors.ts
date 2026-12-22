// Pure MyInvois error mapping.
// Source: odoo-old/addons/l10n_my_edi/models/myinvois_document.py
// The proxy transport stays in the caller.

import type { MyInvoisError } from './types';

/** `_myinvois_map_error` reference set (myinvois_document.py:660-666). */
const MYINVOIS_SIDE_REFERENCES = new Set([
  'myinvois_error',
  'document_tin_not_found',
  'submission_too_large',
  'action_forbidden',
  'rate_limit_exceeded',
]);

/** `_is_myinvois_side_error` (myinvois_document.py:660-666). */
export function isMyinvoisSideError(error: MyInvoisError): boolean {
  return Boolean(error.target) || MYINVOIS_SIDE_REFERENCES.has(error.reference);
}

/**
 * `_myinvois_map_error` (myinvois_document.py:578-657): maps a proxy error
 * reference to the English message shown to the user. A `target` always wins
 * and produces the generic validation message. Unknown references fall back to
 * the generic message.
 */
export function mapMyinvoisError(error: MyInvoisError): string {
  const data = error.data;
  const errorData =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  const details = (value: unknown, fallback: string) => (value ? String(value) : fallback);
  // Python's str() of a missing value is 'None', unlike a JS template.
  const pyValue = (value: unknown) =>
    value === null || value === undefined ? 'None' : String(value);

  if (error.target) {
    return `An error occurred while validating the invoice: "${error.target}" is invalid.`;
  }

  switch (error.reference) {
    case 'internal_server_error':
      return `Server error; If the problem persists, please contact the Odoo support.\nDetails: ${details(errorData.details, 'Unknown')}\n`;
    case 'myinvois_error':
      return `${details(errorData.details, 'Please try again later.')}\n`;
    case 'invalid_tin':
      return 'Please make sure that your company TIN is correct, and that you gave Odoo sufficient permissions on the MyInvois platform.';
    case 'rate_limit_exceeded':
      return `The api request limit has been reached. Please wait until ${pyValue(data)} to try again.`;
    case 'hash_resubmitted':
      return 'This document has already been submitted and was deemed invalid.\nPlease correct the document based on the previous error, or wait before retrying.';
    case 'document_tin_not_found':
      return 'MyInvois could not match your TIN with the identification information you provided on the company.';
    case 'document_tin_mismatch':
      return `The TIN number of the supplier in the invoices does not match with the one provided at the time of registering for the e-invoice service.\nIf the TIN of the supplier's record changed after that, you will need to archive your EDI Proxy User and re-register.\nThe TIN found in the document is ${pyValue(data)}`;
    case 'multiple_documents_id':
      return 'Multiple different supplier identification information were found in the invoices.\nIf the company identification information changed, you may need to delete your invoice attachments and regenerate them.';
    case 'multiple_documents_tin':
      return 'Multiple different supplier TIN were found in the invoices.\nIf the company TIN changed, you may need to delete your invoice attachments and regenerate them.';
    case 'update_incorrect_state':
      return 'You can only update the status of invoices in the valid state.';
    case 'update_period_over':
      return 'It has been more than 72h since the invoice validation, you can no longer update it.\nInstead, you should issue or request a debit or credit note.';
    case 'update_active_documents':
      return 'You cannot update this invoice, has it has been referenced by a debit or credit note.\nIf you still want to update it, you must first update the debit/credit note.';
    case 'update_forbidden':
      return 'You do not have the permission to update this invoice.';
    case 'search_date_invalid':
      return 'The search params are invalid.';
    case 'document_not_found':
      return 'The document provided in the request does not exist.';
    case 'submission_too_large':
      return 'The submission is too large, try to send fewer invoices at once.';
    case 'action_forbidden':
      return 'Permission to do this action has not been granted. Please ensure that Odoo has sufficient permissions on the MyInvois platform.';
    case 'document_too_large':
      return `This document is too large to be sent to MyInvois (${pyValue(errorData.size)} KB, the maximum is ${pyValue(errorData.max_size)} KB). Please reduce its number of lines.`;
    default:
      return 'An unexpected error has occurred.';
  }
}

// Pure ports of the eFaktura send-flow decisions of Odoo 20 l10n_rs_edi.
// Sources:
//   odoo-old/addons/l10n_rs_edi/models/account_move_send.py
//     _is_rs_edi_applicable                        :7-9
//     _get_all_extra_edis                         :11-16
//     _call_web_service_after_invoice_pdf_render   :23-50
//   odoo-old/addons/l10n_rs_edi/wizard/account_move_send_wizard.py
//     _onchange_extra_edi_checkboxes               :7-16
//
// The ORM loop, the XML export, the HTTP call, the attachment creation and
// the commit stay with the ORM; these functions decide the values.

/** _is_rs_edi_applicable (account_move_send.py:7-9): the move's eligibility flag. */
export function isRsEdiApplicable(isEligible: boolean): boolean {
  return isEligible;
}

export interface ExtraEdiOption {
  readonly label: string;
  readonly help: string;
  readonly isApplicable: boolean;
}

export interface RsEdiExtraEdiOptions {
  readonly rs_edi: ExtraEdiOption;
  readonly rs_cir_checkbox: ExtraEdiOption;
}

/**
 * The two entries _get_all_extra_edis adds (account_move_send.py:11-16), for
 * one move's applicability. The base entries are out of scope.
 */
export function getRsExtraEdiOptions(isApplicable: boolean): RsEdiExtraEdiOptions {
  return {
    rs_edi: {
      label: 'eFaktura',
      help: 'Send the E-Invoice to Government via eFaktura',
      isApplicable,
    },
    rs_cir_checkbox: {
      label: 'Send to CIR',
      help: 'Send to Central Invoice Register(For B2G and the public sector)',
      isApplicable,
    },
  };
}

export interface RsEdiErrorPayload {
  readonly error_title: string;
  readonly errors: readonly string[];
}

/** The missing-API-key error of account_move_send.py:31-36. */
export function rsEdiApiKeyMissingError(): RsEdiErrorPayload {
  return {
    error_title: 'eFaktura API Key is missing.',
    errors: ['Please configure the eFaktura API Key in the company settings.'],
  };
}

/** The submission error of account_move_send.py:39-44. */
export function rsEdiSubmissionError(error: string): RsEdiErrorPayload {
  return {
    error_title: 'Errors when submitting the e-invoice to eFaktura:',
    errors: [error],
  };
}

export type RsEdiSubmissionPlan =
  | { readonly action: 'skip' }
  | { readonly action: 'error'; readonly error: RsEdiErrorPayload }
  | { readonly action: 'send'; readonly sendToCir: boolean };

/**
 * The per-invoice decisions of _call_web_service_after_invoice_pdf_render
 * (account_move_send.py:23-44): skip unless 'rs_edi' is selected, fail without
 * an API key, else send with CIR when 'rs_cir_checkbox' is selected.
 */
export function planRsEdiSubmission(input: {
  readonly extraEdis: Iterable<string>;
  readonly apiKey?: string | null;
}): RsEdiSubmissionPlan {
  const selected = new Set(input.extraEdis);
  if (!selected.has('rs_edi')) {
    return { action: 'skip' };
  }
  if (!input.apiKey) {
    return { action: 'error', error: rsEdiApiKeyMissingError() };
  }
  return { action: 'send', sendToCir: selected.has('rs_cir_checkbox') };
}

export interface ExtraEdiCheckbox {
  readonly checked?: boolean;
  readonly readonly?: boolean;
  readonly [key: string]: unknown;
}

export type ExtraEdiCheckboxes = Record<string, ExtraEdiCheckbox>;

/**
 * _onchange_extra_edi_checkboxes (account_move_send_wizard.py:7-16): when the
 * eFaktura box exists, checking it unlocks the CIR box; unchecking it clears
 * and locks CIR. Nested boxes are copied, not mutated. Odoo assumes both boxes
 * exist together; a missing CIR box is left absent here.
 */
export function applyRsEdiCheckboxOnchange(checkboxes: ExtraEdiCheckboxes): ExtraEdiCheckboxes {
  const next: ExtraEdiCheckboxes = { ...checkboxes };
  const rsEdi = next.rs_edi;
  if (!rsEdi) {
    return next;
  }
  const cir = next.rs_cir_checkbox;
  if (rsEdi.checked) {
    if (cir) {
      next.rs_cir_checkbox = { ...cir, readonly: false };
    }
  } else if (cir) {
    next.rs_cir_checkbox = { ...cir, checked: false, readonly: true };
  }
  return next;
}

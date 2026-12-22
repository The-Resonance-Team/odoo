// Pure sending decisions of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_move.py
//   _l10n_ro_edi_get_pre_send_errors :86-97
//   _l10n_ro_edi_send_invoice        :100-158 (decision branches)
// odoo-old/addons/l10n_ro_edi/models/account_move_send.py
//   _is_ro_edi_applicable           :8-13
//   _get_default_extra_edis        :22-30
//   _get_alerts                    :33-49
//   _hook_invoice_document_before_pdf_report_render :52-55
//   _call_web_service_after_invoice_pdf_render      :57-79 (XML selection)
// odoo-old/addons/l10n_ro_edi/wizard/account_move_send_wizard.py
//   _compute_extra_edi_checkboxes  :7-20
//
// The SPV HTTP call, the chatter, the ORM writes and the wizard records are
// the caller's; these functions return the decisions and English messages.

import type { RoEdiState } from './constants';

export type RoEdiDocumentState = 'invoice_sent' | 'invoice_refused' | 'invoice_validated';

export type PreSendErrorCode =
  | 'not-posted'
  | 'missing-access-token'
  | 'missing-xml'
  | 'already-sent';

export const PRE_SEND_ERROR_MESSAGES: Readonly<Record<PreSendErrorCode, string>> = {
  'not-posted': 'Only posted entries can be sent to SPV.',
  'missing-access-token':
    'Romanian access token not found. Please generate or fill it in the settings.',
  'missing-xml': 'CIUS-RO XML attachment not found.',
  'already-sent': 'The invoice has already been sent to the SPV.',
};

export interface PreSendInput {
  readonly state?: string | null;
  readonly hasAccessToken: boolean;
  readonly hasXmlData: boolean;
  readonly ediState?: RoEdiState | string | false | null;
}

/**
 * _l10n_ro_edi_get_pre_send_errors (account_move.py:86-97): the four blocking
 * conditions, in Odoo's order. The caller joins the messages.
 */
export function getPreSendErrors(input: PreSendInput): PreSendErrorCode[] {
  const errors: PreSendErrorCode[] = [];
  if (input.state !== 'posted') {
    errors.push('not-posted');
  }
  if (!input.hasAccessToken) {
    errors.push('missing-access-token');
  }
  if (!input.hasXmlData) {
    errors.push('missing-xml');
  }
  if (['invoice_sent', 'invoice_validated'].includes(input.ediState || '')) {
    errors.push('already-sent');
  }
  return errors;
}

export type SendInvoiceResult =
  | { readonly keyLoading: string | false | null | undefined }
  | { readonly error: string };

export interface SendInvoicePlan {
  readonly documentState: 'invoice_sent';
  /** Set when the SPV returned an index. */
  readonly index: string | null;
  /** Set when the SPV did not return an index on time. */
  readonly moveState: 'invoice_not_indexed' | null;
  readonly message: 'sent' | 'not-indexed';
}

/**
 * _l10n_ro_edi_send_invoice branches (account_move.py:127-158): a success
 * always records a sent document; an index also sets the move index, a missing
 * index marks the move as not indexed.
 */
export function planSendInvoiceResult(
  result: SendInvoiceResult,
): SendInvoicePlan | { readonly error: string } {
  if ('error' in result) {
    return { error: result.error };
  }
  if (result.keyLoading) {
    return {
      documentState: 'invoice_sent',
      index: result.keyLoading,
      moveState: null,
      message: 'sent',
    };
  }
  return {
    documentState: 'invoice_sent',
    index: null,
    moveState: 'invoice_not_indexed',
    message: 'not-indexed',
  };
}

export interface RoEdiApplicableInput {
  readonly needsUblCiiXml: boolean;
  readonly hasUblCiiXml: boolean;
  readonly countryCode?: string | null;
  readonly ediState?: RoEdiState | string | false | null;
}

/**
 * _is_ro_edi_applicable (account_move_send.py:8-13): a Romanian customer with
 * a CIUS-RO XML (or a reason to build one) and no active SPV document.
 */
export function isRoEdiApplicable(input: RoEdiApplicableInput): boolean {
  return (
    (input.needsUblCiiXml || input.hasUblCiiXml) &&
    input.countryCode === 'RO' &&
    (!input.ediState || input.ediState === 'invoice_refused')
  );
}

/**
 * _get_default_extra_edis (account_move_send.py:22-30): SPV sending is not
 * checked by default for a foreign customer.
 */
export function getDefaultExtraEdis(
  extraEdis: readonly string[],
  commercialPartnerCountryCode?: string | null,
): string[] {
  if (commercialPartnerCountryCode && commercialPartnerCountryCode !== 'RO') {
    return extraEdis.filter((edi) => edi !== 'ro_edi');
  }
  return [...extraEdis];
}

export interface WaitingMovesAlert {
  readonly key: 'l10n_ro_edi_warning_waiting_moves';
  readonly message: string;
  readonly actionText: 'View Invoice(s)';
}

/**
 * _get_alerts (account_move_send.py:33-49): moves waiting for the SPV are
 * reported and not sent again.
 */
export function getWaitingMovesAlert(moveNames: readonly string[]): WaitingMovesAlert | null {
  if (moveNames.length === 0) {
    return null;
  }
  return {
    key: 'l10n_ro_edi_warning_waiting_moves',
    message: `The following invoice(s) are waiting for answer from the Romanian SPV: ${moveNames.join(', ')}.We won't send them again.`,
    actionText: 'View Invoice(s)',
  };
}

/**
 * _hook_invoice_document_before_pdf_report_render (account_move_send.py:52-55):
 * the SPV checkbox forces the CIUS-RO format.
 */
export function applyRoEdiFormatBeforeRender(
  extraEdis: readonly string[],
  invoiceEdiFormat: string | null | undefined,
): string | null | undefined {
  return extraEdis.includes('ro_edi') ? 'ciusro' : invoiceEdiFormat;
}

export interface InvoiceXmlInput {
  /** Raw value of ubl_cii_xml_attachment_values, undefined when absent. */
  readonly ublCiiXmlAttachmentRaw?: string;
  /** Raw value of invoice.ubl_cii_xml_id, undefined when absent. */
  readonly existingXmlRaw?: string;
}

export type InvoiceXmlSelection = { readonly xmlData: string } | { readonly errorTitle: string };

/**
 * _call_web_service_after_invoice_pdf_render XML choice
 * (account_move_send.py:62-73): the freshly built attachment wins, then the
 * stored one; otherwise the send reports an error.
 */
export function selectInvoiceXmlData(input: InvoiceXmlInput): InvoiceXmlSelection {
  if (input.ublCiiXmlAttachmentRaw !== undefined) {
    return { xmlData: input.ublCiiXmlAttachmentRaw };
  }
  if (input.existingXmlRaw !== undefined) {
    return { xmlData: input.existingXmlRaw };
  }
  return { errorTitle: 'The CIUS-RO E-Factura could not be found' };
}

export interface ExtraEdiCheckbox {
  readonly checked: boolean;
  readonly readonly?: boolean;
  readonly label?: string;
  readonly questionCircle?: string;
}

export interface ExtraEdiCheckboxesInput {
  readonly checkboxes: Readonly<Record<string, ExtraEdiCheckbox>>;
  readonly isApplicable: boolean;
  readonly moveState?: RoEdiState | string | false | null;
  readonly roEdiLabel: string;
}

/**
 * _compute_extra_edi_checkboxes (account_move_send_wizard.py:7-20): an
 * applicable move gets the optional ro_edi checkbox; a move already sent gets
 * a read-only ro_spv checkbox instead. Odoo checks the original checkbox map
 * in both branches, so the second branch replaces the first.
 */
export function computeExtraEdiCheckboxes(
  input: ExtraEdiCheckboxesInput,
): Record<string, ExtraEdiCheckbox> {
  const original = input.checkboxes;
  let checkboxes: Record<string, ExtraEdiCheckbox> = { ...original };
  if (!('ro_edi' in original) && input.isApplicable) {
    checkboxes = { ...checkboxes, ro_edi: { checked: false, label: input.roEdiLabel } };
  }
  if (!('ro_edi' in original) && input.moveState === 'invoice_sent') {
    checkboxes = {
      ...original,
      ro_spv: {
        checked: false,
        readonly: true,
        label: input.roEdiLabel,
        questionCircle: "You can't send now. Invoice is waiting for an answer.",
      },
    };
  }
  return checkboxes;
}

// Pure port of the Offline24 preparation decisions of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_check_mandatory_fields (:196-212)
//   _l10n_pl_edi_store_offline_xml (:214-229), the attachment values
//   _l10n_pl_edi_handle_ksef_unavailable (:231-241), the fallback decision
//   _l10n_pl_edi_prepare_offline (:243-301), validation and written values
import { offlineDeadline } from './dates';
import { isOfflineStatus } from './offline-status';

/**
 * The fallback predicate of _l10n_pl_edi_handle_ksef_unavailable
 * (account_move.py:233): only a customer invoice or credit note of a company
 * with an Offline24 certificate is issued offline; anything else keeps the
 * online error.
 */
export function shouldIssueOffline(input: {
  readonly moveType: string;
  readonly hasOfflineCertificate: boolean;
}): boolean {
  const supported = input.moveType === 'out_invoice' || input.moveType === 'out_refund';
  return supported && input.hasOfflineCertificate;
}

/** The message posted after an offline fallback (account_move.py:236-239). */
export function ksefUnavailableMessage(error: string): string {
  return `KSeF was unavailable, so the invoice was issued in Offline24. It will be submitted to KSeF automatically. Error: ${error}`;
}

/** account_move.py:254-258: the invoice is not eligible for Offline24. */
export const PREPARATION_UNSUPPORTED_ERROR =
  'Only posted Polish customer invoices and credit notes with KSeF enabled can be prepared offline.';

/** account_move.py:260-264: no usable offline certificate. */
export const PREPARATION_CERTIFICATE_ERROR =
  'Configure a valid KSeF Offline certificate with its private key first.';

/** account_move.py:270-274: the certificate is not a KSeF Offline one. */
export const PREPARATION_KEY_USAGE_ERROR =
  'The selected certificate must be a KSeF Offline certificate.';

/** account_move.py:275-276: the invoice already has a frozen XML. */
export const PREPARATION_FROZEN_XML_ERROR = 'This invoice already has a frozen KSeF XML document.';

export interface OfflinePreparationInput {
  readonly countryCode: string | null;
  readonly register: boolean;
  readonly state: string;
  readonly moveType: string;
  readonly hasCertificate: boolean;
  readonly hasPrivateKey: boolean;
  readonly certificateValid: boolean;
  /** The certificate's KeyUsage.content_commitment extension; false when absent. */
  readonly hasContentCommitment: boolean;
  readonly hasFrozenXml: boolean;
}

/**
 * _l10n_pl_edi_prepare_offline's validation (account_move.py:251-276), in
 * Odoo's order: the invoice, then the certificate and its key, then the key
 * usage and finally the already frozen XML. Returns Odoo's UserError message,
 * or null when the invoice can be prepared.
 */
export function offlinePreparationError(input: OfflinePreparationInput): string | null {
  const supported = input.moveType === 'out_invoice' || input.moveType === 'out_refund';
  if (input.countryCode !== 'PL' || !input.register || input.state !== 'posted' || !supported) {
    return PREPARATION_UNSUPPORTED_ERROR;
  }
  if (!input.hasCertificate || !input.hasPrivateKey || !input.certificateValid) {
    return PREPARATION_CERTIFICATE_ERROR;
  }
  if (!input.hasContentCommitment) {
    return PREPARATION_KEY_USAGE_ERROR;
  }
  if (input.hasFrozenXml) {
    return PREPARATION_FROZEN_XML_ERROR;
  }
  return null;
}

export interface OfflinePreparationValues {
  readonly l10n_pl_edi_status: 'offline_pending';
  readonly l10n_pl_edi_session_id: string | false;
  readonly l10n_pl_edi_offline_deadline: string;
  readonly l10n_pl_edi_offline_next_attempt: Date;
  readonly l10n_pl_edi_offline_prepared_at: Date;
  readonly l10n_pl_edi_offline_error: false;
}

/**
 * The write of _l10n_pl_edi_prepare_offline (account_move.py:277-289): queue the
 * invoice, keep the KSeF session of a failed online sending, and set the
 * statutory deadline and both attempt dates to the preparation time.
 */
export function offlinePreparationValues(input: {
  readonly preparedAt: Date;
  readonly invoiceDate: string;
  readonly sessionId?: string | null;
}): OfflinePreparationValues {
  return {
    l10n_pl_edi_status: 'offline_pending',
    l10n_pl_edi_session_id: input.sessionId || false,
    l10n_pl_edi_offline_deadline: offlineDeadline(input.invoiceDate),
    l10n_pl_edi_offline_next_attempt: input.preparedAt,
    l10n_pl_edi_offline_prepared_at: input.preparedAt,
    l10n_pl_edi_offline_error: false,
  };
}

/** _l10n_pl_edi_store_offline_xml's attachment metadata (account_move.py:216-226). */
export interface OfflineXmlAttachmentValues {
  readonly description: string;
  readonly name: string;
  readonly mimetype: 'application/xml';
  readonly resModel: 'account.move';
  readonly resField: 'l10n_pl_edi_attachment_file';
}

export function offlineXmlAttachment(invoiceName: string): OfflineXmlAttachmentValues {
  return {
    description: 'KSeF Offline Invoice XML',
    name: `FA3-${invoiceName.replaceAll('/', '_')}.xml`,
    mimetype: 'application/xml',
    resModel: 'account.move',
    resField: 'l10n_pl_edi_attachment_file',
  };
}

/** account_move.py:228: posted after the frozen XML is attached. */
export const FROZEN_XML_ATTACHED_MESSAGE = 'The frozen Offline24 KSeF XML has been attached.';

/** account_move.py:296-298: the PDF could not be rendered after preparation. */
export const OFFLINE_PDF_FAILED_MESSAGE =
  'The invoice was issued in Offline24, but its PDF visualization could not be generated.';

/** account_move.py:364-366: the PDF could not be rendered after acceptance. */
export const ACCEPTED_PDF_FAILED_MESSAGE =
  'The KSeF invoice was accepted, but its PDF visualization could not be generated.';

/**
 * _l10n_pl_edi_check_mandatory_fields' correction guard (account_move.py:199-202):
 * the invoice has no KSeF status yet but reverses an invoice still waiting in
 * the offline queue.
 */
export function correctedInvoiceWaiting(input: {
  readonly status: string | null;
  readonly reversedEntryStatus: string | null;
}): boolean {
  return !input.status && isOfflineStatus(input.reversedEntryStatus);
}

export interface MandatoryFieldError {
  readonly level: 'danger';
  readonly message: string;
}

/**
 * _l10n_pl_edi_check_mandatory_fields' error entry (account_move.py:203-210):
 * one line per waiting corrected invoice, joined with a newline, or null when
 * none waits. The waiting invoices are a recordset in Odoo, so duplicate names
 * collapse.
 */
export function offlineCorrectedInvoiceError(
  invoiceNames: readonly string[],
): Record<string, MandatoryFieldError> | null {
  const names = [...new Set(invoiceNames)];
  if (names.length === 0) {
    return null;
  }
  return {
    l10n_pl_edi_offline_corrected_invoice_pending: {
      level: 'danger',
      message: names
        .map(
          (name) =>
            `The corrected invoice ${name} is waiting for its Offline24 submission to KSeF. Send its credit note once it is accepted.`,
        )
        .join('\n'),
    },
  };
}

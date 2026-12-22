// FatturaPA export decisions.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _compute_l10n_it_edi_button_label  :206-214
//   _l10n_it_edi_ready_for_xml_export  :497-504
//   _l10n_it_edi_is_simplified         :1040-1062
//   _l10n_it_edi_is_simplified_checks  :1064-1085
//   _l10n_it_check_xml_size           :2437-2442
//   _l10n_it_edi_upload_error_message :2445-2458
// and odoo-old/addons/l10n_it_edi/models/account_move_send.py
//   _is_it_edi_applicable            :11-17
//   _display_attachments_widget      :25-27
//   _l10n_it_edi_needs_xml           :29-36

/** The move's SDI state, false when unset. */
export type ItEdiState = string | false;

/** _compute_l10n_it_edi_button_label (:206-214): demo, test or plain send. */
export function ediButtonLabel(
  countryCode: string | false | null,
  proxyMode: string | false | null,
): string {
  if (countryCode === 'IT' && (proxyMode === false || proxyMode === null || proxyMode === 'demo')) {
    return 'Send (Demo)';
  }
  if (countryCode === 'IT' && proxyMode === 'test') return 'Send (Test)';
  return 'Send';
}

/**
 * _check_l10n_it_invoice_cause (account_move.py:146-152): the payment reason
 * and notes are at most 600 characters.
 */
export function invoiceCauseError(cause: string | false | null): string | null {
  if (cause && cause.length > 600) {
    return `The Document Reason can contain up to 600 characters (currently ${cause.length})`;
  }
  return null;
}

export interface ItExportableMove {
  readonly state: string;
  readonly companyFiscalCountryCode: string | false | null;
  readonly journalType: string;
  readonly ediState: ItEdiState;
  readonly hasEdiAttachment?: boolean;
  readonly invoiceEdiFormat?: string | false | null;
}

/**
 * _l10n_it_edi_ready_for_xml_export (:497-504): posted, Italian fiscal
 * country, sale journal, and no SDI state yet or a rejected one.
 */
export function readyForXmlExport(move: ItExportableMove): boolean {
  return (
    move.state === 'posted' &&
    move.companyFiscalCountryCode === 'IT' &&
    move.journalType === 'sale' &&
    (move.ediState === false || move.ediState === 'rejected')
  );
}

/** _is_it_edi_applicable (account_move_send.py:10-17): ready and not rejected. */
export function isItEdiApplicable(move: ItExportableMove): boolean {
  return (
    move.companyFiscalCountryCode === 'IT' &&
    readyForXmlExport(move) &&
    move.ediState !== 'rejected'
  );
}

/**
 * _l10n_it_edi_needs_xml (account_move_send.py:33-38): the XML is needed
 * when sending to the SdI without an attachment, or when the invoice format
 * is Italian and the move is exportable.
 */
export function needsXml(
  move: ItExportableMove,
  moveData: {
    readonly extraEdis: readonly string[];
    readonly invoiceEdiFormat?: string | false | null;
  },
): boolean {
  return (
    (moveData.extraEdis.includes('it_edi_send') && !move.hasEdiAttachment) ||
    (moveData.invoiceEdiFormat === 'it_edi_xml' && readyForXmlExport(move))
  );
}

/**
 * _display_attachments_widget (account_move_send.py:27-29): true for the
 * Italian sending method, otherwise the base decision (`ediFormat` matches
 * the partner's format) is the caller's.
 */
export function displayAttachmentsWidget(
  ediFormat: string | false | null,
  sendingMethods: readonly string[],
  baseDecision: boolean,
): boolean {
  return sendingMethods.includes('it_edi_send') || baseDecision;
}

/**
 * _l10n_it_check_xml_size (:2437-2442): the FatturaPA attachments limit is
 * 5 MB of decoded content.
 */
export const MAX_FATTURAPA_XML_BYTES = 5_000_000;

export type ItXmlSizeCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'it_attachments_size'; readonly message: string };

export function checkXmlSize(decodedByteLength: number): ItXmlSizeCheck {
  if (decodedByteLength > MAX_FATTURAPA_XML_BYTES) {
    return {
      ok: false,
      code: 'it_attachments_size',
      message: 'Attachments exceed the 5mb limit. Please resize or remove some attachments.',
    };
  }
  return { ok: true };
}

const UPLOAD_ERRORS: Readonly<Record<string, string>> = {
  EI01: 'Attached file is empty',
  EI02: 'Service momentarily unavailable',
  EI03: 'Unauthorized user',
  OOGE: 'Error sending file from the Proxy Server to SdI',
  OOSE: 'Error signing the XML',
  OOCE: 'Proxy Server configuration error',
};

/** _l10n_it_edi_upload_error_message (:2445-2458): the SdI code, then its description. */
export function uploadErrorMessage(
  errorCode: string | false | null,
  errorDescription?: string | null,
): string {
  let message = (errorCode && UPLOAD_ERRORS[errorCode]) || 'Unknown error';
  if (errorDescription) message = `${message}: ${errorDescription}`;
  return message;
}

export interface ItSimplifiedMove {
  readonly amountTotal: number;
  readonly companyTaxSystem?: string | false | null;
  readonly isSelfInvoice: boolean;
}

/**
 * _l10n_it_edi_is_simplified_checks (:1064-1085): a simplified invoice over
 * 400 euro (unless the forfettario regime) or a self invoice is refused.
 */
export function simplifiedChecks(
  moves: readonly ItSimplifiedMove[],
): Record<string, { message: string; level: string; records: readonly number[] }> {
  const errors: Record<string, { message: string; level: string; records: readonly number[] }> = {};
  const wrongAmount = moves
    .map((move, index) => (move.companyTaxSystem !== 'RF19' && move.amountTotal > 400 ? index : -1))
    .filter((index) => index >= 0);
  if (wrongAmount.length) {
    errors.l10n_it_edi_move_simplified_amount = {
      message:
        'Simplified Invoices (TD07, TD08, TD09) can only be issued for a total amount of up to 400€.' +
        ' Please issue an ordinary invoice instead.',
      level: 'warning',
      records: wrongAmount,
    };
  }
  const selfInvoices = moves
    .map((move, index) => (move.isSelfInvoice ? index : -1))
    .filter((index) => index >= 0);
  if (selfInvoices.length) {
    errors.l10n_it_edi_move_simplified_self_invoice = {
      message:
        'Simplified Invoices (TD07, TD08, TD09) cannot be used for self-invoices.' +
        ' Please issue an ordinary invoice instead.',
      level: 'warning',
      records: selfInvoices,
    };
  }
  return errors;
}

/**
 * _l10n_it_edi_is_simplified (:1040-1062): no simplified checks fail and the
 * partner only misses its address (not the country, nor the simplified
 * restriction keys).
 */
export function isSimplifiedInvoice(input: {
  readonly simplifiedChecksEmpty: boolean;
  readonly partnerCheckKeys: readonly string[];
}): boolean {
  const keys = new Set(input.partnerCheckKeys);
  return (
    input.simplifiedChecksEmpty &&
    keys.size === 1 &&
    keys.has('l10n_it_edi_partner_address_missing')
  );
}

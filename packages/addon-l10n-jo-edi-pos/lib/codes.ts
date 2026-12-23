// Pure port of the POS-order decisions of the Jordan POS e-invoicing addon.
// Source: odoo-old/addons/l10n_jo_edi_pos/models (Odoo 20 @ 67611077d3ee):
//   account_move.py:7-11, pos_payment_method.py:14-17, res_company.py:11-16,
//   pos_order.py:39-224 and pos_edi_ubl_21_jo.py:164-165.
//
// Recordsets, ORM computes, searches and HTTP stay with the caller: these
// functions decide a value, a state transition or the payload Odoo would build.

import type { JoPosPaymentType, JoPosState } from './types';

/**
 * _compute_l10n_jo_edi_is_needed (account_move.py:7-11): moves linked to POS
 * orders are synchronized through the POS order, so they never need the EDI
 * themselves.
 */
export function joPosIsEdiNeeded(isNeeded: boolean, hasPosOrders: boolean): boolean {
  return isNeeded && !hasPosOrders;
}

/**
 * _load_pos_data_fields (res_company.py:11-16): the POS data of a Jordan
 * company also loads the JoFotara switch. The list is appended to, in place.
 */
export function joPosLoadedFields(
  fields: readonly string[],
  fiscalCountryCode: string | null,
): string[] {
  return fiscalCountryCode === 'JO' ? [...fields, 'l10n_jo_edi_pos_enabled'] : [...fields];
}

/** _compute_l10n_jo_edi_pos_is_cash (pos_payment_method.py:14-17): a cash journal means cash. */
export function joPosIsCashFromJournal(journalType: string | null): boolean {
  return journalType === 'cash';
}

/**
 * _compute_l10n_jo_edi_pos_uuid (pos_order.py:39-43): a Jordan order without a
 * UUID gets a generated one; every other order keeps its value. The default
 * generator is Odoo's uuid.uuid4 (crypto.randomUUID).
 */
export function joPosUuid(input: {
  readonly countryCode: string | null;
  readonly current: string | null;
  readonly generate?: () => string;
}): string | null {
  if (input.countryCode === 'JO' && !input.current) {
    return (input.generate ?? (() => globalThis.crypto.randomUUID()))();
  }
  return input.current;
}

/** _onchange_l10n_jo_edi_pos_state (pos_order.py:45-47): changing the state clears the QR. */
export function joPosQrOnStateChange(): null {
  return null;
}

/** _get_order_scope_code (pos_order.py:49-50): POS orders always use scope 0. */
export function joPosScopeCode(): '0' {
  return '0';
}

/**
 * _l10n_jo_edi_pos_get_payment_type (pos_order.py:52-58): the distinct
 * JoFotara Cash flags of the order's payment methods. One value decides cash
 * or receivable; mixed or missing payments return null.
 */
export function joPosPaymentType(isCashValues: readonly boolean[]): JoPosPaymentType | null {
  const distinct = [...new Set(isCashValues)];
  if (distinct.length !== 1) {
    return null;
  }
  return distinct[0] ? 'cash' : 'receivable';
}

/** _get_order_payment_method_code (pos_order.py:60-61): cash is 1, everything else 2. */
export function joPosPaymentMethodCode(paymentType: JoPosPaymentType | null): '1' | '2' {
  return paymentType === 'cash' ? '1' : '2';
}

/** _get_order_tax_payer_type_code (pos_order.py:63-68): unset falls back to income (1). */
export function joPosTaxPayerTypeCode(taxPayerType: string | null): '1' | '2' | '3' {
  if (taxPayerType === 'sales') {
    return '2';
  }
  if (taxPayerType === 'special') {
    return '3';
  }
  return '1';
}

/**
 * _get_payment_method_code (pos_edi_ubl_21_jo.py:164-165): scope, payment
 * method and taxpayer type, three single digits (for example '011' for a cash
 * order of an income taxpayer).
 */
export function joPosInvoiceTypeCodeName(input: {
  readonly paymentType: JoPosPaymentType | null;
  readonly taxPayerType: string | null;
}): string {
  return (
    joPosScopeCode() +
    joPosPaymentMethodCode(input.paymentType) +
    joPosTaxPayerTypeCode(input.taxPayerType)
  );
}

/** action_pos_order_paid (pos_order.py:141-149): paid Jordan orders of an enabled company are sent. */
export function joPosShouldSendOnPaid(countryCode: string | null, ediEnabled: boolean): boolean {
  return countryCode === 'JO' && ediEnabled;
}

/**
 * _compute_l10n_jo_edi_pos_computed_xml (pos_order.py:165-172): only a Jordan
 * order with an error keeps its computed XML, so a failed order can still be
 * downloaded.
 */
export function joPosShouldComputeXml(countryCode: string | null, hasError: boolean): boolean {
  return countryCode === 'JO' && hasError;
}

/** _l10n_jo_edi_pos_get_xml_attachment_name (pos_order.py:88-89): slashes become underscores. */
export function joPosXmlAttachmentName(orderName: string): string {
  return `${orderName.replaceAll('/', '_')}_edi.xml`;
}

/**
 * download_l10n_jo_edi_pos_computed_xml (pos_order.py:174-185): the
 * /web/content URL of the computed XML binary field.
 */
export function joPosComputedXmlUrl(input: {
  readonly id: number;
  readonly filename: string;
}): string {
  const params = new URLSearchParams({
    model: 'pos.order',
    id: String(input.id),
    field: 'l10n_jo_edi_pos_computed_xml',
    filename: input.filename,
    mimetype: 'application/xml',
    download: 'true',
  });
  return `/web/content/?${params.toString()}`;
}

/** The ValidationError guard of download_l10n_jo_edi_pos_computed_xml (pos_order.py:175-176). */
export function joPosDownloadGuard(errorMessages: readonly string[]): string | null {
  if (!errorMessages.length) {
    return null;
  }
  return (
    'The following errors have to be fixed in order to create an XML:\n' + errorMessages.join('\n')
  );
}

/** _is_single_jo_order (pos_order.py:187-188): exactly one order, from Jordan. */
export function joPosIsSingleOrder(count: number, countryCode: string | null): boolean {
  return count === 1 && countryCode === 'JO';
}

export interface JoPosInvoiceValsInput {
  readonly baseVals: Readonly<Record<string, unknown>>;
  readonly isSingleJoOrder: boolean;
  readonly returnReason: string | null;
  readonly uuid: string | null;
  readonly state: JoPosState | null;
  readonly error: string | null;
  /** The first account.payment.method.line id; the search is the caller's. */
  readonly paymentMethodLineId: number | null;
}

/**
 * _prepare_invoice_vals (pos_order.py:190-203): for a single Jordan order the
 * POS values are copied onto the invoice; POS invoices are always of type
 * local and prefer the first payment method line.
 */
export function joPosInvoiceVals(input: JoPosInvoiceValsInput): Record<string, unknown> {
  if (!input.isSingleJoOrder) {
    return { ...input.baseVals };
  }
  return {
    ...input.baseVals,
    ref: input.returnReason,
    l10n_jo_edi_uuid: input.uuid,
    l10n_jo_edi_state: input.state,
    l10n_jo_edi_error: input.error,
    l10n_jo_edi_invoice_type: 'local',
    preferred_payment_method_line_id: input.paymentMethodLineId,
  };
}

/**
 * _link_xml_and_qr_to_invoice (pos_order.py:210-224): only a single Jordan
 * order with an invoice copies its XML attachment and QR onto it.
 */
export function joPosInvoiceLinkDecision(input: {
  readonly isSingleJoOrder: boolean;
  readonly hasInvoice: boolean;
  readonly hasXmlAttachment: boolean;
  readonly hasQr: boolean;
}): { readonly createXmlAttachment: boolean; readonly linkQr: boolean } {
  const inScope = input.isSingleJoOrder && input.hasInvoice;
  return {
    createXmlAttachment: inScope && input.hasXmlAttachment,
    linkQr: inScope && input.hasQr,
  };
}

/** Python str() of a JSON value, as _submit_to_jofotara builds the QR text (pos_order.py:78). */
function pyStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

export type JoPosSubmissionResult = { readonly error: string } | { readonly qr: string };

/**
 * _submit_to_jofotara response handling (pos_order.py:76-78): a response with
 * only an error is a failure; otherwise the EINV_QR value (default '') becomes
 * the order QR. The HTTP call and the attachment creation stay out.
 */
export function joPosSubmissionResult(
  response: Readonly<Record<string, unknown>>,
): JoPosSubmissionResult {
  if ('error' in response && Object.keys(response).length === 1) {
    return { error: pyStr(response.error) };
  }
  return { qr: 'EINV_QR' in response ? pyStr(response.EINV_QR) : '' };
}

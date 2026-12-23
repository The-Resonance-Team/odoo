// Pure ports of the account.move compute and write decisions of Odoo 20
// l10n_rs_edi.
// Source: odoo-old/addons/l10n_rs_edi/models/account_move.py
//   _compute_show_delivery_date                :75-81
//   _compute_l10n_rs_edi_is_eligible           :83-87
//   _compute_l10n_rs_tax_date_obligations_code :89-93
//   _compute_show_reset_to_draft_button        :95-101
//   _compute_l10n_rs_edi_uuid                 :103-107
//   button_draft                              :109-115
//   _l10n_rs_edi_get_attachment_values         :164-176
//   _l10n_rs_edi_get_xml_attachment_name       :178-179
// and odoo-old/addons/account/models/account_move.py is_sale_document :7400-7401.
//
// Fields, ORM writes and the HTTP client stay with the ORM; these functions
// decide the values.

/** l10n_rs_edi_state selection values; unset is false in Odoo, null here. */
export type RsEdiState = 'sent' | 'sending_failed' | null | undefined;

/** is_sale_document() without receipts (account_move.py:7394-7401). */
export function isSaleDocument(moveType: string): boolean {
  return moveType === 'out_invoice' || moveType === 'out_refund';
}

/**
 * _compute_l10n_rs_edi_is_eligible (account_move.py:83-87): a Serbian sale
 * document whose e-invoice state is unset or failed.
 */
export function computeRsEdiIsEligible(input: {
  readonly countryCode?: string | null;
  readonly moveType: string;
  readonly state?: RsEdiState;
}): boolean {
  return (
    input.countryCode === 'RS' &&
    isSaleDocument(input.moveType) &&
    (!input.state || input.state === 'sending_failed')
  );
}

/**
 * _compute_l10n_rs_tax_date_obligations_code (account_move.py:89-93): a
 * Serbian move gets '35' (By Delivery Date); any other country leaves the
 * current value untouched, returned as undefined.
 */
export function computeRsTaxDateObligationsCode(
  countryCode: string | null | undefined,
): '35' | undefined {
  return countryCode === 'RS' ? '35' : undefined;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:95-101): the button is
 * hidden once the e-invoice was sent.
 */
export function computeShowResetToDraftButton(show: boolean, state: RsEdiState): boolean {
  return show && state === 'sent' ? false : show;
}

/**
 * _compute_l10n_rs_edi_uuid (account_move.py:103-107): an eligible move
 * without a request id needs one. Generating uuid4 stays with the caller.
 */
export function needsRsEdiUuid(eligible: boolean, uuid: string | null | undefined): boolean {
  return eligible && !uuid;
}

/** _compute_show_delivery_date (account_move.py:75-81): eligible moves show it. */
export function computeShowDeliveryDate(show: boolean, eligible: boolean): boolean {
  return show || eligible;
}

/** button_draft (account_move.py:109-115): the e-invoice state is cleared on reset. */
export function rsEdiDraftResetValues(): {
  readonly l10n_rs_edi_error: false;
  readonly l10n_rs_edi_state: false;
} {
  return { l10n_rs_edi_error: false, l10n_rs_edi_state: false };
}

/** _l10n_rs_edi_get_xml_attachment_name (account_move.py:178-179). */
export function rsEdiXmlAttachmentName(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_edi.xml`;
}

export interface RsEdiAttachmentValuesInput {
  readonly invoiceName: string;
  readonly moveType: string;
  readonly companyId: number;
  readonly moveId: number;
  readonly resModel: string;
  readonly xml: string | Uint8Array;
}

export interface RsEdiAttachmentValues {
  readonly name: string;
  readonly mimetype: 'application/xml';
  readonly description: string;
  readonly company_id: number;
  readonly res_id: number;
  readonly res_model: string;
  readonly res_field: 'l10n_rs_edi_attachment_file';
  readonly raw: string | Uint8Array;
  readonly type: 'binary';
}

/**
 * _l10n_rs_edi_get_attachment_values (account_move.py:164-176): the
 * ir.attachment values for the exported XML. The description is the English
 * source text `RS E-Invoice: <move_type>`; callers translate it.
 */
export function rsEdiAttachmentValues(input: RsEdiAttachmentValuesInput): RsEdiAttachmentValues {
  return {
    name: rsEdiXmlAttachmentName(input.invoiceName),
    mimetype: 'application/xml',
    description: `RS E-Invoice: ${input.moveType}`,
    company_id: input.companyId,
    res_id: input.moveId,
    res_model: input.resModel,
    res_field: 'l10n_rs_edi_attachment_file',
    raw: input.xml,
    type: 'binary',
  };
}

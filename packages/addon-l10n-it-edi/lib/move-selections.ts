// FatturaPA selections computed from move lines and journals.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _compute_l10n_it_document_type          :171-178
//   _compute_l10n_it_available_document_type_ids :180-192
//   _compute_l10n_it_edi_is_self_invoice    :216-235
//   _l10n_it_edi_services_or_goods          :1006-1023
//   _l10n_it_edi_goods_in_italy             :1025-1038
//   _l10n_it_edi_is_professional_fees       :1087-1101
//   _get_invoice_legal_documents            :461-471
//   action_invoice_download_fatturapa      :484-495
// and odoo-old/addons/l10n_it_edi/models/account_journal.py
//   _compute_show_fetch_in_einvoices_button :8-21
//   _compute_show_refresh_out_einvoices_status_button :23-35
// and odoo-old/addons/l10n_it_edi/models/res_partner.py:233-239
//   (_get_suggested_invoice_edi_format).

/** One invoice line reduced to what the selections read. */
export interface ItSelectionLine {
  readonly displayType?: string | false | null;
  readonly taxScopes?: readonly string[];
  readonly productType?: string | false | null;
  readonly accountTagIds?: readonly number[];
}

const NON_LINE_TYPES = ['line_section', 'line_subsection', 'line_note'];

/**
 * _l10n_it_edi_services_or_goods (:1006-1023): a tax scope wins over the
 * product type; a mixed invoice is 'both'; no line gives [].
 */
export function servicesOrGoods(lines: readonly ItSelectionLine[]): string | [] {
  const scopes: string[] = [];
  for (const line of lines) {
    if (NON_LINE_TYPES.includes(line.displayType || '')) continue;
    if (line.taxScopes?.length) {
      scopes.push(...line.taxScopes);
    } else {
      scopes.push(line.productType === 'service' ? 'service' : 'consu');
    }
  }
  const unique = new Set(scopes);
  // Python: set(scopes) == {'consu', 'service'}.
  if (unique.size === 2 && unique.has('consu') && unique.has('service')) return 'both';
  // Python: scopes and scopes.pop().
  return scopes.length ? scopes[scopes.length - 1] : [];
}

/**
 * _l10n_it_edi_goods_in_italy (:1025-1038): the invoice tags intersect the
 * VJ3 report line tags. The report lookup is the caller's.
 */
export function goodsInItaly(
  invoiceTagNames: ReadonlySet<string>,
  vj3TagNames: ReadonlySet<string>,
): boolean {
  return [...invoiceTagNames].some((tag) => vj3TagNames.has(tag));
}

/** _l10n_it_edi_is_professional_fees (:1087-1101): a line account carries the professional fee tag. */
export function isProfessionalFees(
  lines: readonly ItSelectionLine[],
  professionalFeeTagId: number | false | null,
): boolean {
  if (!professionalFeeTagId) return false;
  return lines.some(
    (line) =>
      !NON_LINE_TYPES.includes(line.displayType || '') &&
      (line.accountTagIds || []).includes(professionalFeeTagId),
  );
}

/**
 * _compute_l10n_it_edi_is_self_invoice (:216-235): for purchases, a line
 * tax tag intersects the VJ report line tags (reverse charge); other moves
 * are never self invoices.
 */
export function isSelfInvoice(input: {
  readonly isPurchaseDocument: boolean;
  readonly invoiceLineTagIds: readonly number[];
  readonly vjLineTagIds: readonly number[];
}): boolean {
  if (!input.isPurchaseDocument) return false;
  return input.invoiceLineTagIds.some((id) => input.vjLineTagIds.includes(id));
}

/**
 * _compute_l10n_it_document_type (:171-178): only Italian moves, without a
 * document type, in the posted state get one, from their computed TDxx code.
 */
export function documentTypeToAssign(input: {
  readonly countryCode: string | false | null;
  readonly hasDocumentType: boolean;
  readonly state: string;
  readonly code: string | false;
}): string | null {
  if (input.countryCode !== 'IT' || input.hasDocumentType || input.state !== 'posted') return null;
  return input.code || null;
}

/**
 * _compute_l10n_it_available_document_type_ids (:180-192): a debit note is a
 * sale or purchase debit note, otherwise the move type filters the document
 * types; none matching keeps them all.
 */
export function availableDocumentTypeCodes(input: {
  readonly moveType: string;
  readonly isDebitNote: boolean;
  readonly isSaleDocument: boolean;
  readonly documentTypes: readonly {
    readonly code: string;
    readonly moveTypes?: readonly string[] | null;
  }[];
}): string[] {
  const moveType = input.isDebitNote
    ? input.isSaleDocument
      ? 'sale_debit_note'
      : 'purchase_debit_note'
    : input.moveType;
  const available = input.documentTypes
    .filter((documentType) => (documentType.moveTypes || []).includes(moveType))
    .map((documentType) => documentType.code);
  return available.length
    ? available
    : input.documentTypes.map((documentType) => documentType.code);
}

/** _get_suggested_invoice_edi_format (res_partner.py:233-239): Italy wins. */
export function suggestedInvoiceEdiFormat(
  countryCode: string | false | null,
  baseFormat: string | false,
): string | false {
  return countryCode === 'IT' ? 'it_edi_xml' : baseFormat;
}

/** account_journal.py:8-21: the fetch button shows on the Italian purchase journal outside demo mode. */
export function showFetchInEInvoicesButton(input: {
  readonly isDefaultItalianPurchaseJournal: boolean;
  readonly hasProxyUser: boolean;
  readonly proxyMode: string | false | null;
}): boolean {
  return input.isDefaultItalianPurchaseJournal && input.hasProxyUser && input.proxyMode !== 'demo';
}

/** account_journal.py:23-35: the refresh button shows on sale journals outside demo mode. */
export function showRefreshOutEInvoicesButton(input: {
  readonly journalType: string;
  readonly hasProxyUser: boolean;
  readonly proxyMode: string | false | null;
}): boolean {
  return input.journalType === 'sale' && input.hasProxyUser && input.proxyMode !== 'demo';
}

/**
 * _get_invoice_legal_documents (:461-471): a FatturaPA document is the stored
 * XML attachment; other file types are the base method's (the caller's).
 */
export function invoiceLegalDocument(input: {
  readonly filetype: string;
  readonly hasAttachment: boolean;
  readonly attachmentName?: string | false | null;
  readonly attachmentContent?: Uint8Array | null;
}):
  | { readonly filename: string; readonly filetype: 'xml'; readonly content: Uint8Array | null }[]
  | null {
  if (input.filetype === 'fatturapa' && input.hasAttachment && input.attachmentName) {
    return [
      { filename: input.attachmentName, filetype: 'xml', content: input.attachmentContent ?? null },
    ];
  }
  return null;
}

/**
 * action_invoice_download_fatturapa (:484-495): the download URL, or false
 * when no invoice has a FatturaPA attachment.
 */
export function downloadFatturapaUrl(invoiceIdsWithAttachment: readonly number[]): string | false {
  if (!invoiceIdsWithAttachment.length) return false;
  return `/account/download_invoice_documents/${invoiceIdsWithAttachment.join(',')}/fatturapa`;
}

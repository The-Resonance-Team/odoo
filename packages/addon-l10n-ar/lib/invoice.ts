/**
 * Invoice decisions of l10n_ar (models/account_move.py).
 *
 * The ORM computes and constraints are reduced to their pure decision: the
 * caller supplies the record values (document type, product types, tax
 * groups) and gets Odoo's result or message. The amount mapping lives in
 * ./amounts because it consumes aggregated tax details.
 */

/** One value of the AFIP concept selection. */
export interface AfipInvoiceConcept {
  readonly value: string;
  readonly label: string;
}

/** _get_afip_invoice_concepts (models/account_move.py:78-82). */
export const AFIP_INVOICE_CONCEPTS: readonly AfipInvoiceConcept[] = [
  { value: '1', label: 'Products / Definitive export of goods' },
  { value: '2', label: 'Services' },
  { value: '3', label: 'Products and Services' },
  { value: '4', label: '4-Other (export)' },
];

/**
 * _get_concept (models/account_move.py:91-113): the concept suggested by the
 * product types on the invoice. Export invoices can mix products and
 * services, and a Zona Franca partner on an export invoice is "Other (4)".
 */
export function afipConcept(input: {
  readonly productTypes: readonly string[];
  readonly expoInvoice: boolean;
  readonly zonaFranca: boolean;
}): string {
  const productTypes = new Set(input.productTypes);
  const consumable = new Set(['consu']);
  const service = new Set(['service']);
  if (input.expoInvoice && input.zonaFranca) return '4';
  if (setsEqual(productTypes, service)) return '2';
  if (
    difference(productTypes, consumable).size > 0 &&
    difference(productTypes, service).size > 0 &&
    !input.expoInvoice
  ) {
    return '3';
  }
  return '1';
}

function setsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const value of a) if (!b.has(value)) return false;
  return true;
}

function difference(a: ReadonlySet<string>, b: ReadonlySet<string>): Set<string> {
  const result = new Set<string>();
  for (const value of a) if (!b.has(value)) result.add(value);
  return result;
}

const pad = (value: number): string => String(value).padStart(2, '0');

function isoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function parseIsoDate(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * _set_afip_service_dates (models/account_move.py:157-162): for service
 * concepts the period defaults to the invoice month (first day to last day),
 * keeping any value already set. Other invoices are left unchanged.
 */
export function afipServiceDates(input: {
  readonly invoiceDate: string | null | undefined;
  readonly concept: string | null | undefined;
  readonly serviceStart?: string | null;
  readonly serviceEnd?: string | null;
}): { start: string | null; end: string | null } {
  const unchanged = { start: input.serviceStart ?? null, end: input.serviceEnd ?? null };
  if (!input.invoiceDate || !['2', '3', '4'].includes(input.concept ?? '')) return unchanged;
  const date = parseIsoDate(input.invoiceDate);
  const firstDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
  return {
    start: input.serviceStart ?? isoDate(firstDay),
    end: input.serviceEnd ?? isoDate(lastDay),
  };
}

export interface ArInvoiceTaxLine {
  readonly name: string;
  /** The ARCA VAT code of each tax group on the line; null/undefined for non-VAT groups. */
  readonly vatTaxGroupAfipCodes: readonly (string | null | undefined)[];
}

/**
 * _check_argentinean_invoice_taxes (models/account_move.py:139-155): a VAT
 * company needs exactly one VAT tax per line, and a document whose
 * `purchase_aliquots` is "zero" only accepts VAT Not Applicable ('0').
 * Returns Odoo's first error message, or null.
 */
export function firstArgentineanInvoiceTaxError(input: {
  readonly companyRequiresVat: boolean;
  readonly moveType: string;
  readonly invoiceId?: number | string;
  readonly purchaseAliquots?: string | null;
  readonly lines: readonly ArInvoiceTaxLine[];
}): string | null {
  if (!input.companyRequiresVat) return null;
  const purchaseAliquots =
    ['in_invoice', 'in_refund'].includes(input.moveType) && input.purchaseAliquots === 'zero'
      ? 'zero'
      : 'not_zero';
  for (const line of input.lines) {
    const vatTaxes = line.vatTaxGroupAfipCodes.filter((code) => Boolean(code));
    if (vatTaxes.length !== 1) {
      return (
        'There should be a single tax from the “VAT“ tax group per line, but this is not the case ' +
        `for line “${line.name}”. Please add a tax to this line or check the tax configuration's ` +
        'advanced options for the corresponding field “Tax Group”.'
      );
    }
    const code = vatTaxes[0];
    if (purchaseAliquots === 'zero' && code !== '0') {
      return `On invoice id “${input.invoiceId}” you must use VAT Not Applicable on every line.`;
    }
    if (purchaseAliquots === 'not_zero' && code === '0') {
      return `On invoice id “${input.invoiceId}” you must use a VAT tax that is not VAT Not Applicable`;
    }
  }
  return null;
}

/**
 * _check_moves_use_documents (models/account_move.py:53-58): a journal that
 * uses documents only accepts invoices. Returns Odoo's message or null.
 */
export function movesUseDocumentsError(input: {
  readonly fiscalCountryCode: string | null | undefined;
  readonly journalType: string;
  readonly useDocuments: boolean;
  readonly isInvoice: boolean;
}): string | null {
  if (input.fiscalCountryCode !== 'AR') return null;
  if (!['sale', 'purchase'].includes(input.journalType) || !input.useDocuments || input.isInvoice) {
    return null;
  }
  return "The selected Journal can't be used in this transaction, please select one that doesn't use documents as these are just for Invoices.";
}

/**
 * _onchange_afip_responsibility (models/account_move.py:171-178): warn when an
 * invoice with documents is made for a partner without ARCA responsibility.
 */
export function missingPartnerResponsibilityWarning(input: {
  readonly fiscalCountryCode: string | null | undefined;
  readonly useDocuments: boolean;
  readonly partnerName: string | null;
  readonly hasResponsibility: boolean;
}): { title: string; message: string } | null {
  if (
    input.fiscalCountryCode !== 'AR' ||
    !input.useDocuments ||
    !input.partnerName ||
    input.hasResponsibility
  ) {
    return null;
  }
  return {
    title: 'Missing Partner Configuration',
    message: `Please configure the ARCA Responsibility for "${input.partnerName}" in order to continue`,
  };
}

/**
 * _compute_l10n_latam_document_type (models/account_move.py:207-220): a draft
 * foreign vendor bill is forced to the "Foreign invoices and receipts"
 * document type when the partner is a foreign supplier (code 8).
 */
export function foreignVendorDocumentType(input: {
  readonly fiscalCountryCode: string | null | undefined;
  readonly state: string;
  readonly moveType: string;
  readonly hasDocumentType: boolean;
  readonly partnerResponsibilityCode: string | null | undefined;
}): boolean {
  return (
    input.fiscalCountryCode === 'AR' &&
    input.state === 'draft' &&
    ['in_invoice', 'in_refund'].includes(input.moveType) &&
    input.hasDocumentType &&
    input.partnerResponsibilityCode === '8'
  );
}

/** _get_name_invoice_report (models/account_move.py:456-460). */
export function invoiceReportName(input: {
  readonly useDocuments: boolean;
  readonly fiscalCountryCode: string | null | undefined;
}): string | null {
  if (input.useDocuments && input.fiscalCountryCode === 'AR')
    return 'l10n_ar.report_invoice_document';
  return null; // The base module owns the fallback.
}

/**
 * _get_alerts (models/account_move.py:269-282): the pre-printed POS journal
 * warning. Returns null when the journal is not a pre-printed POS.
 */
export function preprintedJournalAlert(input: {
  readonly isArPos: boolean;
  readonly posSystem: string | null | undefined;
}): { key: string; level: 'warning'; message: string } | null {
  if (!input.isArPos || input.posSystem !== 'II_IM') return null;
  return {
    key: 'l10n_ar_apos_sys_preprinted_warning',
    level: 'warning',
    message:
      'Headers and footers are omitted from the printed PDF for Pre-Printed Journals. ' +
      'If you need them included on the PDF, please select an Online (not sent to ARCA) ' +
      'or Electronic Invoice (sent to ARCA) journal instead.',
  };
}

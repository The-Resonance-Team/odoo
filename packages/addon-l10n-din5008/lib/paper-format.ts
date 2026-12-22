// Pure port of the DIN 5008 paper formats and the PDF-export paperformat
// switch.
//
// Source: odoo-old/addons/l10n_din5008/report/din5008_report.xml:5-32 and
// odoo-old/addons/l10n_din5008/models/ir_actions_report.py:7-12 (Odoo 20).
// report.paperformat records, the ORM search and the ir.actions.report record
// stay in the caller: these functions decide which format a report uses.

/** A `report.paperformat` record identified by its Odoo xmlid. */
export interface PaperformatRef {
  readonly xmlId: string;
  readonly name: string;
}

/** The DIN 5008 A4 formats, with the exact field values of the Odoo data. */
export interface Din5008Paperformat extends PaperformatRef {
  readonly isDefault: boolean;
  readonly format: 'A4';
  readonly orientation: 'Portrait';
  readonly marginTop: number;
  readonly marginBottom: number;
  readonly marginLeft: number;
  readonly marginRight: number;
  readonly dpi: number;
  readonly headerLine: boolean;
  readonly headerSpacing: number;
}

/**
 * `paperformat_euro_din_a` (din5008_report.xml:6-18): DIN 5008 type A, with a
 * 27 mm top margin and header spacing.
 */
export const DIN5008_PAPERFORMAT_TYPE_A: Din5008Paperformat = {
  xmlId: 'l10n_din5008.paperformat_euro_din_a',
  name: 'European A4 for DIN5008 Type A',
  isDefault: false,
  format: 'A4',
  orientation: 'Portrait',
  marginTop: 27,
  marginBottom: 40,
  marginLeft: 20,
  marginRight: 10,
  dpi: 70,
  headerLine: false,
  headerSpacing: 27,
};

/**
 * `paperformat_euro_din` (din5008_report.xml:20-32): DIN 5008 type B, with a
 * 45 mm top margin and header spacing.
 */
export const DIN5008_PAPERFORMAT_TYPE_B: Din5008Paperformat = {
  xmlId: 'l10n_din5008.paperformat_euro_din',
  name: 'European A4 for DIN5008 Type B',
  isDefault: false,
  format: 'A4',
  orientation: 'Portrait',
  marginTop: 45,
  marginBottom: 40,
  marginLeft: 20,
  marginRight: 10,
  dpi: 70,
  headerLine: false,
  headerSpacing: 45,
};

/** Both DIN 5008 formats, in Odoo data order. */
export const DIN5008_PAPERFORMATS: readonly Din5008Paperformat[] = [
  DIN5008_PAPERFORMAT_TYPE_A,
  DIN5008_PAPERFORMAT_TYPE_B,
];

/** The European A4 format the PDF export falls back to (`base.paperformat_euro`). */
export const BASE_PAPERFORMAT_EURO_XMLID = 'base.paperformat_euro';

/**
 * The `name ilike '%din5008%'` half of the search (ir_actions_report.py:9): a
 * case-insensitive substring match.
 */
export function matchesDin5008PaperformatName(name: string | null | undefined): boolean {
  return (name ?? '').toLowerCase().includes('din5008');
}

/**
 * Record identity of `paper_format in din5008_formats`
 * (ir_actions_report.py:10) and of `company.paperformat_id in [ref A, ref B]`
 * (din5008_report.xml:37-38). Odoo compares database ids; the xmlid is the
 * stable equivalent in this port.
 */
export function isDin5008Paperformat(
  paperformat: PaperformatRef | null | undefined,
  din5008Paperformats: readonly PaperformatRef[] = DIN5008_PAPERFORMATS,
): boolean {
  return (
    paperformat != null &&
    din5008Paperformats.some((candidate) => candidate.xmlId === paperformat.xmlId)
  );
}

/**
 * Whether a PDF report renders the `din_page_pdf` class
 * (din5008_report.xml:37-40): the company format is one of the two DIN 5008
 * formats and the report type is pdf.
 */
export function isDin5008PdfLayout(input: {
  readonly paperformat?: PaperformatRef | null;
  readonly reportType?: string | null;
}): boolean {
  return input.reportType === 'pdf' && isDin5008Paperformat(input.paperformat);
}

export interface PaperformatSelectionInput {
  /** `super().get_paperformat()`. */
  readonly paperformat: PaperformatRef;
  /** `env.ref('base.paperformat_euro')`. */
  readonly euroPaperformat: PaperformatRef;
  /** `report.paperformat.search([('name', 'ilike', '%din5008%')])`. */
  readonly din5008Paperformats?: readonly PaperformatRef[];
  /** `env.context.get('account_report_pdf_export')`. */
  readonly accountReportPdfExport?: boolean;
}

/**
 * `get_paperformat` (ir_actions_report.py:7-12): when an accounting report is
 * exported to PDF and its format is a DIN 5008 one, use the plain European A4
 * format instead.
 */
export function selectPaperformat(input: PaperformatSelectionInput): PaperformatRef {
  if (
    input.accountReportPdfExport &&
    isDin5008Paperformat(input.paperformat, input.din5008Paperformats)
  ) {
    return input.euroPaperformat;
  }
  return input.paperformat;
}

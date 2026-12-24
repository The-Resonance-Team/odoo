// Pure ports of the stock_delivery ir.actions.report extensions.
// Source: odoo-old/addons/stock_delivery/models/ir_actions_report.py (pinned
// 67611077d3ee), lines cited per function.
// The attachments, their binary data, the printers and the report rendering
// stay with the caller.

export const SHIPPING_LABELS_REPORT = 'stock_delivery.report_shipping_labels';
export const SHIPPING_DOCS_REPORT = 'stock_delivery.report_shipping_docs';

/** The two reports that print carrier attachments from the chatter (:22). */
export function isShippingReport(reportName: string): boolean {
  return reportName === SHIPPING_LABELS_REPORT || reportName === SHIPPING_DOCS_REPORT;
}

export interface AttachmentDomainClause {
  readonly field: string;
  readonly operator: '=' | 'in' | 'ilike';
  readonly value: string | readonly bigint[];
}

/**
 * `get_reports_from_chatter` (:44-57): attachments of the pickings, narrowed to
 * names starting with Label for the shipping labels report and ShippingDoc for
 * the shipping documents report. The search order (id desc) is the caller's.
 */
export function buildChatterAttachmentDomain(
  reportName: string,
  docIds: readonly bigint[],
): AttachmentDomainClause[] {
  const domain: AttachmentDomainClause[] = [
    { field: 'res_model', operator: '=', value: 'stock.picking' },
    { field: 'res_id', operator: 'in', value: docIds },
  ];
  if (reportName === SHIPPING_LABELS_REPORT) {
    domain.push({ field: 'name', operator: 'ilike', value: 'Label%' });
  } else if (reportName === SHIPPING_DOCS_REPORT) {
    domain.push({ field: 'name', operator: 'ilike', value: 'ShippingDoc%' });
  }
  return domain;
}

export interface PrintJobPlan {
  readonly type: 'epos' | 'zpl';
  /** Index in the chatter attachment list. */
  readonly attachmentIndex: number;
}

/**
 * `get_print_jobs` (:16-42): only the shipping reports, only with a ZPL or
 * ePOS printer, and per attachment: images go to ePOS, .zpl names to ZPL.
 * Encoding the raw attachment is the caller's.
 */
export function planPrintJobs(input: {
  readonly reportName: string;
  /** The types of the report's existing printers. */
  readonly printerTypes: readonly string[];
  readonly attachments: readonly { readonly name: string }[];
}): PrintJobPlan[] {
  if (!isShippingReport(input.reportName)) return [];
  const useZpl = input.printerTypes.includes('zpl');
  const useEpos = input.printerTypes.includes('epos');
  if (!useZpl && !useEpos) return [];
  const jobs: PrintJobPlan[] = [];
  input.attachments.forEach((attachment, attachmentIndex) => {
    const name = attachment.name.toLowerCase();
    if ((name.endsWith('.jpeg') || name.endsWith('.jpg') || name.endsWith('.png')) && useEpos) {
      jobs.push({ type: 'epos', attachmentIndex });
    } else if (name.includes('.zpl') && useZpl) {
      jobs.push({ type: 'zpl', attachmentIndex });
    }
  });
  return jobs;
}

export type RenderQwebPdfPlan =
  | { readonly kind: 'super' }
  | {
      readonly kind: 'error';
      readonly code: 'noAttachments' | 'noPrinter' | 'notPdf';
    }
  | { readonly kind: 'download'; readonly attachmentIndex: 0 };

/**
 * `_render_qweb_pdf` (:59-85): for the shipping reports a PDF is only rendered
 * when a chatter attachment, a printer and a PDF attachment exist; otherwise
 * the user gets an error. Other reports keep the super rendering.
 */
export function planRenderQwebPdf(input: {
  readonly reportName: string;
  readonly attachmentCount: number;
  readonly printerCount: number;
  readonly firstAttachmentMimetype: string | null;
}): RenderQwebPdfPlan {
  if (!isShippingReport(input.reportName)) return { kind: 'super' };
  if (input.attachmentCount === 0) return { kind: 'error', code: 'noAttachments' };
  if (input.printerCount === 0) return { kind: 'error', code: 'noPrinter' };
  if (input.firstAttachmentMimetype !== 'application/pdf') {
    return { kind: 'error', code: 'notPdf' };
  }
  return { kind: 'download', attachmentIndex: 0 };
}

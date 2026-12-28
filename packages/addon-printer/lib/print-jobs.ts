// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   get_print_jobs :40-87

import { type PrinterType } from './printer';
import { thermalPrinterFormat } from './thermal';

/** A print job as returned by Odoo `get_print_jobs`. */
export type PrintJob = {
  type: PrinterType;
  /** Base64-encoded job payload. */
  report: string;
};

export type ReportPrintInput = {
  /** Odoo `ir.actions.report.report_type` (e.g. 'qweb-pdf', 'qweb-text'). */
  reportType: string;
  /** Odoo report technical name (e.g. `my_module.my_zpl_label`). */
  reportName: string;
  /** Printer types linked to the report. */
  printerTypes: readonly PrinterType[];
};

export function hasPrinterType(
  printerTypes: readonly PrinterType[],
  type: PrinterType,
): boolean {
  return printerTypes.includes(type);
}

/**
 * Odoo `get_print_jobs` ZPL branch predicate.
 *
 * A ZPL job is produced only for a `qweb-text` report whose technical name
 * contains `zpl` (case-insensitive) and that is linked to a ZPL printer.
 */
export function shouldProduceZplJob(input: ReportPrintInput): boolean {
  return (
    input.reportType === 'qweb-text' &&
    input.reportName.toLowerCase().includes('zpl') &&
    hasPrinterType(input.printerTypes, 'zpl')
  );
}

/**
 * Odoo `get_print_jobs` ePOS branch predicate.
 *
 * An ePOS job is produced only for a `qweb-pdf` report linked to an ePOS
 * printer.
 */
export function shouldProduceEposJob(input: ReportPrintInput): boolean {
  return input.reportType === 'qweb-pdf' && hasPrinterType(input.printerTypes, 'epos');
}

function toBase64(bytes: Uint8Array): string {
  // Buffer is available in Bun; keeps the port free of DOM btoa assumptions.
  return Buffer.from(bytes).toString('base64');
}

/** Build the Odoo ZPL job payload (base64 of the rendered report bytes). */
export function buildZplJob(renderedReport: Uint8Array): PrintJob {
  return { type: 'zpl', report: toBase64(renderedReport) };
}

/**
 * Build the Odoo ePOS job payload.
 *
 * The rendered image is converted through `thermalPrinterFormat` with
 * `rotateLandscape=false` (Odoo passes `rotate_landscape=False` for the
 * wkhtmltoimage output) and then base64-encoded.
 */
export function buildEposJob(renderedImage: Uint8Array): PrintJob {
  const formatted = thermalPrinterFormat(renderedImage, { rotateLandscape: false });
  return { type: 'epos', report: toBase64(formatted) };
}

/**
 * Pure decision for Odoo `get_print_jobs`.
 *
 * Rendering (qweb/wkhtmltoimage) is the caller's responsibility; this function
 * applies the same branch decisions and payload encoding. Provide
 * `renderedZplReport` for the ZPL branch and `renderedEposImage` for the
 * ePOS branch. A missing render produces no job for that branch, mirroring
 * Odoo's `if image:` guard on the ePOS path.
 */
export function decidePrintJobs(
  input: ReportPrintInput,
  renders: {
    renderedZplReport?: Uint8Array | null;
    renderedEposImage?: Uint8Array | null;
  } = {},
): PrintJob[] {
  const jobs: PrintJob[] = [];
  if (shouldProduceZplJob(input)) {
    if (renders.renderedZplReport) {
      jobs.push(buildZplJob(renders.renderedZplReport));
    }
  } else if (shouldProduceEposJob(input)) {
    if (renders.renderedEposImage) {
      jobs.push(buildEposJob(renders.renderedEposImage));
    }
  }
  return jobs;
}

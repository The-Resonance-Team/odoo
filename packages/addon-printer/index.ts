// Public entry point: pure ports of Odoo 20 printer addon behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM model
// wiring, DB storage, views, security, wkhtmltoimage/qweb rendering, browser
// JS action handlers and localStorage cache are not ported; docs/diff/printer.md
// maps every method to ported, unknown or out of scope.

export type { PrinterType, PrinterDisplayNameInput } from './lib/printer';
export {
  DEFAULT_PRINTER_TYPE,
  PRINTER_TYPES,
  PRINTER_TYPE_LABELS,
  computePrinterDisplayName,
} from './lib/printer';

export type { CachedPrinter, CachedPrinterSettings } from './lib/select-printers';
export { DEFAULT_DO_NOT_ASK_AGAIN, filterCachedPrinterIds } from './lib/select-printers';

export {
  EPOS_PAPER_WIDTH_CSS_PX,
  EPOS_PAPER_WIDTH_DOTS,
  buildEposEnvelope,
  computeEposZoom,
  prepareEposHtml,
} from './lib/epos';

export type { ThermalPrinterFormatOptions } from './lib/thermal';

export type { PrintJob, ReportPrintInput } from './lib/print-jobs';
export {
  buildEposJob,
  buildZplJob,
  decidePrintJobs,
  hasPrinterType,
  shouldProduceEposJob,
  shouldProduceZplJob,
} from './lib/print-jobs';

export { thermalPrinterFormat } from './lib/thermal.image';

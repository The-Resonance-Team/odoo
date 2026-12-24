// Public entry point: pure ports of Odoo 20 base_report_wkhtmltox behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// wkhtmltopdf/wkhtmltoimage binaries, lxml parsing, QWeb rendering, sessions,
// temporary files and the ORM are not ported; docs/diff/base_report_wkhtmltox.md
// maps every method to ported, gap or out of scope.

export type { HtmlElement, WkhtmlBodyPart, WkhtmlLayoutParts } from './lib/html';
export { extractWkhtmlLayoutParts, splitTable } from './lib/html';

export type { ImageEnginePlan, ImageEnginePlanInput } from './lib/image';
export {
  buildWkhtmltoimageArgs,
  checkWkhtmltoimageVersion,
  planImageEngineRun,
  WKHTMLTOIMAGE_MIN_VERSION,
  WKHTMLTOIMAGE_REQUIRED_MESSAGE,
  wkhtmltoimageErrorMessage,
} from './lib/image';

export type { BuildWkhtmltopdfArgsOptions, PaperformatValues } from './lib/pdf-args';
export { buildWkhtmltopdfArgs } from './lib/pdf-args';

export type { WkhtmltopdfOutcome, WkhtmltopdfResultInput } from './lib/process';
export { classifyWkhtmltopdfResult } from './lib/process';

export { compareVersions, parseVersion, versionAtLeast } from './lib/version';

export type { WkhtmlDetectionInput, WkhtmlInfo, WkhtmlState } from './lib/wkhtml';
export {
  DEFAULT_PRINT_DELAY,
  detectWkhtml,
  getPdfEngineState,
  PDF_ENGINE,
  PDF_ENGINE_DEFAULT,
  PDF_ENGINE_DEFAULT_PARAM,
  PRINT_DELAY_PARAM,
  WKHTMLTOPDF_REPORT_TYPE,
} from './lib/wkhtml';

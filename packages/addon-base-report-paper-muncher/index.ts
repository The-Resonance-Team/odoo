// Public entry point: pure ports of Odoo 20 base_report_paper_muncher.
// The addon renders reports through the paper-muncher subprocess: it probes the
// binary, speaks a small HTTP protocol with it, bridges fallback requests to
// Odoo's WSGI router and extends ir.actions.report with a new engine and report
// type. Implementation lives in lib/ and is private (packages/README.md).
// Process, socket, h11, ORM, session, view and translation work stays with the
// caller; docs/diff/base_report_paper_muncher.md maps every method.

export type { PaperMuncherErrorCode } from './lib/errors';
export { PaperMuncherError } from './lib/errors';

export type {
  BinPathResolution,
  PaperMuncherInfo,
  PaperMuncherProbe,
  PaperMuncherState,
} from './lib/version';
export {
  compareVersionKeys,
  compareVersions,
  extractVersion,
  FALLBACK_BIN_PATH,
  MIN_REQUIRED_VERSION,
  paperMuncherInfo,
  parseVersion,
  resolveBinPath,
} from './lib/version';

export type {
  DocumentResponseHeaderInput,
  DocumentSelection,
  DocumentTarget,
  DocumentTargetMatch,
  Header,
  OutputResponseHeaderInput,
  PaperMuncherRequest,
  PaperMuncherRequestPlan,
} from './lib/protocol';
export {
  CHUNK_SIZE,
  documentResponseHeaders,
  httpDate,
  isPdfPayload,
  MAX_INCOMPLETE_EVENT_SIZE,
  matchDocumentTarget,
  normalizeHeader,
  OUTPUT_PATH,
  outputResponseHeaders,
  PDF_MAGIC,
  planDocumentTarget,
  planPaperMuncherRequest,
  remainingTime,
  selectDocument,
  SERVE_TIMEOUT,
  WRITE_TIMEOUT,
} from './lib/protocol';

export type {
  PreparedResponse,
  PrepareResponseInput,
  WsgiEnviron,
  WsgiRequestInput,
  WsgiVersion,
} from './lib/wsgi';
export { buildWsgiEnviron, prepareResponseHeaders } from './lib/wsgi';

export type {
  PaperFormat,
  PaperMuncherArgsInput,
  PaperMuncherPaperformatArg,
  ReportTypeSelection,
} from './lib/args';
export {
  buildPaperMuncherArgs,
  isPaperMuncherEngine,
  PAPER_MUNCHER_ENGINE,
  PAPER_MUNCHER_REPORT_TYPE,
  pdfEngineState,
  REPORT_TYPE_SELECTION,
} from './lib/args';
